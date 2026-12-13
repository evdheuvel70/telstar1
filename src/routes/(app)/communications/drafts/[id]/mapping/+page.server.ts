import { error, fail, redirect } from '@sveltejs/kit';
import { cleanMapping, unmappedRequired } from '#lib/communications/mapping.js';
import { communicationPaths } from '#lib/paths.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadDraft, previewRows } from '#lib/server/communications/load.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, params }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
	const draft = await loadDraft(locals.supabase, tenant.id, params.id);
	const id = draft.communication.id;
	if (draft.fields.length === 0 || !draft.communication.editable) {
		redirect(303, communicationPaths.draft(id));
	}
	if (!draft.dataFile) redirect(303, communicationPaths.data(id));
	return {
		...draft,
		dataFile: draft.dataFile,
		preview: await previewRows(locals.supabase, draft.dataFile.id, 5),
		defaultLocale: tenant.defaultLocale
	};
};

export const actions = {
	/** Save the mapping (form fields `map.<fieldName>` = column header). */
	save: async ({ locals, cookies, params, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
		const draft = await loadDraft(locals.supabase, tenant.id, params.id);
		if (!draft.communication.editable || !draft.dataFile) {
			return fail(409, { error: 'not_editable' as const });
		}

		const form = await request.formData();
		const raw: Record<string, string> = {};
		for (const [key, value] of form) {
			if (key.startsWith('map.') && typeof value === 'string' && value) raw[key.slice(4)] = value;
		}
		const mapping = cleanMapping(raw, draft.fields, draft.dataFile.columns);
		const missing = unmappedRequired(draft.fields, mapping).map((f) => f.name);
		if (missing.length) return fail(400, { error: 'missing' as const, missing, mapping });

		const { error: err } = await locals.supabase
			.from('data_collections')
			.update({ mapping, mapping_confirmed_at: new Date().toISOString() })
			.eq('id', draft.dataFile.id);
		if (err) error(500, err.message);

		redirect(303, communicationPaths.fields(draft.communication.id));
	}
} satisfies Actions;
