-- Profile page (signature upload and interface language).

-- Signature uploads accept PNG, JPEG and WebP only. SVG is dropped because an SVG
-- can carry scripts; the app checks the file's bytes as well.
update storage.buckets
set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
where id = 'signatures';

-- Interface language: null means "not chosen", so the browser's language (then English) applies.
-- Nobody could choose it before this migration, so existing values are the old default.
alter table public.profiles alter column locale drop not null;
alter table public.profiles alter column locale drop default;
update public.profiles set locale = null;
