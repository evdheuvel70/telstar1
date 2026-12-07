-- Telstar1: tenants, user profiles and tenant membership, isolated per tenant with RLS.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.tenants (
	id uuid primary key default gen_random_uuid(),
	name text not null check (length(trim(name)) > 0),
	slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]*$'),
	settings jsonb not null default '{
		"approval_enabled": false,
		"lock_content_at_approval": true,
		"default_locale": "nl"
	}'::jsonb,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

comment on table public.tenants is 'An organisation using Telstar1. All tenant data is isolated by tenant_id.';

-- One profile per auth user. Profile fields feed the "sender" field type in templates.
create table public.profiles (
	id uuid primary key references auth.users (id) on delete cascade,
	full_name text not null default '',
	job_title text not null default '',
	email text not null default '',
	phone text not null default '',
	-- Object path in the private "signatures" storage bucket: <user id>/<file name>.
	signature_path text,
	-- UI language: 'en' or 'nl'.
	locale text not null default 'en' check (locale in ('en', 'nl')),
	-- Platform operator: can see and manage all tenants. Only settable by the service role.
	is_super_admin boolean not null default false,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

comment on column public.profiles.signature_path is 'Path in storage bucket "signatures", e.g. <user id>/signature.png';

create table public.tenant_members (
	tenant_id uuid not null references public.tenants (id) on delete cascade,
	user_id uuid not null references public.profiles (id) on delete cascade,
	active boolean not null default true,
	created_at timestamptz not null default now(),
	primary key (tenant_id, user_id)
);

create index tenant_members_user_id_idx on public.tenant_members (user_id);

comment on table public.tenant_members is 'Which users belong to which tenant. Roles and privileges are added later.';

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------

create function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
	new.updated_at = now();
	return new;
end;
$$;

create trigger tenants_set_updated_at before update on public.tenants
	for each row execute function public.set_updated_at();
create trigger profiles_set_updated_at before update on public.profiles
	for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Create a profile for every new auth user
-- ---------------------------------------------------------------------------

create function public.handle_new_user() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
	insert into public.profiles (id, email, full_name)
	values (
		new.id,
		coalesce(new.email, ''),
		coalesce(new.raw_user_meta_data ->> 'full_name', '')
	);
	return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
	for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Helper functions for RLS (security definer avoids recursive policy checks)
-- ---------------------------------------------------------------------------

create function public.is_super_admin() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select coalesce(
		(select p.is_super_admin from public.profiles p where p.id = (select auth.uid())),
		false
	);
$$;

create function public.is_tenant_member(p_tenant_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select exists (
		select 1 from public.tenant_members m
		where m.tenant_id = p_tenant_id and m.user_id = (select auth.uid()) and m.active
	);
$$;

-- True when the current user shares at least one tenant with the given user.
create function public.shares_tenant_with(p_user_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select exists (
		select 1
		from public.tenant_members mine
		join public.tenant_members theirs on theirs.tenant_id = mine.tenant_id
		where mine.user_id = (select auth.uid()) and mine.active and theirs.user_id = p_user_id
	);
$$;

revoke execute on function public.is_super_admin() from public, anon;
revoke execute on function public.is_tenant_member(uuid) from public, anon;
revoke execute on function public.shares_tenant_with(uuid) from public, anon;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.is_tenant_member(uuid) to authenticated;
grant execute on function public.shares_tenant_with(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.tenants enable row level security;
alter table public.profiles enable row level security;
alter table public.tenant_members enable row level security;

-- Anonymous users get nothing.
revoke all on public.tenants, public.profiles, public.tenant_members from anon;

-- Tenants: members see their own tenants; super admins see and manage all.
create policy "tenants: members can read" on public.tenants
	for select to authenticated
	using (public.is_tenant_member(id) or public.is_super_admin());

create policy "tenants: super admins manage" on public.tenants
	for all to authenticated
	using (public.is_super_admin())
	with check (public.is_super_admin());

-- Tenant members: see the member list of your own tenants. Managing members is super admin
-- only for now; tenant admins get a privilege for it once roles exist.
create policy "tenant_members: members can read" on public.tenant_members
	for select to authenticated
	using (public.is_tenant_member(tenant_id) or public.is_super_admin());

create policy "tenant_members: super admins manage" on public.tenant_members
	for all to authenticated
	using (public.is_super_admin())
	with check (public.is_super_admin());

-- Profiles: read your own and those of people in the same tenant (needed for
-- "send on behalf of" and approvals); update only your own.
create policy "profiles: read own and same tenant" on public.profiles
	for select to authenticated
	using (id = (select auth.uid()) or public.shares_tenant_with(id) or public.is_super_admin());

create policy "profiles: update own" on public.profiles
	for update to authenticated
	using (id = (select auth.uid()))
	with check (id = (select auth.uid()));

-- Users must not be able to make themselves super admin.
revoke update on public.profiles from authenticated;
grant update (full_name, job_title, email, phone, signature_path, locale) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: private bucket for user signature images, one folder per user
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('signatures', 'signatures', false, 2097152, array['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'])
on conflict (id) do nothing;

create policy "signatures: owner manages own folder" on storage.objects
	for all to authenticated
	using (bucket_id = 'signatures' and (storage.foldername(name))[1] = (select auth.uid())::text)
	with check (bucket_id = 'signatures' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Same-tenant users can read signatures (rendering "send on behalf of" output).
create policy "signatures: same tenant can read" on storage.objects
	for select to authenticated
	using (
		bucket_id = 'signatures'
		and public.shares_tenant_with(((storage.foldername(name))[1])::uuid)
	);
