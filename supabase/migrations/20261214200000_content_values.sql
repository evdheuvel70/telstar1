-- Content areas: what the user edited or chose per area of the template, keyed by the area id
-- (docs/interactive-content.md, section 6). Areas without an entry use their standard text or
-- preselected options.
alter table public.communications add column content_values jsonb not null default '{}';

-- "Create new from archived" copies the content areas too.
create or replace function public.duplicate_communication(p_communication_id uuid, p_title text) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
	c public.communications;
	new_id uuid;
	old_collection public.data_collections;
	new_collection uuid;
begin
	select * into c from public.communications where id = p_communication_id;
	if not found or not public.can_read_communication(p_communication_id) then
		raise exception 'Communication not found' using errcode = 'P0002';
	end if;
	if not public.has_privilege(c.tenant_id, 'communications.create') then
		raise exception 'Not allowed' using errcode = '42501';
	end if;

	insert into public.communications
		(tenant_id, title, template_item_id, channel, field_values, content_values, copied_from_id,
		 created_by)
	values (
		c.tenant_id, left(coalesce(nullif(trim(p_title), ''), c.title), 200), c.template_item_id,
		c.channel, c.field_values, c.content_values, c.id, auth.uid()
	)
	returning id into new_id;

	select * into old_collection
	from public.data_collections where communication_id = c.id and is_temporary;
	if found then
		insert into public.data_collections
			(tenant_id, name, model_id, columns, mapping, mapping_confirmed_at, source, row_count,
			 is_temporary, communication_id, created_by)
		values (
			old_collection.tenant_id, old_collection.name, old_collection.model_id,
			old_collection.columns, old_collection.mapping, old_collection.mapping_confirmed_at,
			old_collection.source, old_collection.row_count, true, new_id, auth.uid()
		)
		returning id into new_collection;

		insert into public.collection_records (tenant_id, collection_id, row_no, data)
		select r.tenant_id, new_collection, r.row_no, r.data
		from public.collection_records r where r.collection_id = old_collection.id;

		update public.communications
		set recipient_source = jsonb_build_object('type', 'collection', 'id', new_collection)
		where id = new_id;
	end if;

	return new_id;
end;
$$;

