-- Telstar1: communication lifecycle (docs/communications.md, "Lifecycle").
--
--   draft ─ submit ─> pending_approval ─ approve ─> waiting ─> queued ─> in_production ─> sent ─> archived
--     ^                 │       │                    ^
--     └── withdraw ─────┘       └─ reject ─> rejected ─ submit (again) ─┘ (or pending_approval)
--
-- With approval off (tenant setting approval_enabled), submit goes straight to waiting.
-- Every status change goes through transition_communication(), which checks who may do it,
-- records it in communication_events (with review notes) and, when the tenant locks content,
-- resolves the template, stylesheet and data model to fixed versions (locked_versions).
-- Archiving deletes the communication's temporary data collection (GDPR).
-- Production (waiting > queued > in production > sent) is moved by hand for now, with the print
-- production privilege; the Print production page will drive it later.

-- ---------------------------------------------------------------------------
-- Columns and history table
-- ---------------------------------------------------------------------------

-- Recipients at submission, kept so lists still show it after the data is deleted at archive.
alter table public.communications add column recipient_count int;
alter table public.communications add column submitted_at timestamptz;

create table public.communication_events (
	id bigint generated always as identity primary key,
	tenant_id uuid not null references public.tenants (id) on delete cascade,
	communication_id uuid not null references public.communications (id) on delete cascade,
	-- created | submitted | withdrawn | approved | rejected | queued | production_started | sent
	-- | archived
	action text not null,
	from_status public.comm_status,
	to_status public.comm_status not null,
	actor_id uuid references auth.users (id) on delete set null,
	-- Review notes (required when rejecting) or a submission note.
	notes text check (notes is null or length(notes) <= 4000),
	-- Extra facts, e.g. { "copiedFrom": uuid } or { "deletedRecords": 120 }.
	details jsonb not null default '{}',
	created_at timestamptz not null default now()
);

create index communication_events_comm_idx on public.communication_events (communication_id, id);

comment on table public.communication_events is
	'History of a communication: creation, status changes, approvals and rejections with review notes.';

-- ---------------------------------------------------------------------------
-- Who may read a communication
-- ---------------------------------------------------------------------------

-- Readers: the creator, approvers of the tenant once it has left draft, and super admins. Group
-- members are added when groups exist.
create function public.can_read_communication(p_communication_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select exists (
		select 1 from public.communications c
		where c.id = p_communication_id
			and (
				public.is_super_admin()
				or (
					public.is_tenant_member(c.tenant_id)
					and (
						c.created_by = (select auth.uid())
						or (c.status <> 'draft' and public.has_privilege(c.tenant_id, 'communications.approve'))
					)
				)
			)
	);
$$;

revoke execute on function public.can_read_communication(uuid) from public, anon;
grant execute on function public.can_read_communication(uuid) to authenticated;

drop policy "communications: creator reads" on public.communications;

create policy "communications: read" on public.communications
	for select to authenticated
	using (
		public.is_super_admin()
		or (
			public.is_tenant_member(tenant_id)
			and (
				created_by = (select auth.uid())
				or (status <> 'draft' and public.has_privilege(tenant_id, 'communications.approve'))
			)
		)
	);

-- Changing a communication's recipient data (its temporary collection): only its creator, and only
-- while it is a draft or rejected. Once submitted, the data is fixed.
create or replace function public.can_access_communication(p_communication_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select exists (
		select 1 from public.communications c
		where c.id = p_communication_id
			and c.status in ('draft', 'rejected')
			and (
				public.is_super_admin()
				or (c.created_by = (select auth.uid()) and public.is_tenant_member(c.tenant_id))
			)
	);
$$;

-- Approvers read the recipient data of what they review; writing stays with the creator.
create or replace function public.can_access_collection(p_collection_id uuid, p_write boolean) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select exists (
		select 1 from public.data_collections dc
		where dc.id = p_collection_id
			and case
				when dc.is_temporary and p_write then public.can_access_communication(dc.communication_id)
				when dc.is_temporary then public.can_read_communication(dc.communication_id)
				when p_write then public.has_privilege(dc.tenant_id, 'data_collections.manage')
				else public.is_tenant_member(dc.tenant_id) or public.is_super_admin()
			end
	);
$$;

drop policy "data_collections: read" on public.data_collections;

create policy "data_collections: read" on public.data_collections
	for select to authenticated
	using (
		case when is_temporary then public.can_read_communication(communication_id)
		else public.is_tenant_member(tenant_id) or public.is_super_admin() end
	);

alter table public.communication_events enable row level security;
revoke all on public.communication_events from anon;
revoke insert, update, delete on public.communication_events from authenticated;

-- Events are written only by the functions below (security definer).
create policy "communication_events: read" on public.communication_events
	for select to authenticated
	using (public.can_read_communication(communication_id));

-- ---------------------------------------------------------------------------
-- Status changes only through transition_communication()
-- ---------------------------------------------------------------------------

create function public.communications_guard_status() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if coalesce(current_setting('telstar.transition', true), '') = 'on' then
		return new;
	end if;
	if tg_op = 'INSERT' then
		if new.status <> 'draft' or new.locked_versions is not null or new.submitted_at is not null then
			raise exception 'A new communication starts as a draft' using errcode = '42501';
		end if;
	elsif new.status is distinct from old.status
		or new.locked_versions is distinct from old.locked_versions
		or new.recipient_count is distinct from old.recipient_count
		or new.submitted_at is distinct from old.submitted_at then
		raise exception 'Use transition_communication() to change the status' using errcode = '42501';
	end if;
	return new;
end;
$$;

create trigger communications_guard_status
	before insert or update on public.communications
	for each row execute function public.communications_guard_status();

-- Every new communication starts its history with a "created" event.
create function public.communications_created_event() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
	insert into public.communication_events
		(tenant_id, communication_id, action, from_status, to_status, actor_id, details)
	values (
		new.tenant_id, new.id, 'created', null, new.status, new.created_by,
		case when new.copied_from_id is null then '{}'::jsonb
		else jsonb_build_object('copiedFrom', new.copied_from_id) end
	);
	return new;
end;
$$;

create trigger communications_created_event
	after insert on public.communications
	for each row execute function public.communications_created_event();

-- The versions a communication's template uses right now: the template, its stylesheet and its
-- data model, each at its latest version (references are floating for now). Snippets follow when
-- templates record their snippet references.
create function public.resolve_communication_versions(p_template_item_id uuid) returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
	with tpl as (
		select i.id as item_id, v.id as version_id, v.version_no, v.meta
		from public.content_items i
		join public.content_versions v on v.id = i.latest_version_id
		where i.id = p_template_item_id
	),
	style as (
		select i.id as item_id, v.id as version_id, v.version_no
		from tpl
		join public.content_items i on i.id::text = tpl.meta ->> 'styleId' and i.kind = 'style'
		join public.content_versions v on v.id = i.latest_version_id
	),
	model as (
		select d.id as item_id, v.id as version_id, v.version_no
		from tpl
		join public.data_models d on d.id::text = tpl.meta ->> 'dataModelId'
		join public.data_model_versions v on v.id = d.latest_version_id
	)
	select jsonb_strip_nulls(jsonb_build_object(
		'resolvedAt', now(),
		'template', (select jsonb_build_object('itemId', item_id, 'versionId', version_id, 'versionNo', version_no) from tpl),
		'style', (select jsonb_build_object('itemId', item_id, 'versionId', version_id, 'versionNo', version_no) from style),
		'dataModel', (select jsonb_build_object('itemId', item_id, 'versionId', version_id, 'versionNo', version_no) from model)
	));
$$;

revoke execute on function public.resolve_communication_versions(uuid) from public, anon, authenticated;

-- Moves a communication to its next status. p_action: submit | withdraw | approve | reject |
-- queue | start_production | mark_sent | archive. p_notes: review notes (required for reject) or
-- a note with the submission. Returns the new status.
create function public.transition_communication(
	p_communication_id uuid,
	p_action text,
	p_notes text default null
) returns public.comm_status
language plpgsql
security definer
set search_path = ''
as $$
declare
	c public.communications;
	uid uuid := auth.uid();
	settings jsonb;
	approval boolean;
	lock_content boolean;
	target public.comm_status;
	allowed public.comm_status[];
	permitted boolean;
	event_name text;
	notes text := nullif(trim(coalesce(p_notes, '')), '');
	recipients int;
	deleted int := 0;
	new_locked jsonb;
	details jsonb := '{}';
begin
	select * into c from public.communications where id = p_communication_id for update;
	if not found or not public.can_read_communication(p_communication_id) then
		raise exception 'Communication not found' using errcode = 'P0002';
	end if;

	select t.settings into settings from public.tenants t where t.id = c.tenant_id;
	approval := coalesce((settings ->> 'approval_enabled')::boolean, false);
	lock_content := coalesce((settings ->> 'lock_content_at_approval')::boolean, true);
	new_locked := c.locked_versions;

	case p_action
		when 'submit' then
			allowed := array['draft', 'rejected']::public.comm_status[];
			permitted := c.created_by = uid and public.has_privilege(c.tenant_id, 'communications.create');
			target := case when approval then 'pending_approval' else 'waiting' end;
			event_name := 'submitted';
			if not approval then
				new_locked := case when lock_content then public.resolve_communication_versions(c.template_item_id) end;
			end if;
		when 'withdraw' then
			allowed := array['pending_approval']::public.comm_status[];
			permitted := c.created_by = uid;
			target := 'draft';
			event_name := 'withdrawn';
			new_locked := null;
		when 'approve' then
			allowed := array['pending_approval']::public.comm_status[];
			permitted := public.has_privilege(c.tenant_id, 'communications.approve');
			target := 'waiting';
			event_name := 'approved';
			new_locked := case when lock_content then public.resolve_communication_versions(c.template_item_id) end;
		when 'reject' then
			allowed := array['pending_approval']::public.comm_status[];
			permitted := public.has_privilege(c.tenant_id, 'communications.approve');
			target := 'rejected';
			event_name := 'rejected';
			new_locked := null;
			if notes is null then
				raise exception 'Review notes are required to reject' using errcode = '22023';
			end if;
		when 'queue' then
			allowed := array['waiting']::public.comm_status[];
			permitted := public.has_privilege(c.tenant_id, 'print_production.run');
			target := 'queued';
			event_name := 'queued';
		when 'start_production' then
			allowed := array['queued']::public.comm_status[];
			permitted := public.has_privilege(c.tenant_id, 'print_production.run');
			target := 'in_production';
			event_name := 'production_started';
		when 'mark_sent' then
			allowed := array['in_production']::public.comm_status[];
			permitted := public.has_privilege(c.tenant_id, 'print_production.run');
			target := 'sent';
			event_name := 'sent';
		when 'archive' then
			allowed := array['sent']::public.comm_status[];
			permitted := c.created_by = uid or public.is_super_admin();
			target := 'archived';
			event_name := 'archived';
		else
			raise exception 'Unknown action %', p_action using errcode = '22023';
	end case;

	if not (permitted or public.is_super_admin()) then
		raise exception 'Not allowed' using errcode = '42501';
	end if;
	if not (c.status = any (allowed)) then
		raise exception 'Not possible in status %', c.status using errcode = '55000';
	end if;

	if p_action = 'submit' then
		select dc.row_count into recipients
		from public.data_collections dc
		where dc.communication_id = c.id and dc.is_temporary;
	end if;

	if p_action = 'archive' then
		with gone as (
			delete from public.data_collections
			where communication_id = c.id and is_temporary
			returning row_count
		)
		select coalesce(sum(row_count), 0) into deleted from gone;
		details := jsonb_build_object('deletedRecords', deleted);
	end if;

	perform set_config('telstar.transition', 'on', true);
	update public.communications
	set status = target,
		locked_versions = new_locked,
		recipient_count = case when p_action = 'submit' then recipients else recipient_count end,
		submitted_at = case when p_action = 'submit' then now() else submitted_at end
	where id = c.id;
	perform set_config('telstar.transition', '', true);

	if new_locked is distinct from c.locked_versions and new_locked is not null then
		details := details || jsonb_build_object('lockedVersions', new_locked);
	end if;

	insert into public.communication_events
		(tenant_id, communication_id, action, from_status, to_status, actor_id, notes, details)
	values (c.tenant_id, c.id, event_name, c.status, target, uid, notes, details);

	return target;
end;
$$;

revoke execute on function public.transition_communication(uuid, text, text) from public, anon;
grant execute on function public.transition_communication(uuid, text, text) to authenticated;

-- A new draft with the same template and filled-in fields ("create new from archived"). The
-- recipient data is copied too while the original still has it (archived ones don't).
create function public.duplicate_communication(p_communication_id uuid, p_title text) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
	c public.communications;
	new_id uuid;
	old_collection public.data_collections;
	new_collection uuid;
begin
	select * into c from public.communications where id = p_communication_id;
	if not found or not public.can_read_communication(p_communication_id) then
		raise exception 'Communication not found' using errcode = 'P0002';
	end if;
	if not public.has_privilege(c.tenant_id, 'communications.create') then
		raise exception 'Not allowed' using errcode = '42501';
	end if;

	insert into public.communications
		(tenant_id, title, template_item_id, channel, field_values, copied_from_id, created_by)
	values (
		c.tenant_id, left(coalesce(nullif(trim(p_title), ''), c.title), 200), c.template_item_id,
		c.channel, c.field_values, c.id, auth.uid()
	)
	returning id into new_id;

	select * into old_collection
	from public.data_collections where communication_id = c.id and is_temporary;
	if found then
		insert into public.data_collections
			(tenant_id, name, model_id, columns, mapping, mapping_confirmed_at, source, row_count,
			 is_temporary, communication_id, created_by)
		values (
			old_collection.tenant_id, old_collection.name, old_collection.model_id,
			old_collection.columns, old_collection.mapping, old_collection.mapping_confirmed_at,
			old_collection.source, old_collection.row_count, true, new_id, auth.uid()
		)
		returning id into new_collection;

		insert into public.collection_records (tenant_id, collection_id, row_no, data)
		select r.tenant_id, new_collection, r.row_no, r.data
		from public.collection_records r where r.collection_id = old_collection.id;

		update public.communications
		set recipient_source = jsonb_build_object('type', 'collection', 'id', new_collection)
		where id = new_id;
	end if;

	return new_id;
end;
$$;

revoke execute on function public.duplicate_communication(uuid, text) from public, anon;
grant execute on function public.duplicate_communication(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Tenant settings (approval, content locking)
-- ---------------------------------------------------------------------------

-- Admins with the tenant settings privilege change the communication settings. Only known
-- boolean keys are taken from p_settings; other settings stay as they are.
create function public.update_tenant_settings(p_tenant_id uuid, p_settings jsonb) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
	patch jsonb := '{}';
	k text;
	result jsonb;
begin
	if not public.has_privilege(p_tenant_id, 'tenant.settings') then
		raise exception 'Not allowed' using errcode = '42501';
	end if;
	foreach k in array array['approval_enabled', 'lock_content_at_approval'] loop
		if jsonb_typeof(p_settings -> k) = 'boolean' then
			patch := patch || jsonb_build_object(k, p_settings -> k);
		end if;
	end loop;
	update public.tenants set settings = settings || patch where id = p_tenant_id
	returning settings into result;
	return result;
end;
$$;

revoke execute on function public.update_tenant_settings(uuid, jsonb) from public, anon;
grant execute on function public.update_tenant_settings(uuid, jsonb) to authenticated;

-- Existing communications get their "created" event, so every history starts the same way.
insert into public.communication_events
	(tenant_id, communication_id, action, from_status, to_status, actor_id, created_at)
select c.tenant_id, c.id, 'created', null, c.status, c.created_by, c.created_at
from public.communications c;

-- ---------------------------------------------------------------------------
-- Unseen changes (red dot in the sidebar)
-- ---------------------------------------------------------------------------

-- When a user last opened a communication. A communication is unseen for a user when someone
-- else did something to it (an event by another actor) after that moment.
create table public.communication_views (
	user_id uuid not null references auth.users (id) on delete cascade,
	communication_id uuid not null references public.communications (id) on delete cascade,
	seen_at timestamptz not null default now(),
	primary key (user_id, communication_id)
);

alter table public.communication_views enable row level security;
revoke all on public.communication_views from anon;

create policy "communication_views: own" on public.communication_views
	for all to authenticated
	using (user_id = (select auth.uid()))
	with check (user_id = (select auth.uid()) and public.can_read_communication(communication_id));

-- Marks a communication as seen by the current user.
create function public.mark_communication_seen(p_communication_id uuid) returns void
language sql
set search_path = ''
as $$
	insert into public.communication_views (user_id, communication_id, seen_at)
	select auth.uid(), p_communication_id, now()
	where public.can_read_communication(p_communication_id)
	on conflict (user_id, communication_id) do update set seen_at = excluded.seen_at;
$$;

revoke execute on function public.mark_communication_seen(uuid) from public, anon;
grant execute on function public.mark_communication_seen(uuid) to authenticated;

-- Communications of the tenant with changes the current user has not seen, per sidebar list:
-- drafts, pending (pending approval and rejected), submitted (waiting to sent) and archive hold
-- the user's own communications; approvals holds everything pending approval (approvers only).
create function public.unseen_communications(p_tenant_id uuid)
returns table (list text, unseen int)
language sql
stable
set search_path = ''
as $$
	with unseen as (
		select c.status, c.created_by = (select auth.uid()) as mine
		from public.communications c
		left join public.communication_views v
			on v.communication_id = c.id and v.user_id = (select auth.uid())
		where c.tenant_id = p_tenant_id
			and exists (
				select 1 from public.communication_events e
				where e.communication_id = c.id
					and e.actor_id is distinct from (select auth.uid())
					and e.created_at > coalesce(v.seen_at, '-infinity')
			)
	)
	select l.list, count(*)::int
	from unseen u
	cross join lateral (
		select case
			when u.status = 'draft' then 'drafts'
			when u.status in ('pending_approval', 'rejected') then 'pending'
			when u.status = 'archived' then 'archive'
			else 'submitted'
		end as list
		where u.mine
		union all
		select 'approvals'
		where u.status = 'pending_approval'
			and public.has_privilege(p_tenant_id, 'communications.approve')
	) l
	group by l.list;
$$;

revoke execute on function public.unseen_communications(uuid) from public, anon;
grant execute on function public.unseen_communications(uuid) to authenticated;

-- Ids of the communications in p_ids that have changes the current user has not seen (for the
-- dot on list rows).
create function public.unseen_communication_ids(p_ids uuid[])
returns setof uuid
language sql
stable
set search_path = ''
as $$
	select c.id
	from public.communications c
	left join public.communication_views v
		on v.communication_id = c.id and v.user_id = (select auth.uid())
	where c.id = any (p_ids)
		and exists (
			select 1 from public.communication_events e
			where e.communication_id = c.id
				and e.actor_id is distinct from (select auth.uid())
				and e.created_at > coalesce(v.seen_at, '-infinity')
		);
$$;

revoke execute on function public.unseen_communication_ids(uuid[]) from public, anon;
grant execute on function public.unseen_communication_ids(uuid[]) to authenticated;
