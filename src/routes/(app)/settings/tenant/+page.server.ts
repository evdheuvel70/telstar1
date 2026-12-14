import { error, fail } from '@sveltejs/kit';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { communicationSettings } from '#lib/server/communications/lists.js';
import type { Actions, PageServerLoad } from './$types';

/** Tenant settings. For now only the communication settings (approval, content locking). */
export const load: PageServerLoad = async ({ locals, cookies }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'tenant.settings');
	return { tenant, settings: await communicationSettings(locals.supabase, tenant.id) };
};

export const actions = {
	save: async ({ locals, cookies, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'tenant.settings');
		const form = await request.formData();
		const { error: err } = await locals.supabase.rpc('update_tenant_settings', {
			p_tenant_id: tenant.id,
			p_settings: {
				approval_enabled: form.get('approval_enabled') === 'on',
				lock_content_at_approval: form.get('lock_content_at_approval') === 'on'
			}
		});
		if (err?.code === '42501') return fail(403, { error: 'not_allowed' as const });
		if (err) error(500, err.message);
		return { saved: true };
	}
} satisfies Actions;
