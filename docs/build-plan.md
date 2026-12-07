# Telstar1: build plan

> Status: draft, 2026-12-07. We build step by step: each phase ends with
> something Erik can run locally and try, and we agree on the next phase
> before starting it.

## How local development works

Everything runs on your own PC in Docker containers, so you do not need a
cloud account to develop.

| Container / tool | What it does |
|---|---|
| **Supabase CLI** (`supabase start`) | Starts Postgres, authentication, file storage and the Supabase Studio admin UI locally. |
| **Gotenberg** | Turns HTML into PDF with headless Chromium. |
| **Mailpit** | Catches every email the app sends, so you can read it in your browser. Nothing goes out. |
| **SvelteKit dev server** (`npm run dev`) | The Telstar1 app itself, with live reload when code changes. |

Prerequisites on Windows: Docker Desktop (with WSL 2), Node.js LTS, Git.

Database changes are written as **migration files** in the repo
(`supabase/migrations`), so every developer and every environment gets
exactly the same database.

---

## Phase 0: scaffold

Goal: an empty app you can log in to.

- SvelteKit project with Svelte 5, TypeScript, Tailwind 4, shadcn-svelte.
- Paraglide for translations, English and Dutch from day one.
- `docker-compose.yml` for Gotenberg and Mailpit; Supabase CLI config.
- Login, logout, password reset (Supabase Auth, emails land in Mailpit).
- App shell: sidebar with the four sections, empty dashboard, profile page
  (name, job title, email, phone, signature upload).
- First migration: tenants, profiles, members, roles, privileges, groups,
  plus the RLS helper functions. Seed data: one demo tenant and users for each
  example role.
- README with step-by-step setup instructions.

Done when: you can run three commands, open the app, log in as different demo
users and see the sidebar change per role.

## Phase 1: data models and collections

Goal: define what data a communication uses.

- Data model editor: fields with name, label, type, source
  (`data` / `userinput`) and form options. Saving creates a new version.
- Data collections: upload a CSV, map columns to model fields (auto-match by
  name), view the stored records. Clear "stored copy" labelling.
- Download a sample CSV generated from a data model.
- Folder tree component (reused in phase 2).

## Phase 2: templates, snippets, styles, media

Goal: template authors can build a template.

- Folders, version history and floating/pinned references for all content.
- Monaco editor for template HTML, snippets and CSS, with an **Insert field**
  picker from the linked data model.
- Media and attachments library (upload, preview, versions).
- Template settings: data model, sections, editable field definitions
  (date, subject, sender, rich paragraph, attachments, userinput fields).
- Sender partials as snippets.
- Publish check: block publishing if the template uses unknown fields.
- Live preview with sample data (HTML in the browser).

## Phase 3: new-communication flow

Goal: a regular user can prepare a communication.

- Dashboard: my drafts, awaiting approval, recent and starred templates.
- Wizard: pick template > title > recipients > fill in fields > review.
- Recipient step: existing collection, ad-hoc CSV (temporary collection with
  mapping), manual entry. Warn about missing required fields.
- Field form generated from the template's field definitions; TipTap for rich
  paragraphs; sender with "on behalf of" for users with the privilege.
- Save as draft at any step; copy from an archived communication.
- Optional approval: submit, approve, reject with notes, resubmit.
  "Lock content at approval" resolves versions.
- Communication lists per state, with history.

## Phase 4: rendering and output

Goal: real documents come out.

- Render pipeline: Handlebars + resolved template/snippets/styles + recipient
  data > HTML > Gotenberg > PDF. Attachments appended.
- Preview per recipient before submitting.
- Job queue with states waiting > queued > in production > sent; record the
  exact versions used per document.
- Email output with inlined CSS (Juice), attachments, test mode and
  "copy me". Locally all mail goes to Mailpit.
- Proof of concept for PDF/UA compliance.

## Later phases (to be planned)

- Print production page and print streams (scheduled and manual runs).
- Portal delivery.
- Integrations (Microsoft Dynamics first), with live data and no stored copy.
- Content approval workflow.
- Archive clean-up (delete temporary collections), audit log UI, tenant admin
  for super admins.
- Hosting setup in the EU and a deployment pipeline.
