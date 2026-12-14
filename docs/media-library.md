# Media library

Management > Media holds the images templates use: logos, signature images and
letterhead/stationery backgrounds.

## Storage

- `file_items` (name, description, folder) and `file_versions` (one row per
  uploaded file: path, file name, type, size, SHA-256 checksum, `meta` with
  width/height). Kind `media` now; `attachment` is reserved for the
  Attachments section, which will use the same tables.
- Files live in the private storage bucket `media` as
  `<tenant id>/<random id>.<ext>`. A replaced file is a new object and a new
  version; objects are never overwritten, so older versions stay available.
- RLS: tenant members can read; `media.manage` is needed to upload, change or
  delete. Storage policies use the tenant id in the first path segment.
- Accepted: PNG, JPEG, WebP, GIF and SVG, up to 10 MB. The type is detected from
  the file's bytes, not its name. In production (adapter-node) set
  `BODY_SIZE_LIMIT=12M`.

## Pages

- `/management/media`: folder overview (shared FolderBrowser) with thumbnails,
  search, Upload and New folder.
- `/management/media/[id]`: preview, file details, Replace file (new version),
  edit details, Download, Move, Delete.
- `/management/media/[id]/file?v=<n>`: the file itself, served by the app so
  access follows the app's checks; SVGs are sandboxed (no scripts) when opened
  directly. Numbered versions are cached as immutable.

## Not yet

- Version history page, compare and version comments for media.
- Using media from templates (insert image, floating/pinned references).
