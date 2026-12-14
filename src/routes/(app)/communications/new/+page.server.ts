import { error, fail, redirect } from '@sveltejs/kit';
import { requireTenantPrivilege } from '#lib/server/context.js';
import {
	databaseFields,
	publishedTemplates,
	templateWithModel
} from '#lib/server/communications/load.js';
import { communicationPaths } from '#lib/paths.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, url }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
	const templates = await publishedTemplates(locals.supabase, tenant.id);
	// ?template=<id> preselects a tile (e.g. from the dashboard later).
	const wanted = url.searchParams.get('template');
	return {
		templates,
		selected: templates.some((t) => t.id === wanted) ? wanted : null
	};
};

export const actions = {
	/** Create a draft from the chosen template and go to its first step. */
	start: async ({ locals, cookies, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
		const form = await request.formData();
		const raw = form.get('templateId');
		const templateId = typeof raw === 'string' ? raw : '';

		const published = await publishedTemplates(locals.supabase, tenant.id);
		const template = published.some((t) => t.id === templateId)
			? await templateWithModel(locals.supabase, tenant.id, templateId)
			: null;
		if (!template) return fail(400, { error: 'template' as const, templateId });

		// The title starts as the template's name; it can be renamed on the draft page.
		const { data, error: err } = await locals.supabase
			.from('communications')
			.insert({ tenant_id: tenant.id, title: template.name, template_item_id: template.id })
			.select('id')
			.single();
		if (err) error(500, err.message);

		redirect(
			303,
			databaseFields(template.model?.fields).length > 0
				? communicationPaths.data(data.id)
				: communicationPaths.fields(data.id)
		);
	}
} satisfies Actions;
