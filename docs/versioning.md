# Versions: change summaries and comments

Every versioned resource (today: data models, templates, styles, snippets) saves with one click
on **Save version**. No dialog: the new version gets the next number, the author and time, and
an automatically generated **change summary**. A toast confirms it ("Version 7 saved
successfully.") with an **Add comment** action. Comments can also be added or edited later from
the version history (row menu). Adding or editing a comment never creates a version.

| Stored on the version | Purpose                                  | Editable                       |
| --------------------- | ---------------------------------------- | ------------------------------ |
| `change_summary`      | What changed, generated when saving      | No                             |
| `comment`             | Why it changed, written by the user      | Yes, via `set_version_comment` |

Versions saved before summaries existed have no summary (null) and show none; their old
change notes became comments.

## Where the code is

- `src/lib/versioning/summary.ts`: `generateChangeSummary(resourceType, previous, current)`,
  the shared entry point. Never throws; falls back to "Updated <resource>".
- `src/lib/versioning/summaries/<resource>.ts`: one comparison per resource type
  (`generateDataModelSummary`, `generateTemplateSummary`, `generateSnippetSummary`,
  `generateStyleSummary`, `generateMediaSummary`, `generateAttachmentSummary`). Change one of
  these to change what is detected; the save flow and history need no changes.
- `src/lib/versioning/format.ts`: turns a stored summary into text in the reader's language.
  Summaries are stored as codes with parameters (`{ "v": 1, "entries": [...] }`), so English and
  Dutch users each read them in their own language.
- `src/lib/components/versioning`: save toast (`notifyVersionSaved`), the comment dialog and the
  shared `VersionHistory` page body.
- `src/routes/api/version-comment/+server.ts`: saves a comment for any resource type.

## Media and attachments (pending)

They are not built yet, so they are not versioned. Their summary functions exist and work on a
provisional shape (`src/lib/versioning/summaries/file.ts`: checksum, file name, alt text,
properties). When they are built: adapt that shape, add them to `VERSIONED_RESOURCES`
(`src/lib/versioning/types.ts`), to `versionPrivilege` (`src/lib/server/versioning.ts`) and to
`set_version_comment()` in the database.

## Not detected (yet)

- Data model name, description and folder: not versioned.
- Data model sample data (CSV download): generated from the fields, not stored. Template sample
  data is stored with the template version and reported as "Updated sample data".
- Template styles (the template's own CSS, `meta.css`) are reported as "Updated template styles".
  Versions saved before template styles existed have `meta.page` (size, margins) instead; they
  are read as template styles holding the same `@page` rule, so they need no migration.
- Snippet, media and attachment references in templates, and field references in snippets: not
  stored separately from the content yet. Content changes are reported as "Updated … content".
