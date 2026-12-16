-- Telstar1: PDF files in the media library, used as page backgrounds (stationery) in PDF output.
-- See docs/page-backgrounds.md. The app checks the bytes; the bucket list is a second guard.

update storage.buckets
set allowed_mime_types =
	array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml', 'application/pdf']
where id = 'media';

comment on table public.file_items is
	'Media (images and stationery PDFs) and, later, attachments (PDFs): name, description and folder. Files live in file_versions.';
