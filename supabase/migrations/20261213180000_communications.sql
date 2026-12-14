-- Telstar1: communications (drafts for now) and data collections with their records.
--
-- First step of the new-communication flow (docs/communications.md): pick a template, upload a
-- CSV with recipient data, map its columns to the data model's database fields. An uploaded CSV
-- is stored as a temporary data collection that belongs to one communication; it is removed with
-- the communication (and, later, when the communication is archived).
--
-- Not yet here: groups (who else sees a communication), approval, output and recipients picked
-- from permanent collections or integrations. The columns for them follow
-- docs/database-schema.md so later steps can add to these tables without reshaping them.

create type public.comm_status as enum (
	'draft', 'pending_approval', 'rejected', 'waiting',
	'queued', 'in_production', 'sent', 'archived'
);

create table public.communications (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null references public.tenants (id) on delete cascade,
	title text not null check (length(trim(title)) between 1 and 200),
	status public.comm_status not null default 'draft',
	-- 'pdf' | 'email' | 'portal' | 'print_stream'; chosen in a later step.
	channel text check (channel in ('pdf', 'email', 'portal', 'print_stream')),
	template_item_id uuid not null references public.content_items (id) on delete restrict,
	-- { "type": "collection", "id": uuid } once recipients are chosen.
	recipient_source jsonb,
	-- What the user filled in (user input fields of the data model).
	field_values jsonb not null default '{}',
	sender_user_id uuid references auth.users (id) on delete set null,
	locked_versions jsonb,
	copied_from_id uuid references public.communications (id) on delete set null,
	created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index communications_tenant_status_idx on public.communications (tenant_id, status);
create index communications_created_by_idx on public.communications (created_by);

comment on table public.communications is
	'A batch of documents: one template and content set, many recipients. Starts as a draft.';

create trigger communications_set_updated_at before update on public.communications
	for each row execute function public.set_updated_at();

-- The template must be a template of the same tenant.
create function public.communications_check_template() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if not exists (
		select 1 from public.content_items i
		where i.id = new.template_item_id and i.tenant_id = new.tenant_id and i.kind = 'template'
	) then
		raise exception 'The template does not exist' using errcode = '23503';
	end if;
	return new;
end;
$$;

create trigger communications_check_template
	before insert or update of template_item_id, tenant_id on public.communications
	for each row execute function public.communications_check_template();

-- Who may see and change a communication. For now only its creator (and super admins); group
-- members and approvers are added when groups exist. Policies call this, so widening it later
-- applies everywhere, including the temporary collections below.
create function public.can_access_communication(p_communication_id uuid) returns boolean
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
				or (c.created_by = (select auth.uid()) and public.is_tenant_member(c.tenant_id))
			)
	);
$$;

revoke execute on function public.can_access_communication(uuid) from public, anon;
grant execute on function public.can_access_communication(uuid) to authenticated;

alter table public.communications enable row level security;
revoke all on public.communications from anon;

create policy "communications: creator reads" on public.communications
	for select to authenticated
	using (public.is_super_admin() or (created_by = (select auth.uid()) and public.is_tenant_member(tenant_id)));

create policy "communications: members create their own" on public.communications
	for insert to authenticated
	with check (
		created_by = (select auth.uid())
		and public.has_privilege(tenant_id, 'communications.create')
	);

create policy "communications: creator updates drafts" on public.communications
	for update to authenticated
	using (created_by = (select auth.uid()) and status in ('draft', 'rejected'))
	with check (created_by = (select auth.uid()) and public.is_tenant_member(tenant_id));

create policy "communications: creator deletes drafts" on public.communications
	for delete to authenticated
	using (created_by = (select auth.uid()) and status = 'draft');

-- ---------------------------------------------------------------------------
-- Data collections and records
-- ---------------------------------------------------------------------------

create table public.data_collections (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null references public.tenants (id) on delete cascade,
	name text not null check (length(trim(name)) between 1 and 200),
	model_id uuid references public.data_models (id) on delete set null,
	-- Column headers of the uploaded file, in file order.
	columns text[] not null default '{}',
	-- Model field name -> column header. Records keep the file's own columns, so the mapping can
	-- be changed without uploading the file again.
	mapping jsonb not null default '{}',
	-- Set when the user saved the mapping; until then `mapping` is only the suggestion.
	mapping_confirmed_at timestamptz,
	-- Where the data came from, e.g. { "type": "csv", "fileName": "...", "delimiter": ";" }.
	source jsonb not null default '{}',
	row_count int not null default 0,
	-- Temporary collections are ad-hoc uploads that belong to one communication.
	is_temporary boolean not null default false,
	communication_id uuid references public.communications (id) on delete cascade,
	created_by uuid references auth.users (id) on delete set null,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	check (not is_temporary or communication_id is not null)
);

create index data_collections_tenant_idx on public.data_collections (tenant_id);
create unique index data_collections_temporary_idx
	on public.data_collections (communication_id) where is_temporary;

comment on table public.data_collections is
	'Recipient data stored in Telstar1 (a copy, e.g. from a CSV upload). Temporary ones belong to one communication.';

create trigger data_collections_set_updated_at before update on public.data_collections
	for each row execute function public.set_updated_at();

create table public.collection_records (
	id bigint generated always as identity primary key,
	tenant_id uuid not null references public.tenants (id) on delete cascade,
	collection_id uuid not null references public.data_collections (id) on delete cascade,
	row_no int not null,
	-- One row of the file: column header -> value (text, as in the file).
	data jsonb not null,
	unique (collection_id, row_no)
);

comment on table public.collection_records is 'Rows of a data collection, keyed by the collection''s column headers.';

-- Temporary collections follow their communication; permanent ones are read by every member and
-- managed with the data collections privilege.
create function public.can_access_collection(p_collection_id uuid, p_write boolean) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select exists (
		select 1 from public.data_collections dc
		where dc.id = p_collection_id
			and case
				when dc.is_temporary then public.can_access_communication(dc.communication_id)
				when p_write then public.has_privilege(dc.tenant_id, 'data_collections.manage')
				else public.is_tenant_member(dc.tenant_id) or public.is_super_admin()
			end
	);
$$;

revoke execute on function public.can_access_collection(uuid, boolean) from public, anon;
grant execute on function public.can_access_collection(uuid, boolean) to authenticated;

alter table public.data_collections enable row level security;
alter table public.collection_records enable row level security;
revoke all on public.data_collections, public.collection_records from anon;

create policy "data_collections: read" on public.data_collections
	for select to authenticated
	using (
		case when is_temporary then public.can_access_communication(communication_id)
		else public.is_tenant_member(tenant_id) or public.is_super_admin() end
	);

create policy "data_collections: insert" on public.data_collections
	for insert to authenticated
	with check (
		case when is_temporary then public.can_access_communication(communication_id)
		else public.has_privilege(tenant_id, 'data_collections.manage') end
	);

create policy "data_collections: update" on public.data_collections
	for update to authenticated
	using (public.can_access_collection(id, true))
	with check (
		case when is_temporary then public.can_access_communication(communication_id)
		else public.has_privilege(tenant_id, 'data_collections.manage') end
	);

create policy "data_collections: delete" on public.data_collections
	for delete to authenticated
	using (public.can_access_collection(id, true));

create policy "collection_records: read" on public.collection_records
	for select to authenticated
	using (public.can_access_collection(collection_id, false));

create policy "collection_records: insert" on public.collection_records
	for insert to authenticated
	with check (public.can_access_collection(collection_id, true));

create policy "collection_records: delete" on public.collection_records
	for delete to authenticated
	using (public.can_access_collection(collection_id, true));

-- ---------------------------------------------------------------------------
-- Functions used by the app (security invoker: RLS still applies)
-- ---------------------------------------------------------------------------

-- Store an uploaded file as the communication's temporary collection, replacing an earlier
-- upload. p_rows is a JSON array of objects (column header -> text value); p_source describes
-- the file, e.g. { "type": "csv", "fileName": "...", "delimiter": ";", "emptyCounts": {...} }.
-- p_mapping is the suggested mapping for the new file (the app works it out).
create function public.upload_communication_data(
	p_communication_id uuid,
	p_name text,
	p_columns text[],
	p_rows jsonb,
	p_source jsonb default '{}',
	p_mapping jsonb default '{}'
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
	comm record;
	model uuid;
	collection_id uuid;
	row_total int;
begin
	select id, tenant_id, template_item_id, title into comm
	from public.communications where id = p_communication_id and status in ('draft', 'rejected');
	if not found then
		raise exception 'Communication not found or not editable' using errcode = 'P0002';
	end if;
	if jsonb_typeof(p_rows) <> 'array' then
		raise exception 'p_rows must be a JSON array' using errcode = '22023';
	end if;
	row_total := jsonb_array_length(p_rows);

	select nullif(v.meta ->> 'dataModelId', '')::uuid into model
	from public.content_items i
	join public.content_versions v on v.id = i.latest_version_id
	where i.id = comm.template_item_id;

	delete from public.data_collections where communication_id = p_communication_id and is_temporary;

	insert into public.data_collections
		(tenant_id, name, model_id, columns, mapping, source, row_count, is_temporary,
		 communication_id, created_by)
	values (
		comm.tenant_id, left(coalesce(nullif(trim(p_name), ''), comm.title), 200), model,
		p_columns, coalesce(p_mapping, '{}'), coalesce(p_source, '{}'), row_total, true, p_communication_id, auth.uid()
	)
	returning id into collection_id;

	insert into public.collection_records (tenant_id, collection_id, row_no, data)
	select comm.tenant_id, collection_id, r.ordinality::int, r.value
	from jsonb_array_elements(p_rows) with ordinality as r (value, ordinality);

	update public.communications
	set recipient_source = jsonb_build_object('type', 'collection', 'id', collection_id)
	where id = p_communication_id;

	return collection_id;
end;
$$;

revoke execute on function public.upload_communication_data(uuid, text, text[], jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.upload_communication_data(uuid, text, text[], jsonb, jsonb, jsonb) to authenticated;
