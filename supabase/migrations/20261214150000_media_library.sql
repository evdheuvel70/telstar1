-- Telstar1: media library (logos, signature images, letterhead/stationery images).
--
-- Additive: run with `supabase migration up`.
--
-- Files get their own pair of tables instead of sharing content_items/content_versions: a
-- version holds a file in storage (path, type, size, checksum) rather than a text body, and the
-- text sections (templates, styles, snippets) keep their simpler shape. The same tables will
-- hold attachments (the PDFs users can add to a communication) later, with kind 'attachment'.
--
-- Files live in the private storage bucket "media" as <tenant id>/<random id>.<ext>. A new
-- version uploads a new object; objects are never overwritten, so every version stays
-- available.

create type public.file_kind as enum ('media', 'attachment');

create function public.file_privilege(p_kind public.file_kind) returns text
language sql
immutable
set search_path = ''
as $$
	select case p_kind
		when 'media' then 'media.manage'
		when 'attachment' then 'attachments.manage'
	end;
$$;

create table public.file_items (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null references public.tenants (id) on delete cascade,
	kind public.file_kind not null,
	folder_id uuid references public.folders (id) on delete restrict,
	name text not null check (length(trim(name)) between 1 and 120),
	description text not null default '' check (length(description) <= 2000),
	-- What a "floating" reference to this file resolves to. Set by the functions below.
	latest_version_id uuid,
	created_by uuid references auth.users (id) on delete set null,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create unique index file_items_tenant_kind_name_idx
	on public.file_items (tenant_id, kind, lower(name));
create index file_items_folder_id_idx on public.file_items (folder_id);

comment on table public.file_items is
	'Media (images) and, later, attachments (PDFs): name, description and folder. Files live in file_versions.';

create table public.file_versions (
	id uuid primary key default gen_random_uuid(),
	tenant_id uuid not null references public.tenants (id) on delete cascade,
	item_id uuid not null references public.file_items (id) on delete cascade,
	version_no int not null check (version_no > 0),
	-- Object path in the storage bucket of the item's kind ("media"): <tenant id>/<id>.<ext>.
	file_path text not null check (split_part(file_path, '/', 1) = tenant_id::text),
	-- Name of the uploaded file, shown to users.
	file_name text not null check (length(file_name) between 1 and 255),
	mime_type text not null,
	file_size bigint not null check (file_size >= 0),
	-- SHA-256 of the file (hex): tells whether a new version replaced the file.
	checksum text not null check (checksum ~ '^[0-9a-f]{64}$'),
	-- Images: { "width": px, "height": px } when known.
	meta jsonb not null default '{}' check (jsonb_typeof(meta) = 'object'),
	change_summary jsonb check (change_summary is null or jsonb_typeof(change_summary) = 'object'),
	comment text not null default '' check (length(comment) <= 1000),
	comment_updated_by uuid references auth.users (id) on delete set null,
	comment_updated_at timestamptz,
	created_by uuid references auth.users (id) on delete set null,
	created_at timestamptz not null default now(),
	unique (item_id, version_no)
);

create index file_versions_item_id_idx on public.file_versions (item_id, version_no desc);

comment on table public.file_versions is
	'Every uploaded file of a media item. Rows are never changed after insert, except for their comment.';

alter table public.file_items
	add constraint file_items_latest_version_fkey
	foreign key (latest_version_id) references public.file_versions (id) on delete set null
	deferrable initially deferred;

create trigger file_items_set_updated_at before update on public.file_items
	for each row execute function public.set_updated_at();

-- The folder of an item must be a folder of the same tenant and section.
create function public.file_items_check_folder() returns trigger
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

create trigger file_items_check_folder
	before insert or update of folder_id, tenant_id, kind on public.file_items
	for each row execute function public.file_items_check_folder();

create function public.file_items_keep_kind() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if new.kind <> old.kind or new.tenant_id <> old.tenant_id then
		raise exception 'The section and tenant of a file cannot be changed' using errcode = '42501';
	end if;
	return new;
end;
$$;

create trigger file_items_keep_kind before update of kind, tenant_id on public.file_items
	for each row execute function public.file_items_keep_kind();

create function public.file_versions_check_item() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	if not exists (
		select 1 from public.file_items i where i.id = new.item_id and i.tenant_id = new.tenant_id
	) then
		raise exception 'Version tenant does not match the item' using errcode = '23514';
	end if;
	return new;
end;
$$;

create trigger file_versions_check_item before insert on public.file_versions
	for each row execute function public.file_versions_check_item();

-- Versions are immutable except for their comment (function from the versioning migration).
create trigger file_versions_immutable before update on public.file_versions
	for each row execute function public.versions_only_comment_changes();

-- ---------------------------------------------------------------------------
-- Functions used by the app (security invoker: RLS still applies)
-- ---------------------------------------------------------------------------

-- Create an item with its first file. The file must already be uploaded to storage.
create function public.create_file_item(
	p_tenant_id uuid,
	p_kind public.file_kind,
	p_name text,
	p_description text,
	p_folder_id uuid,
	p_file_path text,
	p_file_name text,
	p_mime_type text,
	p_file_size bigint,
	p_checksum text,
	p_meta jsonb default '{}'
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
	new_item_id uuid;
	new_version_id uuid;
begin
	insert into public.file_items (tenant_id, kind, folder_id, name, description, created_by)
	values (p_tenant_id, p_kind, p_folder_id, trim(p_name), coalesce(p_description, ''), auth.uid())
	returning id into new_item_id;

	insert into public.file_versions (tenant_id, item_id, version_no, file_path, file_name,
		mime_type, file_size, checksum, meta, change_summary, created_by)
	values (p_tenant_id, new_item_id, 1, p_file_path, p_file_name, p_mime_type, p_file_size,
		p_checksum, coalesce(p_meta, '{}'), '{"v": 1, "entries": [{"code": "initial"}]}', auth.uid())
	returning id into new_version_id;

	update public.file_items set latest_version_id = new_version_id where id = new_item_id;
	return new_item_id;
end;
$$;

-- Add a new version (a replaced file). Refused with 40001 when someone else added a version
-- after the one the user started from.
create function public.save_file_version(
	p_item_id uuid,
	p_base_version_no int,
	p_file_path text,
	p_file_name text,
	p_mime_type text,
	p_file_size bigint,
	p_checksum text,
	p_meta jsonb default '{}',
	p_change_summary jsonb default null,
	p_comment text default ''
) returns public.file_versions
language plpgsql
set search_path = ''
as $$
declare
	item record;
	current_no int;
	result public.file_versions;
begin
	select id, tenant_id into item from public.file_items where id = p_item_id for update;
	if not found then
		raise exception 'File not found' using errcode = 'P0002';
	end if;

	select coalesce(max(version_no), 0) into current_no
	from public.file_versions where item_id = p_item_id;
	if p_base_version_no is distinct from current_no then
		raise exception 'This file was changed by someone else (now version %)', current_no
			using errcode = '40001';
	end if;

	insert into public.file_versions (tenant_id, item_id, version_no, file_path, file_name,
		mime_type, file_size, checksum, meta, change_summary, comment, created_by)
	values (item.tenant_id, p_item_id, current_no + 1, p_file_path, p_file_name, p_mime_type,
		p_file_size, p_checksum, coalesce(p_meta, '{}'), p_change_summary,
		coalesce(trim(p_comment), ''), auth.uid())
	returning * into result;

	update public.file_items set latest_version_id = result.id where id = p_item_id;
	return result;
end;
$$;

revoke execute on function public.create_file_item(uuid, public.file_kind, text, text, uuid, text, text, text, bigint, text, jsonb) from public, anon;
revoke execute on function public.save_file_version(uuid, int, text, text, text, bigint, text, jsonb, jsonb, text) from public, anon;
grant execute on function public.create_file_item(uuid, public.file_kind, text, text, uuid, text, text, text, bigint, text, jsonb) to authenticated;
grant execute on function public.save_file_version(uuid, int, text, text, text, bigint, text, jsonb, jsonb, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.file_items enable row level security;
alter table public.file_versions enable row level security;

revoke all on public.file_items, public.file_versions from anon;

-- Every tenant member can read (rendering output uses logos and letterheads); managing needs
-- the privilege of the item's section.
create policy "file_items: members can read" on public.file_items
	for select to authenticated
	using (public.is_tenant_member(tenant_id) or public.is_super_admin());

create policy "file_items: managers insert" on public.file_items
	for insert to authenticated
	with check (public.has_privilege(tenant_id, public.file_privilege(kind)));

create policy "file_items: managers update" on public.file_items
	for update to authenticated
	using (public.has_privilege(tenant_id, public.file_privilege(kind)))
	with check (public.has_privilege(tenant_id, public.file_privilege(kind)));

create policy "file_items: managers delete" on public.file_items
	for delete to authenticated
	using (public.has_privilege(tenant_id, public.file_privilege(kind)));

create policy "file_versions: members can read" on public.file_versions
	for select to authenticated
	using (public.is_tenant_member(tenant_id) or public.is_super_admin());

create policy "file_versions: managers insert" on public.file_versions
	for insert to authenticated
	with check (
		exists (
			select 1 from public.file_items i
			where i.id = item_id and public.has_privilege(i.tenant_id, public.file_privilege(i.kind))
		)
	);

revoke update, delete on public.file_versions from authenticated;

-- ---------------------------------------------------------------------------
-- Storage: private bucket for media files, one folder per tenant
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 10485760,
	array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'])
on conflict (id) do nothing;

create policy "media: tenant members read" on storage.objects
	for select to authenticated
	using (
		bucket_id = 'media'
		and (
			public.is_super_admin()
			or public.is_tenant_member(((storage.foldername(name))[1])::uuid)
		)
	);

create policy "media: managers upload" on storage.objects
	for insert to authenticated
	with check (
		bucket_id = 'media'
		and public.has_privilege(((storage.foldername(name))[1])::uuid, 'media.manage')
	);

-- Only for cleaning up: an upload whose item could not be saved, and files of deleted items.
create policy "media: managers delete" on storage.objects
	for delete to authenticated
	using (
		bucket_id = 'media'
		and public.has_privilege(((storage.foldername(name))[1])::uuid, 'media.manage')
	);
