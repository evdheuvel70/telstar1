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
   plain text area for now.
5. Submit: not built yet.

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
