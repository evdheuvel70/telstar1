# Telstar1: product requirements

> Status: draft, 2026-12-07. Owner: Erik van den Heuvel.
> Telstar1 was codenamed "Voyager" during early discussions.
>
> Every section separates **Decided** items from **Open questions**. When a
> question is answered, move it to Decided and note the date.

Related documents:

- [Database schema (first cut)](database-schema.md)
- [Build plan](build-plan.md)

---

## 1. What Telstar1 is

Telstar1 is a web portal where businesses create personalised customer
communications, such as letters, policies and onboarding documents, and send
them as **PDF** (print, portal) or **email**.

The core idea:

- Template authors design **templates** in HTML + CSS with **Handlebars**
  placeholders (`{{firstName}}`).
- Only the parts of a template that the author marks as editable can be changed
  by regular users. Everything else (branding, legal text, layout) stays locked.
- A regular user picks a template, selects recipients, fills in the editable
  fields and submits. Telstar1 renders one document per recipient.

Telstar1 is a **new standalone product**. It is not built on OL Connect for
content creation.

### Key use case

An organisation representative creates a customer onboarding document. The
output is an accessible **PDF/UA** that is uploaded to a customer portal. The
same documents for many customers are also combined into a **print stream** for
a variable data print (VDP) job.

---

## 2. Platform and non-functional requirements

### Decided

| Topic | Decision |
|---|---|
| Tenancy | Multi-tenant. Each organisation is a tenant; data is isolated per tenant. |
| Authentication | Required for all use. Supabase Auth. |
| Authorisation | Privilege based. Roles are user-definable sets of privileges (see section 3). |
| UI languages | English and Dutch at launch, built so more languages can be added. |
| Hosting | Everything runs in **EU mainland** (app, database, file storage, rendering, email). |
| Stack | SvelteKit (Svelte 5), shadcn-svelte, Tailwind CSS 4, Supabase (Postgres, Auth, Storage). |
| Local development | Runs in local Docker containers: Supabase CLI local stack, Gotenberg (PDF rendering), a local mail catcher. |
| Templates | HTML + CSS, personalised with Handlebars. |
| Approach | Built step by step, one phase at a time (see [build plan](build-plan.md)). |

### Open questions

- Which EU hosting provider for the app (for example Vercel EU region, Scaleway,
  Hetzner, or a container platform) and Supabase region (Frankfurt is EU).
- Email delivery provider (must be EU hosted, for example Mailjet, Brevo or an
  EU region of Amazon SES).
- Single sign-on (Microsoft Entra ID / SAML) for enterprise tenants: needed at
  launch or later?
- Audit log retention period and GDPR data-retention defaults per tenant.

---

## 3. Users, roles and privileges

### Decided

- **Privileges** are fixed in code (for example `templates.manage`,
  `communications.approve`). **Roles** are named sets of privileges that admins
  define per tenant.
- Example roles (not hard-coded, shipped as defaults):
  - **Super admin**: manages all tenants (platform level).
  - **Admin**: manages one tenant: users, groups, roles, settings.
  - **Power user**: manages templates and styles (CSS).
  - **Editor**: manages content snippets.
  - **User**: creates communications.
  - **Supervisor**: approves communications.
  - **Operator**: runs print production.
- Users belong to one or more **groups**. Members of a group see the
  communications created or prepared by other members of that group.
- **Send on behalf of** another user is a separate privilege.

### User profile

- Fields: name, job title, email, phone, **signature image** (uploaded by the
  user on their profile page).
- Profile data feeds the **sender** field type in templates (see section 6).

### Draft privilege list

| Area | Privileges |
|---|---|
| Communications | `comms.create`, `comms.view_group`, `comms.approve`, `comms.send_on_behalf` |
| Content management | `templates.manage`, `snippets.manage`, `styles.manage`, `media.manage`, `attachments.manage`, `content.approve` |
| Data | `datamodels.manage`, `collections.manage`, `integrations.manage` |
| Production | `production.run` |
| Administration | `users.manage`, `groups.manage`, `roles.manage`, `tenant.settings`, `audit.view` |
| Platform | `tenants.manage` (super admin only) |

### Open questions

- Can privileges be scoped to a folder (for example "editor for brand X only")?
- Can a role be granted per group, or only per user?

---

## 4. Managed content: templates, snippets, styles, media, attachments

### Decided

- Element types: **templates**, **snippets** (reusable HTML/text blocks and
  Handlebars partials), **styles** (CSS), **media** (logos, signature images,
  letterhead/stationery images) and **attachments** (PDFs users can attach).
- **Attachments** get their own section in Management for simpler management.
  Under the hood they use the same file storage and versioning as media.
- All elements can be organised in **nested folders**, for example per brand or
  per topic.
- **Version history** on every element: content, modified timestamp, editor.
- Snippets, styles and media are **shared** across templates. A template
  references each one either:
  - **floating**: always uses the latest version, or
  - **pinned**: uses one specific version.
- Pinned versus floating is a choice for the template author. Regular users
  never see versions.
- A template links to **one data model** (pinned or floating).
- The template editor has an **Insert field** picker that only offers fields
  from the linked data model.
- A template cannot be **published** if it uses fields that do not exist in its
  data model.
- Templates can have multiple **sections** (like chapters).

### Editors

- Code editing (HTML, CSS, Handlebars): Monaco editor.
- Rich text for editable paragraphs: TipTap editor.

### Open questions

- **Content approval workflow** (for example insurance policy text, templates):
  wanted, but how? Suggested: element versions have a status
  (draft > in review > approved) and only approved versions are used by
  floating references.
- Can regular users **add sections** to a communication, or only fill the
  sections the template defines?
- What does "published" mean for a template exactly: a version flagged as the
  live one, with drafts in between?

---

## 5. Data models, data collections and integrations

### Decided

- Each tenant can have multiple **data models**. A data model is **versioned**.
- A data model defines fields: name, label, type, required.
- Field names are **unique per model** and used flat in templates:
  `{{firstName}}`, `{{subject}}`.
- Each field has a **source**:
  - `data`: per recipient, from the data source (CSV, integration, manual).
  - `userinput`: filled in once per communication via the form.
- `userinput` fields carry form options: label, required, input type (plain
  text, number, rich text, date, ...; extensible), help text, default value,
  validation.
- **Data collections** hold recipient data per tenant. Sources:
  - **CSV upload** in the admin portal (smaller organisations). The data is
    **stored in Telstar1** and the UI makes clear it is a stored copy (like a
    Mailchimp audience).
  - **Integrations** with back-end systems via APIs (for example Microsoft
    Dynamics). The external system is the **single source of truth**: data is
    fetched live and not stored persistently.
- Integrations are **not** versioned.
- The **mapping** of source columns (CSV column, Dynamics attribute) to model
  fields lives on each data collection or integration.
- Validation: warn about missing required fields when recipients are selected.

### Open questions

- Which integrations first after CSV? Microsoft Dynamics is the example.
- How are integration credentials stored (Supabase Vault is the likely answer)?
- Data types to support at launch (text, number, date, boolean, email, address
  block, list?).

---

## 6. Template field types (the guided form)

Templates define which fields a user fills in. Field types must be
**extensible** (new types can be added in code later).

### Decided field types

| Field type | Behaviour |
|---|---|
| Date of writing | Date, defaults to today. |
| Subject | Single line text. |
| Sender | Defaults to the logged-in user. Users with `comms.send_on_behalf` can pick another user. Rendered with a **sender partial**: an HTML snippet with Handlebars that shows name, job title, email, phone and signature image. Sender partials are managed as snippets (versioned, foldered, floating or pinned). |
| Editable paragraph | Rich text, edited in TipTap. Can contain inserted data fields. |
| Attachments | User picks one or more PDFs from a collection (files or a folder) chosen by the template author. Print output appends them to the PDF; email output sends them as email attachments. |
| Data-model `userinput` fields | Rendered from the data model's form options. |

### Open questions

- Editable paragraphs that start from a snippet, and paragraphs the user picks
  from a library of approved snippets: proposed in
  [interactive-content.md](interactive-content.md) (content areas).
- Conditional fields or sections (show only when a value is set)?

---

## 7. Communications

A **communication** = template + recipients (data) + output channel. It is a
**batch**: one set of content, many recipients.

### Decided: user flows

1. Log in > **new communication** > select template > give it a title >
   **select recipients** > **fill in fields** > submit for production.
2. Log in > **open a draft** > select recipients > fill in fields > submit.

- Recipients are selected **before** filling in fields.
- The user can stop at any step and save as a **draft**, as long as the
  communication has a title.
- A new communication can be created as a **copy** of an archived one.
- Users can **preview** the output per recipient before submitting.

### Decided: recipient step

Three ways to choose recipients:

1. **Known source**: select from an existing data collection or integration
   (selection UI still to design).
2. **Ad-hoc CSV upload** in the flow, with mapping of CSV columns to data model
   fields. The upload is stored as a **temporary data collection**, with an
   option to make it permanent. Temporary collections are **deleted
   automatically when the communication is archived** (GDPR).
3. **Manual entry** of recipient data.

Suggested, not yet confirmed: auto-match CSV columns by name, and remember the
mapping per set of column headers.

### Decided: lifecycle

```
draft ──► pending approval ──► waiting ──► queued ──► in production ──► sent ──► archived
   ▲            │ (optional)
   │            ▼
   └─edit── rejected ──resubmit──► pending approval
```

| State | Meaning |
|---|---|
| Draft | Being prepared. Needs a title. |
| Pending approval | Only when approval is enabled. A supervisor checks fields and recipients. |
| Rejected | Separate state. Records the approver and review notes. The creator can edit and resubmit. Notes stay in history. |
| Waiting | Submitted, waiting for its slot (for example a scheduled print run). |
| Queued | In the render/output queue. |
| In production | Being rendered or sent. |
| Sent | Output delivered. |
| Archived | Closed. Temporary recipient data is deleted. |

- **Approval is optional**, configurable per tenant.

### Decided: content locking

- Rendering happens **late**: at output or print time.
- Tenant setting **"Lock content at approval"** (default **on**):
  - On: floating references (template, snippets, styles, media, data model)
    are resolved to fixed versions at approval, or at submission when approval
    is off.
  - Off: the latest versions are used at output time.
- The exact versions used are **recorded per generated document**.

### Open questions

- Recipient selection UI for known sources: filters, search, tick boxes, saved
  segments?
- Exact meaning of "waiting" versus "queued" for email (likely identical, and
  "waiting" only matters for print runs).
- Can a communication mix output channels per recipient (for example email if
  an address is known, print otherwise)?
- Who can withdraw a submitted communication, and until which state?

---

## 8. Output channels and rendering

### Decided

- Channels: **PDF** (print), **email**, **portal delivery** (upload PDF to a
  customer portal) and **print streams** for VDP.
- PDFs must be accessible: **PDF/UA**.
- PDF rendering via headless Chromium (Gotenberg container).
- Email HTML gets inlined CSS (Juice).
- **Print streams** combine communications that use the **same template**.
- Print runs start **on a schedule** or **manually** by an operator.
- A **Print production** page (privilege `production.run`) shows queued work
  per template and lets the operator start a run.

### Open questions

- PDF/UA: Chromium alone produces tagged PDF, but full PDF/UA compliance may
  need a post-processing step. To verify with a proof of concept.
- Print stream format: one big PDF, or PDF plus a job ticket (JDF) or an
  index file for the print shop?
- Portal delivery: which portal(s) and which API? Probably an integration type.
- Email: sender address/domain per tenant (SPF/DKIM setup), test mode that
  sends everything to the submitter, "copy me" option (both existed in the old
  WordPress plugin).

---

## 9. User interface

### Decided

- One app and one design for both the user flow and administration.
- Navigation via a side panel (shadcn **Sidebar**) with sections shown
  according to privileges:
  - **Communications**
  - **Management**
  - **System settings**
  - **User profile / account**
- **Dashboard** (home) shows: my drafts, awaiting approval, recently used
  templates, starred templates. Clicking a template starts a new communication.
  Users can star (favourite) templates.

### Proposed sidebar (not yet confirmed beyond the dashboard)

- **Communications**: New, Drafts, Pending approval / Rejected, Submitted,
  Archive, Approvals (supervisors).
- **Management**: Templates, Snippets, Styles, Media, Attachments, Data models,
  Data collections, Integrations, Content approvals.
- **Production**: Print production (operators).
- **System settings**: Users, Groups, Roles and privileges, Tenant settings,
  Tenants (super admin), Audit log.
- **Profile / account**.

---

## 10. Lessons from earlier attempts

- **2023 SvelteKit prototype**: an early UI shell (login, profile, folders,
  stylesheet editor with Monaco and named revisions). No tenancy, roles,
  rendering or data models. Reuse ideas, not code.
- **WordPress plugin** ("OL Cloud App"): proved the flow of template > data
  (single form or CSV batch) > preview > output. Ideas worth keeping: a
  downloadable sample CSV generated from the data model, click a row to preview,
  form defaults from the logged-in user, email test mode and "copy me", a
  clean-up job for stuck and abandoned work. Improvement: Telstar1 adds column
  mapping instead of requiring exact CSV headers.
