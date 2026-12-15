# New communication flow

First steps of creating a communication (a batch: one template and content set, many recipients).

1. **Template** (`/communications/new`): published templates as cards. There is no publish step
   yet, so a template counts as published when it is not archived and its latest version has HTML.
   Start creates a draft whose title is the template's name (rename it on the draft page).
   Cards show a standard file icon; a custom icon per template comes with the media library.
2. **Data file** (`/communications/drafts/[id]/data`): only when the template's data model has
   database fields. A CSV upload, parsed on the server with PapaParse (delimiter detected, UTF-8
   or Windows-1252, first row = column names; at most 10 MB, 20,000 rows, 200 columns). It is
   stored as the draft's temporary data collection (`data_collections.is_temporary`), replacing an
   earlier upload, and deleted with the draft.
3. **Map fields** (`/communications/drafts/[id]/mapping`): one column per database field. Columns
   whose header matches a field's name or label (ignoring case, spaces and punctuation) are
   suggested. Required fields must be mapped; rows with empty required values are a warning.
   This is a simple first version; the final design follows Erik's proof of concept.
4. **Fill in fields** (`/communications/drafts/[id]/fields`): the form defined by the user input
   fields of the template's data model (groups as fieldsets), the same component as the form
   preview in the data model editor. Save draft stores valid values and allows empty required
   fields; Continue needs everything valid. Values are stored typed in
   `communications.field_values` (numbers as numbers, checkboxes as booleans). Rich text is a
   plain text area for now. When the template has content areas, the page also shows the Text
   areas list, the shared area panel and a live preview; their values go into
   `communications.content_values` (see `docs/interactive-content.md`, section 12).
5. **Submit** (`/communications/drafts/[id]/submit`): a summary (template, recipients with a
   preview of the first rows, filled-in fields) and an optional note. Opens once every earlier step
   is complete; Continue on Fill in fields goes here. Submit for approval when the tenant has
   approval on, otherwise straight to production (Waiting).

When the data model has no database fields, the Data file and Map fields steps are left out and
Start goes straight to Fill in fields.

## Storage

- `communications`: status starts at `draft`; `recipient_source` = `{ "type": "collection", "id" }`.
  Only the creator (and super admins) can see a communication until groups exist
  (`can_access_communication()`).
- `data_collections`: `columns` (headers in file order), `mapping` (field name -> header),
  `mapping_confirmed_at` (null while the mapping is only a suggestion), `source` (file name,
  delimiter, empty value count per column).
- `collection_records.data` keeps each row as in the file (header -> text), so the mapping can be
  changed without uploading again. The mapping is applied when the data is used.
- `upload_communication_data()` stores an upload in one transaction.

In production (adapter-node) set `BODY_SIZE_LIMIT=12M` so 10 MB uploads are accepted; `vite dev`
has no limit.

## Lifecycle

```
draft ─ submit ─> pending approval ─ approve ─> waiting ─> queued ─> in production ─> sent ─> archived
  ^                  │        │
  └── withdraw ──────┘        └─ reject (notes required) ─> rejected ─ submit again ─> pending approval
```

- With approval off (tenant setting `approval_enabled`, Settings > Tenant settings), submit goes
  straight to waiting.
- Every status change goes through `transition_communication(id, action, notes)`. It checks who
  may take the step (creator: submit, withdraw, archive; `communications.approve`: approve,
  reject; `print_production.run`: queue, start production, mark sent) and in which status, and
  writes `communication_events` (action, from/to status, actor, notes). A trigger blocks status
  changes made any other way.
- Self-approval is allowed for now (one-person testing).
- Rejected: the creator edits it on the draft pages (rejection notice with reviewer and notes)
  and submits again; the notes stay in the history.
- Lock content (`lock_content_at_approval`, default on): at approval, or at submission when
  approval is off, the template, stylesheet and data model are resolved to their current
  versions in `locked_versions`. Withdraw and reject clear it. Snippets follow once templates
  record snippet references.
- Archive (creator, from sent) deletes the temporary data collection (GDPR); `recipient_count`
  (kept at submission) still shows the number.
- Production steps are moved by hand from the communication's menu ("Production (for
  testing)") until the Print production page exists.
- "Create new from this" (`duplicate_communication`): a new draft with the same template and
  filled-in fields, and a copy of the recipient data while the original still has it.

## Pages

- Lists, 25 per page with a page browser: Drafts (draft), Pending and rejected, Submitted
  (waiting to sent), Archive: the user's own. Approvals: everything pending approval in the
  tenant, for approvers.
- `/communications/[id]`: overview of a submitted communication: summary, fields, first
  recipients, history, and the steps the user can take. The creator's drafts and rejected ones
  open on the draft pages instead.
- Dashboard: My drafts card (latest 5, count, View all).

## Unseen changes (red dots)

A communication is unseen for a user when someone else did something to it (an event by
another actor) after the user last opened it (`communication_views`). Opening the overview or the
draft page marks it seen. The sidebar shows a red dot on the lists that hold unseen ones
(`unseen_communications()`), and list rows show a dot (`unseen_communication_ids()`).
