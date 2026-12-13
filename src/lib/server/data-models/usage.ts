import type { SupabaseClient } from '@supabase/supabase-js';
import { templateFieldNames } from '#lib/content/template-meta.js';
import type { Database } from '#lib/database.types.js';
import { latestTemplates } from '#lib/server/content/load.js';

/**
 * Which templates use a data model, and which of its fields they use: templates whose latest
 * version links to the model, with the {{field}} names in their HTML.
 */
export type TemplateUsage = { templateId: string; templateName: string; fieldNames: string[] };

export async function templatesUsingModel(
	supabase: SupabaseClient<Database>,
	modelId: string
): Promise<TemplateUsage[]> {
	return (await latestTemplates(supabase))
		.filter((t) => t.meta.dataModelId === modelId)
		.map((t) => ({
			templateId: t.id,
			templateName: t.name,
			fieldNames: templateFieldNames(t.body)
		}));
}

export async function templateCountsByModel(
	supabase: SupabaseClient<Database>,
	modelIds: string[]
): Promise<Record<string, number>> {
	const counts: Record<string, number> = Object.fromEntries(modelIds.map((id) => [id, 0]));
	for (const t of await latestTemplates(supabase)) {
		const id = t.meta.dataModelId;
		if (id && id in counts) counts[id]++;
	}
	return counts;
}
