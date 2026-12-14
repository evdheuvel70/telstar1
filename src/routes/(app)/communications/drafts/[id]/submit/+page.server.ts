import { error, fail, redirect } from '@sveltejs/kit';
import { communicationPaths } from '#lib/paths.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadDraft, previewRows, readyToSubmit } from '#lib/server/communications/load.js';
import { communicationSettings, lastRejection } from '#lib/server/communications/lists.js';
import { formText, runTransition } from '#lib/server/communications/transitions.js';
import type { Actions, PageServerLoad } from './$types';

/** Review what will be produced, then submit (for approval, when the tenant has approval on). */
export const load: PageServerLoad = async ({ locals, cookies, params }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
	const draft = await loadDraft(locals.supabase, tenant.id, params.id);
	if (!draft.communication.editable) redirect(303, communicationPaths.view(draft.communication.id));

	const [settings, rows, rejection] = await Promise.all([
		communicationSettings(locals.supabase, tenant.id),
		draft.dataFile ? previewRows(locals.supabase, draft.dataFile.id, 5) : Promise.resolve([]),
		draft.communication.status === 'rejected'
			? lastRejection(locals.supabase, draft.communication.id)
			: Promise.resolve(null)
	]);
	const mapping = draft.dataFile?.mapping ?? {};
	const preview = rows.map((row) =>
		Object.fromEntries(
			draft.fields.map((f) => [f.name, mapping[f.name] ? (row[mapping[f.name]] ?? '') : ''])
		)
	);
	return {
		...draft,
		ready: readyToSubmit(draft),
		settings,
		preview,
		rejection,
		defaultLocale: tenant.defaultLocale
	};
};

export const actions = {
	submit: async ({ locals, cookies, params, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
		const draft = await loadDraft(locals.supabase, tenant.id, params.id);
		if (!draft.communication.editable) return fail(409, { error: 'not_editable' as const });
		if (!readyToSubmit(draft)) return fail(400, { error: 'incomplete' as const });
		const notes = formText(await request.formData(), 'notes');
		const result = await runTransition(locals.supabase, draft.communication.id, 'submit', notes);
		if (result.failure) return result.failure;
		if (!result.status) error(500);
		redirect(303, communicationPaths.view(draft.communication.id));
	}
} satisfies Actions;
