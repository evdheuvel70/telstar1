import { error, fail, redirect } from '@sveltejs/kit';
import { readFormValues, validateValues } from '#lib/communications/field-values.js';
import { communicationPaths } from '#lib/paths.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadDraft } from '#lib/server/communications/load.js';
import type { Actions, PageServerLoad, RequestEvent } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, params }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
	const draft = await loadDraft(locals.supabase, tenant.id, params.id);
	if (!draft.communication.editable)
		redirect(303, communicationPaths.draft(draft.communication.id));
	return { ...draft, defaultLocale: tenant.defaultLocale };
};

/**
 * Save draft: store what is filled in (filled-in values must be valid, required ones may be
 * empty). Continue: everything must be valid, then go to the Submit step.
 */
async function save({ locals, cookies, params, request }: RequestEvent, requireAll: boolean) {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
	const draft = await loadDraft(locals.supabase, tenant.id, params.id);
	if (!draft.communication.editable) return fail(409, { error: 'not_editable' as const });

	const raw = readFormValues(draft.definition.fields, await request.formData());
	const { values, errors } = validateValues(draft.definition.fields, raw, requireAll);
	if (Object.keys(errors).length) return fail(400, { error: 'invalid' as const, errors, raw });

	const { error: err } = await locals.supabase
		.from('communications')
		.update({ field_values: values })
		.eq('id', draft.communication.id);
	if (err) error(500, err.message);

	if (requireAll) redirect(303, communicationPaths.submit(draft.communication.id));
	return { saved: true };
}

export const actions = {
	save: (event) => save(event, false),
	continue: (event) => save(event, true)
} satisfies Actions;
