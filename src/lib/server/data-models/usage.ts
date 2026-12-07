import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';

/**
 * Which templates use a data model, and which of its fields they use.
 *
 * STUB: templates do not exist yet, so nothing is in use. When templates are built, replace
 * these with real queries (template versions record their data model and the field names
 * they reference). The list page, the editor warnings and the delete check already call these.
 */
export type TemplateUsage = { templateId: string; templateName: string; fieldNames: string[] };

export function templatesUsingModel(
	supabase: SupabaseClient<Database>,
	modelId: string
): Promise<TemplateUsage[]> {
	void supabase;
	void modelId;
	return Promise.resolve([]);
}

export function templateCountsByModel(
	supabase: SupabaseClient<Database>,
	modelIds: string[]
): Promise<Record<string, number>> {
	void supabase;
	return Promise.resolve(Object.fromEntries(modelIds.map((id) => [id, 0])));
}
