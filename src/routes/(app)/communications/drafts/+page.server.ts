import { error } from '@sveltejs/kit';
import { requireTenantPrivilege } from '#lib/server/context.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies }) => {
	const { tenant, user } = await requireTenantPrivilege(locals, cookies, 'communications.create');
	const { data, error: err } = await locals.supabase
		.from('communications')
		.select(
			'id, title, status, updated_at, template:content_items!communications_template_item_id_fkey (name), data_collections (row_count, is_temporary)'
		)
		.eq('tenant_id', tenant.id)
		.eq('created_by', user.id)
		.in('status', ['draft', 'rejected'])
		.order('updated_at', { ascending: false });
	if (err) error(500, err.message);
	return {
		drafts: data.map((c) => ({
			id: c.id,
			title: c.title,
			status: c.status,
			updatedAt: c.updated_at,
			templateName: c.template?.name ?? '',
			recipients: c.data_collections.find((d) => d.is_temporary)?.row_count ?? null
		}))
	};
};
