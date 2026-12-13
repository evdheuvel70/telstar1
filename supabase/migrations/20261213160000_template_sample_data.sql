-- Templates store sample data (example values for their data model's fields) in
-- content_versions.meta.sampleData, next to their properties; see src/lib/content/sample-data.ts.
-- The app allows up to 500 KB of sample data; this keeps meta as a whole within bounds.
-- NOT VALID: existing rows are not checked (they are far smaller), new ones are.
alter table public.content_versions
	add constraint content_versions_meta_size check (octet_length(meta::text) <= 1000000) not valid;
