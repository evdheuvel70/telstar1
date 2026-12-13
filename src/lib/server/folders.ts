import { fail } from '@sveltejs/kit';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';

type FolderKind = Database['public']['Enums']['folder_kind'];
type Client = SupabaseClient<Database>;

export type FolderActionError =
	| 'folder_name_missing'
	| 'folder_name_taken'
	| 'folder_not_empty'
	| 'folder_invalid_parent'
	| 'unexpected';

function str(form: FormData, key: string): string {
	const v = form.get(key);
	return typeof v === 'string' ? v.trim() : '';
}

function failWith(code: FolderActionError, detail?: string) {
	return fail(400, { action: 'folder' as const, error: code, detail });
}

function mapError(err: { code?: string; message: string }) {
	if (err.code === '23505') return failWith('folder_name_taken');
	if (err.code === '23503') return failWith('folder_not_empty');
	if (err.code === '23514') return failWith('folder_invalid_parent', err.message);
	return failWith('unexpected', err.message);
}

/** Form action bodies for folder management, reusable by every section. */
export async function createFolder(
	supabase: Client,
	tenantId: string,
	userId: string,
	kind: FolderKind,
	form: FormData
) {
	const name = str(form, 'name');
	const description = str(form, 'description');
	const parentId = str(form, 'parentId') || null;
	if (!name) return failWith('folder_name_missing');

	const { data, error } = await supabase
		.from('folders')
		.insert({
			tenant_id: tenantId,
			kind,
			parent_id: parentId,
			name,
			description,
			created_by: userId
		})
		.select('id')
		.single();
	if (error) return mapError(error);
	return { action: 'folder' as const, folderId: data.id };
}

/** Name and description. */
export async function renameFolder(supabase: Client, tenantId: string, form: FormData) {
	const id = str(form, 'id');
	const name = str(form, 'name');
	if (!name) return failWith('folder_name_missing');

	const { error } = await supabase
		.from('folders')
		.update({ name, description: str(form, 'description') })
		.eq('id', id)
		.eq('tenant_id', tenantId);
	if (error) return mapError(error);
	return { action: 'folder' as const, folderId: id };
}

export async function moveFolder(supabase: Client, tenantId: string, form: FormData) {
	const id = str(form, 'id');
	const parentId = str(form, 'parentId') || null;
	const { error } = await supabase
		.from('folders')
		.update({ parent_id: parentId })
		.eq('id', id)
		.eq('tenant_id', tenantId);
	if (error) return mapError(error);
	return { action: 'folder' as const, folderId: id };
}

/** Only empty folders can be deleted (the database refuses otherwise). */
export async function deleteFolder(supabase: Client, tenantId: string, form: FormData) {
	const id = str(form, 'id');
	const { data: folder } = await supabase.from('folders').select('parent_id').eq('id', id).single();
	const { error } = await supabase.from('folders').delete().eq('id', id).eq('tenant_id', tenantId);
	if (error) return mapError(error);
	return { action: 'folder' as const, folderId: folder?.parent_id ?? null, deleted: true };
}
