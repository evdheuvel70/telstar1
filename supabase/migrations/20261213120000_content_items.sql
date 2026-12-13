-- Telstar1: versioned content items for templates, styles and snippets.
--
-- One pair of tables for every section that stores text content (docs/database-schema.md,
-- section 3): an item (name, description, folder) and its immutable versions (the content).
-- Media and attachments will use the same tables later, with a file instead of a body.
-- References between items (floating or pinned) are not part of this step.

create type public.content_kind as enum ('template', 'style', 'snippet');

-- Which privilege manages the items of each section (same as their folders).
create function public.content_privilege(p_kind public.content_kind) returns text
language sql
immutable
set search_path = ''
as $$
	select case p_kind
		when 'template' then 'templates.manage'
		when 'style' then 'styles.manage'
		when 'snippet' then 'snippets.manage'
	end;
$$;

create table public.content_items (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null references public.tenants (id) on delete cascade,
	kind public.content_kind not null,
	folder_id uuid references public.folders (id) on delete restrict,
	name text not null check (length(trim(name)) between 1 and 120),
	description text not null default '' check (length(description) <= 2000),
	-- What a "floating" reference to this item resolves to. Set by save_content_version().
	latest_version_id uuid,
	archived boolean not null default false,
	created_by uuid references auth.users (id) on delete set null,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

-- Names are unique per tenant and section (case-insensitive).
create unique index content_items_tenant_kind_name_idx
	on public.content_items (tenant_id, kind, lower(name));
create index content_items_folder_id_idx on public.content_items (folder_id);

comment on table public.content_items is
	'Templates (HTML), styles (CSS) and snippets (HTML): name, description and folder. Content lives in content_versions.';

create table public.content_versions (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null references public.tenants (id) on delete cascade,
	item_id uuid not null references public.content_items (id) on delete cascade,
	version_no int not null check (version_no > 0),
	-- HTML (templates, snippets) or CSS (styles). At most 2 MB of text.
	body text not null default '' check (length(body) <= 2000000),
	-- Room for kind-specific settings later (e.g. a template's sections and editable fields).
	meta jsonb not null default '{}',
	note text not null default '' check (length(note) <= 500),
	created_by uuid references auth.users (id) on delete set null,
	created_at timestamptz not null default now(),
	unique (item_id, version_no)
);

create index content_versions_item_id_idx on public.content_versions (item_id, version_no desc);

comment on table public.content_versions is 'Every saved state of a content item. Rows are never changed after insert.';

alter table public.content_items
	add constraint content_items_latest_version_fkey
	foreign key (latest_version_id) references public.content_versions (id) on delete set null
	deferrable initially deferred;

create trigger content_items_set_updated_at before update on public.content_items
	for each row execute function public.set_updated_at();

-- The folder of an item must be a folder of the same tenant and section.
create function public.content_items_check_folder() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if new.folder_id is not null and not exists (
		select 1 from public.folders f
		where f.id = new.folder_id and f.tenant_id = new.tenant_id and f.kind::text = new.kind::text
	) then
		raise exception 'Folder must be a % folder of the same tenant', new.kind using errcode = '23514';
	end if;
	return new;
end;
$$;

create trigger content_items_check_folder
	before insert or update of folder_id, tenant_id, kind on public.content_items
	for each row execute function public.content_items_check_folder();

-- The section of an item never changes (its folder and privilege depend on it).
create function public.content_items_keep_kind() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if new.kind <> old.kind or new.tenant_id <> old.tenant_id then
		raise exception 'The section and tenant of a content item cannot be changed' using errcode = '42501';
	end if;
	return new;
end;
$$;

create trigger content_items_keep_kind before update of kind, tenant_id on public.content_items
	for each row execute function public.content_items_keep_kind();

-- Template versions keep their properties in meta (see src/lib/content/template-meta.ts):
-- { "styleId": uuid|null, "dataModelId": uuid|null, "page": { "size": "A4", "margins": {...} } }.
-- References must point to a style or data model of the same tenant. For now a template always
-- uses the latest version of what it links to (floating); pinning comes later.
create function public.content_versions_before_insert() returns trigger
language plpgsql
set search_path = ''
as $$
declare
	item_kind public.content_kind;
	ref text;
begin
	select kind into item_kind from public.content_items i
	where i.id = new.item_id and i.tenant_id = new.tenant_id;
	if not found then
		raise exception 'Version tenant does not match the item' using errcode = '23514';
	end if;
	if jsonb_typeof(new.meta) <> 'object' then
		raise exception 'meta must be a JSON object' using errcode = '22023';
	end if;

	if item_kind = 'template' then
		ref := nullif(new.meta ->> 'styleId', '');
		if ref is not null and not exists (
			select 1 from public.content_items s
			where s.id::text = ref and s.tenant_id = new.tenant_id and s.kind = 'style'
		) then
			raise exception 'The linked stylesheet does not exist' using errcode = '23503';
		end if;
		ref := nullif(new.meta ->> 'dataModelId', '');
		if ref is not null and not exists (
			select 1 from public.data_models dm where dm.id::text = ref and dm.tenant_id = new.tenant_id
		) then
			raise exception 'The linked data model does not exist' using errcode = '23503';
		end if;
	end if;
	return new;
end;
$$;

create trigger content_versions_before_insert before insert on public.content_versions
	for each row execute function public.content_versions_before_insert();

-- Versions are immutable (prevent_update() comes from the data models migration).
create trigger content_versions_immutable before update on public.content_versions
	for each row execute function public.prevent_update();

-- ---------------------------------------------------------------------------
-- Functions used by the app (security invoker: RLS still applies)
-- ---------------------------------------------------------------------------

-- Create an item with an empty first version.
create function public.create_content_item(
	p_tenant_id uuid,
	p_kind public.content_kind,
	p_name text,
	p_description text default '',
	p_folder_id uuid default null
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
	new_item_id uuid;
	new_version_id uuid;
begin
	insert into public.content_items (tenant_id, kind, folder_id, name, description, created_by)
	values (p_tenant_id, p_kind, p_folder_id, trim(p_name), coalesce(p_description, ''), auth.uid())
	returning id into new_item_id;

	insert into public.content_versions (tenant_id, item_id, version_no, body, note, created_by)
	values (p_tenant_id, new_item_id, 1, '', '', auth.uid())
	returning id into new_version_id;

	update public.content_items set latest_version_id = new_version_id where id = new_item_id;
	return new_item_id;
end;
$$;

-- Save a new version. p_base_version_no is the version the editor started from; if someone
-- else saved in the meantime the save is refused (errcode 40001) instead of overwriting.
create function public.save_content_version(
	p_item_id uuid,
	p_body text,
	p_note text,
	p_base_version_no int,
	p_meta jsonb default '{}'
) returns public.content_versions
language plpgsql
set search_path = ''
as $$
declare
	item record;
	current_no int;
	result public.content_versions;
begin
	select id, tenant_id into item from public.content_items where id = p_item_id for update;
	if not found then
		raise exception 'Content item not found' using errcode = 'P0002';
	end if;

	select coalesce(max(version_no), 0) into current_no
	from public.content_versions where item_id = p_item_id;

	if p_base_version_no is distinct from current_no then
		raise exception 'This item was changed by someone else (now version %)', current_no
			using errcode = '40001';
	end if;

	insert into public.content_versions (tenant_id, item_id, version_no, body, meta, note, created_by)
	values (item.tenant_id, p_item_id, current_no + 1, coalesce(p_body, ''), coalesce(p_meta, '{}'),
		coalesce(trim(p_note), ''), auth.uid())
	returning * into result;

	update public.content_items set latest_version_id = result.id where id = p_item_id;
	return result;
end;
$$;

revoke execute on function public.create_content_item(uuid, public.content_kind, text, text, uuid) from public, anon;
revoke execute on function public.save_content_version(uuid, text, text, int, jsonb) from public, anon;
grant execute on function public.create_content_item(uuid, public.content_kind, text, text, uuid) to authenticated;
grant execute on function public.save_content_version(uuid, text, text, int, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.content_items enable row level security;
alter table public.content_versions enable row level security;

revoke all on public.content_items, public.content_versions from anon;

-- Items: every tenant member can read (creating communications needs templates, and
-- templates use styles and snippets); managing needs the privilege of the item's section.
create policy "content_items: members can read" on public.content_items
	for select to authenticated
	using (public.is_tenant_member(tenant_id) or public.is_super_admin());

create policy "content_items: managers insert" on public.content_items
	for insert to authenticated
	with check (public.has_privilege(tenant_id, public.content_privilege(kind)));

create policy "content_items: managers update" on public.content_items
	for update to authenticated
	using (public.has_privilege(tenant_id, public.content_privilege(kind)))
	with check (public.has_privilege(tenant_id, public.content_privilege(kind)));

create policy "content_items: managers delete" on public.content_items
	for delete to authenticated
	using (public.has_privilege(tenant_id, public.content_privilege(kind)));

-- Versions: read like items; insert only (no update or delete policies, so never changed).
create policy "content_versions: members can read" on public.content_versions
	for select to authenticated
	using (public.is_tenant_member(tenant_id) or public.is_super_admin());

create policy "content_versions: managers insert" on public.content_versions
	for insert to authenticated
	with check (
		exists (
			select 1 from public.content_items i
			where i.id = item_id
				and public.has_privilege(i.tenant_id, public.content_privilege(i.kind))
		)
	);

revoke update, delete on public.content_versions from authenticated;
