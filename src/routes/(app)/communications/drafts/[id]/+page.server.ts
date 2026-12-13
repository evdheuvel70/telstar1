import { error, fail, redirect } from '@sveltejs/kit';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadDraft } from '#lib/server/communications/load.js';
import { communicationPaths } from '#lib/paths.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, params }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
	return loadDraft(locals.supabase, tenant.id, params.id);
};

export const actions = {
	rename: async ({ locals, cookies, params, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
		const draft = await loadDraft(locals.supabase, tenant.id, params.id);
		if (!draft.communication.editable) return fail(409, { error: 'not_editable' as const });
		const raw = (await request.formData()).get('title');
		const title = typeof raw === 'string' ? raw.trim() : '';
		if (!title) return fail(400, { error: 'title' as const });

		const { error: err } = await locals.supabase
			.from('communications')
			.update({ title: title.slice(0, 200) })
			.eq('id', draft.communication.id);
		if (err) error(500, err.message);
		return { renamed: true };
	},

	/** Deletes the draft; its temporary data collection goes with it (on delete cascade). */
	delete: async ({ locals, cookies, params }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
		const draft = await loadDraft(locals.supabase, tenant.id, params.id);
		const { error: err } = await locals.supabase
			.from('communications')
			.delete()
			.eq('id', draft.communication.id)
			.eq('status', 'draft');
		if (err) error(500, err.message);
		redirect(303, communicationPaths.drafts());
	}
} satisfies Actions;
