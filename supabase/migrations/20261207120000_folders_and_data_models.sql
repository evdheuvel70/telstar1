-- Telstar1: shared folders, privilege check helper, and versioned data models.

-- ---------------------------------------------------------------------------
-- Privilege check (stub)
-- ---------------------------------------------------------------------------

-- Mirrors resolvePrivileges() in src/lib/auth/privileges.ts: until roles are modelled every
-- active tenant member holds every tenant-level privilege, and super admins hold all of them.
-- RLS policies call this, so replacing the body with a roles lookup later tightens access
-- everywhere at once.
create function public.has_privilege(p_tenant_id uuid, p_privilege text) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select public.is_super_admin() or public.is_tenant_member(p_tenant_id);
$$;

revoke execute on function public.has_privilege(uuid, text) from public, anon;
grant execute on function public.has_privilege(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Folders: one nested tree per tenant and section
-- ---------------------------------------------------------------------------

create type public.folder_kind as enum
	('template', 'snippet', 'style', 'media', 'attachment', 'data_model');

create table public.folders (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null references public.tenants (id) on delete cascade,
	kind public.folder_kind not null,
	parent_id uuid references public.folders (id) on delete restrict,
	name text not null check (length(trim(name)) between 1 and 120),
	created_by uuid references auth.users (id) on delete set null,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	check (parent_id is null or parent_id <> id)
);

-- Folder names are unique among siblings (case-insensitive).
create unique index folders_sibling_name_idx
	on public.folders (tenant_id, kind, coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));
create index folders_parent_id_idx on public.folders (parent_id);

comment on table public.folders is
	'Nested folders for organising managed elements (templates, snippets, styles, media, attachments, data models).';

-- A folder's parent must belong to the same tenant and section, and must not create a cycle.
create function public.folders_check_parent() returns trigger
language plpgsql
set search_path = ''
as $$
declare
	cursor_id uuid := new.parent_id;
	depth int := 0;
	parent record;
begin
	if new.parent_id is null then
		return new;
	end if;

	select tenant_id, kind into parent from public.folders where id = new.parent_id;
	if not found or parent.tenant_id <> new.tenant_id or parent.kind <> new.kind then
		raise exception 'Parent folder must be in the same tenant and section' using errcode = '23514';
	end if;

	while cursor_id is not null loop
		if cursor_id = new.id then
			raise exception 'A folder cannot be moved into itself' using errcode = '23514';
		end if;
		depth := depth + 1;
		if depth > 20 then
			raise exception 'Folders can be nested at most 20 levels deep' using errcode = '23514';
		end if;
		select f.parent_id into cursor_id from public.folders f where f.id = cursor_id;
	end loop;

	return new;
end;
$$;

create trigger folders_check_parent before insert or update of parent_id, tenant_id, kind on public.folders
	for each row execute function public.folders_check_parent();
create trigger folders_set_updated_at before update on public.folders
	for each row execute function public.set_updated_at();

-- Which privilege manages the folders of each section.
create function public.folder_privilege(p_kind public.folder_kind) returns text
language sql
immutable
set search_path = ''
as $$
	select case p_kind
		when 'template' then 'templates.manage'
		when 'snippet' then 'snippets.manage'
		when 'style' then 'styles.manage'
		when 'media' then 'media.manage'
		when 'attachment' then 'attachments.manage'
		when 'data_model' then 'data_models.manage'
	end;
$$;

-- ---------------------------------------------------------------------------
-- Data models and their immutable versions
-- ---------------------------------------------------------------------------

create table public.data_models (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null references public.tenants (id) on delete cascade,
	folder_id uuid references public.folders (id) on delete restrict,
	name text not null check (length(trim(name)) between 1 and 120),
	description text not null default '',
	-- What a "floating" reference to this model resolves to. Set by save_data_model_version().
	latest_version_id uuid,
	archived boolean not null default false,
	created_by uuid references auth.users (id) on delete set null,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create unique index data_models_tenant_name_idx on public.data_models (tenant_id, lower(name));
create index data_models_folder_id_idx on public.data_models (folder_id);

comment on table public.data_models is
	'Defines the fields available to templates: recipient fields (source "data") and fields the user fills in (source "userinput").';

create table public.data_model_versions (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null references public.tenants (id) on delete cascade,
	model_id uuid not null references public.data_models (id) on delete cascade,
	version_no int not null check (version_no > 0),
	-- { "groups": [...], "fields": [...] }; see src/lib/data-models/definition.ts.
	definition jsonb not null,
	note text not null default '',
	created_by uuid references auth.users (id) on delete set null,
	created_at timestamptz not null default now(),
	unique (model_id, version_no)
);

create index data_model_versions_model_id_idx on public.data_model_versions (model_id, version_no desc);

comment on table public.data_model_versions is 'Every saved state of a data model. Rows are never changed after insert.';

alter table public.data_models
	add constraint data_models_latest_version_fkey
	foreign key (latest_version_id) references public.data_model_versions (id) on delete set null
	deferrable initially deferred;

create trigger data_models_set_updated_at before update on public.data_models
	for each row execute function public.set_updated_at();

-- The folder of a model must be a data model folder of the same tenant.
create function public.data_models_check_folder() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if new.folder_id is not null and not exists (
		select 1 from public.folders f
		where f.id = new.folder_id and f.tenant_id = new.tenant_id and f.kind = 'data_model'
	) then
		raise exception 'Folder must be a data model folder of the same tenant' using errcode = '23514';
	end if;
	return new;
end;
$$;

create trigger data_models_check_folder before insert or update of folder_id, tenant_id on public.data_models
	for each row execute function public.data_models_check_folder();

-- Structural validation of a definition. The app validates more thoroughly (labels, list
-- options, validation rules); this guards the rules templates and data mapping rely on.
create function public.validate_data_model_definition(p_definition jsonb) returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
	f jsonb;
	g jsonb;
	names text[] := '{}';
	ids text[] := '{}';
	group_ids text[] := '{}';
begin
	if jsonb_typeof(p_definition) <> 'object'
		or jsonb_typeof(p_definition -> 'fields') <> 'array'
		or jsonb_typeof(p_definition -> 'groups') <> 'array' then
		raise exception 'Definition must be an object with "groups" and "fields" arrays' using errcode = '22023';
	end if;

	for g in select * from jsonb_array_elements(p_definition -> 'groups') loop
		if coalesce(g ->> 'id', '') = '' or (g ->> 'id') = any (group_ids) then
			raise exception 'Every group needs a unique id' using errcode = '22023';
		end if;
		group_ids := group_ids || (g ->> 'id');
	end loop;

	for f in select * from jsonb_array_elements(p_definition -> 'fields') loop
		if coalesce(f ->> 'id', '') = '' or (f ->> 'id') = any (ids) then
			raise exception 'Every field needs a unique id' using errcode = '22023';
		end if;
		ids := ids || (f ->> 'id');

		if coalesce(f ->> 'name', '') !~ '^[A-Za-z][A-Za-z0-9]{0,63}$' then
			raise exception 'Invalid field name "%": use letters and digits, starting with a letter', f ->> 'name'
				using errcode = '22023';
		end if;
		if lower(f ->> 'name') = any (names) then
			raise exception 'Field name "%" is used more than once', f ->> 'name' using errcode = '22023';
		end if;
		names := names || lower(f ->> 'name');

		if coalesce(f ->> 'type', '') not in ('text', 'number', 'date', 'boolean', 'email', 'list') then
			raise exception 'Field "%" has an unknown type', f ->> 'name' using errcode = '22023';
		end if;
		if coalesce(f ->> 'source', '') not in ('data', 'userinput') then
			raise exception 'Field "%" has an unknown source', f ->> 'name' using errcode = '22023';
		end if;
		if f ? 'groupId' and jsonb_typeof(f -> 'groupId') <> 'null' and not ((f ->> 'groupId') = any (group_ids)) then
			raise exception 'Field "%" refers to a group that does not exist', f ->> 'name' using errcode = '22023';
		end if;
	end loop;
end;
$$;

create function public.data_model_versions_before_insert() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	perform public.validate_data_model_definition(new.definition);
	if not exists (select 1 from public.data_models m where m.id = new.model_id and m.tenant_id = new.tenant_id) then
		raise exception 'Version tenant does not match the model' using errcode = '23514';
	end if;
	return new;
end;
$$;

create trigger data_model_versions_before_insert before insert on public.data_model_versions
	for each row execute function public.data_model_versions_before_insert();

-- Versions are immutable.
create function public.prevent_update() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	raise exception '% rows cannot be changed', tg_table_name using errcode = '42501';
end;
$$;

create trigger data_model_versions_immutable before update on public.data_model_versions
	for each row execute function public.prevent_update();

-- ---------------------------------------------------------------------------
-- Functions used by the app (security invoker: RLS still applies)
-- ---------------------------------------------------------------------------

-- Create a model with an empty first version.
create function public.create_data_model(
	p_tenant_id uuid,
	p_name text,
	p_description text default '',
	p_folder_id uuid default null
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
	new_model_id uuid;
	new_version_id uuid;
begin
	insert into public.data_models (tenant_id, folder_id, name, description, created_by)
	values (p_tenant_id, p_folder_id, trim(p_name), coalesce(p_description, ''), auth.uid())
	returning id into new_model_id;

	insert into public.data_model_versions (tenant_id, model_id, version_no, definition, note, created_by)
	values (p_tenant_id, new_model_id, 1, '{"groups": [], "fields": []}', '', auth.uid())
	returning id into new_version_id;

	update public.data_models set latest_version_id = new_version_id where id = new_model_id;
	return new_model_id;
end;
$$;

-- Save a new version. p_base_version_no is the version the editor started from; if someone
-- else saved in the meantime the save is refused (errcode 40001) instead of overwriting.
create function public.save_data_model_version(
	p_model_id uuid,
	p_definition jsonb,
	p_note text,
	p_base_version_no int
) returns public.data_model_versions
language plpgsql
set search_path = ''
as $$
declare
	model record;
	current_no int;
	result public.data_model_versions;
begin
	select id, tenant_id into model from public.data_models where id = p_model_id for update;
	if not found then
		raise exception 'Data model not found' using errcode = 'P0002';
	end if;

	select coalesce(max(version_no), 0) into current_no
	from public.data_model_versions where model_id = p_model_id;

	if p_base_version_no is distinct from current_no then
		raise exception 'This data model was changed by someone else (now version %)', current_no
			using errcode = '40001';
	end if;

	insert into public.data_model_versions (tenant_id, model_id, version_no, definition, note, created_by)
	values (model.tenant_id, p_model_id, current_no + 1, p_definition, coalesce(trim(p_note), ''), auth.uid())
	returning * into result;

	update public.data_models set latest_version_id = result.id where id = p_model_id;
	return result;
end;
$$;

revoke execute on function public.create_data_model(uuid, text, text, uuid) from public, anon;
revoke execute on function public.save_data_model_version(uuid, jsonb, text, int) from public, anon;
grant execute on function public.create_data_model(uuid, text, text, uuid) to authenticated;
grant execute on function public.save_data_model_version(uuid, jsonb, text, int) to authenticated;
revoke execute on function public.validate_data_model_definition(jsonb) from public, anon;
grant execute on function public.validate_data_model_definition(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.folders enable row level security;
alter table public.data_models enable row level security;
alter table public.data_model_versions enable row level security;

revoke all on public.folders, public.data_models, public.data_model_versions from anon;

-- Folders: every tenant member can read (pickers elsewhere need them); managing needs the
-- privilege of the section the folder belongs to.
create policy "folders: members can read" on public.folders
	for select to authenticated
	using (public.is_tenant_member(tenant_id) or public.is_super_admin());

create policy "folders: managers insert" on public.folders
	for insert to authenticated
	with check (public.has_privilege(tenant_id, public.folder_privilege(kind)));

create policy "folders: managers update" on public.folders
	for update to authenticated
	using (public.has_privilege(tenant_id, public.folder_privilege(kind)))
	with check (public.has_privilege(tenant_id, public.folder_privilege(kind)));

create policy "folders: managers delete" on public.folders
	for delete to authenticated
	using (public.has_privilege(tenant_id, public.folder_privilege(kind)));

-- Data models: members read (needed to create communications), managers write.
create policy "data_models: members can read" on public.data_models
	for select to authenticated
	using (public.is_tenant_member(tenant_id) or public.is_super_admin());

create policy "data_models: managers insert" on public.data_models
	for insert to authenticated
	with check (public.has_privilege(tenant_id, 'data_models.manage'));

create policy "data_models: managers update" on public.data_models
	for update to authenticated
	using (public.has_privilege(tenant_id, 'data_models.manage'))
	with check (public.has_privilege(tenant_id, 'data_models.manage'));

create policy "data_models: managers delete" on public.data_models
	for delete to authenticated
	using (public.has_privilege(tenant_id, 'data_models.manage'));

-- Versions: read like models; insert only (no update or delete policies, so never changed).
create policy "data_model_versions: members can read" on public.data_model_versions
	for select to authenticated
	using (public.is_tenant_member(tenant_id) or public.is_super_admin());

create policy "data_model_versions: managers insert" on public.data_model_versions
	for insert to authenticated
	with check (public.has_privilege(tenant_id, 'data_models.manage'));

revoke update, delete on public.data_model_versions from authenticated;
