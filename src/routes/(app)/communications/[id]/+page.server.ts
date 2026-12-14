import { error, redirect } from '@sveltejs/kit';
import { hasPrivilege } from '#lib/auth/privileges.js';
import {
	availableActions,
	COMM_ACTIONS,
	isEditable,
	type CommAction
} from '#lib/communications/lifecycle.js';
import { m } from '#lib/paraglide/messages.js';
import { communicationPaths } from '#lib/paths.js';
import { loadAppContext } from '#lib/server/context.js';
import { loadDraft, previewRows } from '#lib/server/communications/load.js';
import { communicationHistory, markSeen, profileNames } from '#lib/server/communications/lists.js';
import { formText, runTransition } from '#lib/server/communications/transitions.js';
import type { Actions, PageServerLoad } from './$types';

async function context(locals: App.Locals, cookies: import('@sveltejs/kit').Cookies) {
	const ctx = await loadAppContext(locals, cookies);
	if (!ctx.currentTenant) error(403, m.forbidden());
	return { ...ctx, tenant: ctx.currentTenant };
}

/** Overview of a submitted communication: what was filled in, recipients, history, next steps. */
export const load: PageServerLoad = async ({ locals, cookies, params }) => {
	const { tenant, user, privileges } = await context(locals, cookies);
	const comm = await loadDraft(locals.supabase, tenant.id, params.id);
	const isCreator = comm.communication.createdBy === user.id;
	// The creator changes drafts and rejected ones on the draft pages.
	if (isCreator && isEditable(comm.communication.status))
		redirect(303, communicationPaths.draft(comm.communication.id));

	const [history, names, rows] = await Promise.all([
		communicationHistory(locals.supabase, comm.communication.id),
		profileNames(locals.supabase, [comm.communication.createdBy]),
		comm.dataFile ? previewRows(locals.supabase, comm.dataFile.id, 5) : Promise.resolve([])
	]);
	await markSeen(locals.supabase, comm.communication.id);

	const mapping = comm.dataFile?.mapping ?? {};
	const preview = rows.map((row) =>
		Object.fromEntries(
			comm.fields.map((f) => [f.name, mapping[f.name] ? (row[mapping[f.name]] ?? '') : ''])
		)
	);

	return {
		...comm,
		isCreator,
		createdByName: names.get(comm.communication.createdBy) ?? '',
		history,
		preview,
		defaultLocale: tenant.defaultLocale,
		actions: availableActions({
			status: comm.communication.status,
			isCreator,
			canApprove: hasPrivilege(privileges, 'communications.approve'),
			canRunProduction: hasPrivilege(privileges, 'print_production.run')
		}),
		canDuplicate: hasPrivilege(privileges, 'communications.create')
	};
};

export const actions = {
	/** A lifecycle step; the database checks who may take it and in which status. */
	transition: async ({ locals, cookies, params, request }) => {
		const { tenant } = await context(locals, cookies);
		const comm = await loadDraft(locals.supabase, tenant.id, params.id);
		const form = await request.formData();
		const action = formText(form, 'action') as CommAction;
		if (!COMM_ACTIONS.includes(action) || action === 'submit') error(400);
		const notes = formText(form, 'notes');
		const result = await runTransition(locals.supabase, comm.communication.id, action, notes);
		if (result.failure) return result.failure;
		return { done: action };
	},

	/** A new draft with the same template, filled-in fields and (if still there) recipient data. */
	duplicate: async ({ locals, cookies, params }) => {
		const { tenant } = await context(locals, cookies);
		const comm = await loadDraft(locals.supabase, tenant.id, params.id);
		const { data, error: err } = await locals.supabase.rpc('duplicate_communication', {
			p_communication_id: comm.communication.id,
			p_title: m.comm_copy_title({ title: comm.communication.title }).slice(0, 200)
		});
		if (err) error(err.code === '42501' ? 403 : 500, err.message);
		redirect(303, communicationPaths.draft(data));
	}
} satisfies Actions;
