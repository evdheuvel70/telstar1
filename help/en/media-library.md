# Media library

Logos, signature images and stationery for templates, under **Management > Media**. Folders work
as in the other sections, see [Folders and versions](folders-and-versions.md).

## Uploading

Click **Upload**, drop a file or choose one, and give it a name (the file name is suggested). Accepted: PNG, JPEG, WebP, GIF,
SVG and PDF (not password protected), up to 10 MB. Names are unique in your organisation.

## The detail page

The detail page shows a preview and the **File details**: file name, type, size, version and
upload date, plus the dimensions of an image, or the number of pages and the page size of a PDF.

- **Replace file** uploads a new version. Templates that use the file show the new one; earlier
  versions are kept.
- **Download** gives you the file.
- The pencil edits the name and description; the menu moves or deletes the file. Deleting removes
  all versions, and templates that use it no longer show it.

## Stationery PDFs

A PDF can be used as a page background (virtual stationery) behind PDF output, with
`--page-background: media("Name")` in a template's CSS. The detail page shows its **Trim size**
next to its full page size: bleed and crop marks outside the trim size are cut off when the PDF
is a page background. See [Page backgrounds](page-backgrounds.md).

## Not yet

Inserting images into the template HTML and a version history page for media.
