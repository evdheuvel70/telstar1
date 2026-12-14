import { requireTenantPrivilege } from '#lib/server/context.js';
import { listCommunications, pageParam } from '#lib/server/communications/lists.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, url }) => {
	const { tenant, user } = await requireTenantPrivilege(locals, cookies, 'communications.approve');
	return {
		result: await listCommunications(locals.supabase, tenant.id, user.id, 'approvals', {
			page: pageParam(url)
		})
	};
};
