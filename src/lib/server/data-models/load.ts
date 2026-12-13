import { error } from '@sveltejs/kit';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';
import { emptyDefinition, parseDefinition } from '#lib/data-models/definition.js';

type Client = SupabaseClient<Database>;

export async function loadModel(supabase: Client, tenantId: string, id: string) {
	if (!/^[0-9a-f-]{36}$/i.test(id)) error(404);
	const { data: model, error: err } = await supabase
		.from('data_models')
		.select('id, name, description, folder_id, latest_version_id, created_at, updated_at')
		.eq('id', id)
		.eq('tenant_id', tenantId)
		.maybeSingle();
	if (err) error(500, err.message);
	if (!model) error(404);
	return model;
}

export async function loadVersion(supabase: Client, modelId: string, versionNo?: number) {
	let query = supabase
		.from('data_model_versions')
		.select('id, version_no, definition, comment, change_summary, created_by, created_at')
		.eq('model_id', modelId);
	query =
		versionNo === undefined
			? query.order('version_no', { ascending: false }).limit(1)
			: query.eq('version_no', versionNo);
	const { data, error: err } = await query.maybeSingle();
	if (err) error(500, err.message);
	if (!data) return null;
	return { ...data, definition: parseDefinition(data.definition) ?? emptyDefinition() };
}

/** Display names for user ids (created_by columns). */
export async function userNames(supabase: Client, ids: (string | null)[]) {
	const unique = [...new Set(ids.filter((x): x is string => !!x))];
	if (unique.length === 0) return {} as Record<string, string>;
	const { data } = await supabase.from('profiles').select('id, full_name, email').in('id', unique);
	return Object.fromEntries((data ?? []).map((p) => [p.id, p.full_name || p.email]));
}
