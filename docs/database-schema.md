# Telstar1: database schema (first cut)

> Status: draft, 2026-12-07. This is a starting point for discussion, not a
> final design. Table and column names will change as we build.

Telstar1 uses **Supabase**, which is PostgreSQL plus authentication, file
storage and a few extras. Two Postgres features carry most of the weight:

- **Row Level Security (RLS)**: rules inside the database that decide which
  rows a user may see or change. Every tenant-owned table has a `tenant_id`
  column, and RLS makes sure users only ever see rows of tenants they belong
  to. Even a bug in the app cannot leak another tenant's data.
- **JSONB columns**: flexible JSON data inside a row. Used where the shape
  differs per item (field definitions, filled-in values, recipient data).

Files (media, attachments, signatures, generated PDFs) live in **Supabase
Storage** buckets, with paths that start with the tenant id so storage access
rules can use the same tenant check.

---

## 1. Overview

```
tenants ─┬─ tenant_members ── member_roles ── roles ── role_privileges
         ├─ groups ── group_members
         ├─ folders (nested)
         ├─ content_items ── content_versions ── content_references
         ├─ data_models ── data_model_versions
         ├─ data_collections ── collection_records
         ├─ integrations
         ├─ communications ─┬─ communication_recipients
         │                  ├─ communication_events (history)
         │                  └─ generated_documents
         ├─ print_runs ── print_run_items
         └─ audit_log
profiles (one per user, platform wide)
```

---

## 2. Tenants, users and access

```sql
create table tenants (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text unique not null,
  settings    jsonb not null default '{
                 "approval_enabled": false,
                 "lock_content_at_approval": true,
                 "default_locale": "nl"
               }',
  created_at  timestamptz not null default now()
);

-- One row per user (Supabase manages auth.users itself)
create table profiles (
  user_id           uuid primary key references auth.users on delete cascade,
  full_name         text,
  job_title         text,
  email             text,
  phone             text,
  signature_path    text,          -- file in the 'signatures' storage bucket
  locale            text default 'en',
  is_super_admin    boolean not null default false
);

-- Which users belong to which tenant
create table tenant_members (
  tenant_id  uuid references tenants on delete cascade,
  user_id    uuid references auth.users on delete cascade,
  active     boolean not null default true,
  primary key (tenant_id, user_id)
);

-- Roles are user-definable sets of privileges
create table roles (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references tenants on delete cascade,
  name       text not null,
  unique (tenant_id, name)
);

create table role_privileges (
  role_id    uuid references roles on delete cascade,
  privilege  text not null,        -- e.g. 'templates.manage'; list lives in code
  primary key (role_id, privilege)
);

create table member_roles (
  tenant_id  uuid,
  user_id    uuid,
  role_id    uuid references roles on delete cascade,
  primary key (tenant_id, user_id, role_id),
  foreign key (tenant_id, user_id) references tenant_members on delete cascade
);

create table groups (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references tenants on delete cascade,
  name       text not null
);

create table group_members (
  group_id   uuid references groups on delete cascade,
  user_id    uuid references auth.users on delete cascade,
  primary key (group_id, user_id)
);
```

---

## 3. Folders and versioned content

(As built: media and attachments use their own pair, `file_items` and `file_versions`,
because a version holds a file instead of text; see docs/media-library.md.)

Templates, snippets, styles, media and attachments share one pair of tables:
an **item** (the thing in a folder, with a name) and its **versions** (every
saved state). This gives all of them folders, version history and references
in one go.

```sql
create type content_kind as enum
  ('template', 'snippet', 'style', 'media', 'attachment');

create table folders (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references tenants on delete cascade,
  kind       content_kind not null,          -- folder tree per section
  parent_id  uuid references folders on delete cascade,
  name       text not null
);

create table content_items (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null references tenants on delete cascade,
  kind               content_kind not null,
  folder_id          uuid references folders on delete set null,
  name               text not null,
  description        text,
  latest_version_id  uuid,                   -- what "floating" resolves to
  data_model_id      uuid,                   -- templates only
  archived           boolean not null default false,
  created_at         timestamptz not null default now()
);

create table content_versions (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants on delete cascade,
  item_id      uuid not null references content_items on delete cascade,
  version_no   int  not null,
  body         text,         -- HTML / CSS / Handlebars (templates, snippets, styles)
  file_path    text,         -- storage path (media, attachments)
  meta         jsonb not null default '{}',
                             -- templates: sections + editable field definitions
                             -- media: width, height, mime type
  status       text not null default 'draft',  -- draft | approved (if content approval is on)
  created_by   uuid references auth.users,
  created_at   timestamptz not null default now(),
  unique (item_id, version_no)
);

-- What a template version uses, and how (floating or pinned)
create table content_references (
  from_version_id    uuid references content_versions on delete cascade,
  to_item_id         uuid references content_items,
  pinned_version_id  uuid references content_versions,  -- null = floating
  primary key (from_version_id, to_item_id)
);

-- Users can star templates for their dashboard
create table starred_items (
  user_id  uuid references auth.users on delete cascade,
  item_id  uuid references content_items on delete cascade,
  primary key (user_id, item_id)
);
```

Example `meta` for a template version:

```json
{
  "data_model": { "id": "…", "pinned_version_id": null },
  "sections": [
    { "key": "letter", "label": "Letter" }
  ],
  "fields": [
    { "key": "date",      "type": "date_of_writing", "label": "Date" },
    { "key": "subject",   "type": "text",            "label": "Subject", "required": true },
    { "key": "sender",    "type": "sender",          "partial_item_id": "…" },
    { "key": "intro",     "type": "rich_paragraph",  "label": "Introduction", "section": "letter" },
    { "key": "enclosures","type": "attachments",     "folder_id": "…", "multiple": true }
  ]
}
```

---

## 4. Data models, collections and integrations

```sql
create table data_models (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null references tenants on delete cascade,
  name               text not null,
  latest_version_id  uuid
);

create table data_model_versions (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants on delete cascade,
  model_id    uuid not null references data_models on delete cascade,
  version_no  int not null,
  fields      jsonb not null,   -- see example below
  created_by  uuid references auth.users,
  created_at  timestamptz not null default now(),
  unique (model_id, version_no)
);

create table integrations (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants on delete cascade,
  type         text not null,         -- 'dynamics365', later others
  name         text not null,
  config       jsonb not null,        -- endpoint, entity, filters
  secret_id    uuid,                  -- credentials in Supabase Vault
  model_id     uuid references data_models,
  mapping      jsonb not null default '{}'   -- source attribute -> model field
);

create table data_collections (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references tenants on delete cascade,
  name              text not null,
  model_id          uuid references data_models,
  mapping           jsonb not null default '{}',  -- CSV column -> model field
  is_temporary      boolean not null default false,
  communication_id  uuid,               -- set for temporary (ad-hoc) uploads
  created_by        uuid references auth.users,
  created_at        timestamptz not null default now()
);

create table collection_records (
  id             bigint generated always as identity primary key,
  tenant_id      uuid not null references tenants on delete cascade,
  collection_id  uuid not null references data_collections on delete cascade,
  data           jsonb not null       -- already mapped to model field names
);
```

Example `fields` for a data model version (superseded: the built version stores
`definition` with groups and translatable labels, see [data-models.md](data-models.md)):

```json
[
  { "name": "firstName", "label": "First name", "type": "text",  "source": "data",      "required": true },
  { "name": "email",     "label": "Email",      "type": "email", "source": "data" },
  { "name": "subject",   "label": "Subject",    "type": "text",  "source": "userinput",
    "input": "plain", "required": true, "help": "Shown in the letter heading" }
]
```

---

## 5. Communications and output

```sql
create type comm_status as enum (
  'draft', 'pending_approval', 'rejected', 'waiting',
  'queued', 'in_production', 'sent', 'archived'
);

create table communications (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references tenants on delete cascade,
  group_id          uuid references groups,     -- who else can see it
  title             text not null,
  status            comm_status not null default 'draft',
  channel           text not null,              -- 'pdf' | 'email' | 'portal' | 'print_stream'
  template_item_id  uuid not null references content_items,
  recipient_source  jsonb,     -- { "type": "collection", "id": … } | integration + filter | manual
  field_values      jsonb not null default '{}',  -- what the user filled in
  sender_user_id    uuid references auth.users,   -- on-behalf-of when not the creator
  locked_versions   jsonb,     -- resolved versions when content is locked at approval
  copied_from_id    uuid references communications,
  created_by        uuid not null references auth.users,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- Recipients chosen for the batch. For integrations only a key is kept
-- (live data is fetched at render time, no persistent copy).
create table communication_recipients (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references tenants on delete cascade,
  communication_id  uuid not null references communications on delete cascade,
  record_id         bigint references collection_records on delete set null,
  external_key      text,      -- id in the external system
  manual_data       jsonb      -- manual entry
);

-- Full history: state changes, approvals, rejections with review notes
create table communication_events (
  id                bigint generated always as identity primary key,
  tenant_id         uuid not null references tenants on delete cascade,
  communication_id  uuid not null references communications on delete cascade,
  from_status       comm_status,
  to_status         comm_status not null,
  actor_id          uuid references auth.users,
  notes             text,
  created_at        timestamptz not null default now()
);

create table generated_documents (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references tenants on delete cascade,
  communication_id  uuid not null references communications on delete cascade,
  recipient_id      uuid references communication_recipients on delete set null,
  status            text not null default 'pending',   -- pending | ready | sent | error
  file_path         text,        -- generated PDF in storage
  versions_used     jsonb not null,  -- exact versions of template, snippets, styles, model
  error             text,
  created_at        timestamptz not null default now()
);

create table print_runs (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references tenants on delete cascade,
  template_item_id  uuid not null references content_items,
  trigger           text not null,       -- 'schedule' | 'manual'
  started_by        uuid references auth.users,
  status            text not null default 'running',
  output_path       text,
  created_at        timestamptz not null default now()
);

create table print_run_items (
  print_run_id      uuid references print_runs on delete cascade,
  communication_id  uuid references communications,
  primary key (print_run_id, communication_id)
);

create table audit_log (
  id          bigint generated always as identity primary key,
  tenant_id   uuid references tenants on delete cascade,
  actor_id    uuid references auth.users,
  action      text not null,
  target      jsonb,
  created_at  timestamptz not null default now()
);
```

---

## 6. Row Level Security

Two helper functions do the checks. Every policy calls them.

```sql
-- Is the current user an active member of this tenant?
create function is_member(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from tenant_members
    where tenant_id = t and user_id = auth.uid() and active
  ) or exists (
    select 1 from profiles where user_id = auth.uid() and is_super_admin
  );
$$;

-- Does the current user have this privilege in this tenant?
create function has_privilege(t uuid, p text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from member_roles mr
    join role_privileges rp on rp.role_id = mr.role_id
    where mr.tenant_id = t and mr.user_id = auth.uid() and rp.privilege = p
  ) or exists (
    select 1 from profiles where user_id = auth.uid() and is_super_admin
  );
$$;
```

Example policies:

```sql
alter table content_items enable row level security;

-- Anyone in the tenant can read templates, snippets, ...
create policy read_items on content_items for select
  using (is_member(tenant_id));

-- Only users with the right privilege can change them
create policy write_templates on content_items for all
  using (kind = 'template' and has_privilege(tenant_id, 'templates.manage'))
  with check (kind = 'template' and has_privilege(tenant_id, 'templates.manage'));

alter table communications enable row level security;

-- Own communications, communications of your groups, or approvers
create policy read_comms on communications for select using (
  is_member(tenant_id) and (
    created_by = auth.uid()
    or group_id in (select group_id from group_members where user_id = auth.uid())
    or (status = 'pending_approval' and has_privilege(tenant_id, 'comms.approve'))
  )
);
```

Status changes (submit, approve, reject, queue) go through database functions
or server code rather than direct updates, so the lifecycle rules in the
requirements are enforced in one place and every change writes a
`communication_events` row.

---

## 7. Open design points

- Communications currently belong to one group. Users can be in several
  groups, so the creator picks (or defaults) the group. Confirm.
- `content_versions.status` covers content approval if we add it. Not needed
  in the first phases.
- Large CSV uploads: `collection_records` with JSONB is fine for tens of
  thousands of rows. Revisit if tenants upload millions.
- Translations of template content (one template, NL and EN text) are not
  modelled yet.
