import { error } from '@sveltejs/kit';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ContentKind } from '#lib/content/kinds.js';
import type { Database } from '#lib/database.types.js';

type Client = SupabaseClient<Database>;

export async function loadItem(supabase: Client, tenantId: string, kind: ContentKind, id: string) {
	if (!/^[0-9a-f-]{36}$/i.test(id)) error(404);
	const { data: item, error: err } = await supabase
		.from('content_items')
		.select('id, kind, name, description, folder_id, latest_version_id, created_at, updated_at')
		.eq('id', id)
		.eq('tenant_id', tenantId)
		.eq('kind', kind)
		.maybeSingle();
	if (err) error(500, err.message);
	if (!item) error(404);
	return item;
}

/** One version, or the latest when `versionNo` is left out. */
export async function loadVersion(supabase: Client, itemId: string, versionNo?: number) {
	let query = supabase
		.from('content_versions')
		.select('id, version_no, body, note, created_by, created_at')
		.eq('item_id', itemId);
	query =
		versionNo === undefined
			? query.order('version_no', { ascending: false }).limit(1)
			: query.eq('version_no', versionNo);
	const { data, error: err } = await query.maybeSingle();
	if (err) error(500, err.message);
	return data;
}

export async function loadFolders(supabase: Client, tenantId: string, kind: ContentKind) {
	const { data, error: err } = await supabase
		.from('folders')
		.select('id, parent_id, name, description')
		.eq('tenant_id', tenantId)
		.eq('kind', kind);
	if (err) error(500, err.message);
	return data;
}
