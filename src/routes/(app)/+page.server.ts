import { hasPrivilege } from '#lib/auth/privileges.js';
import { loadAppContext } from '#lib/server/context.js';
import { listCommunications } from '#lib/server/communications/lists.js';
import type { PageServerLoad } from './$types';

/** Dashboard widgets. Only "My drafts" has data so far. */
export const load: PageServerLoad = async ({ locals, cookies }) => {
	const { user, currentTenant, privileges } = await loadAppContext(locals, cookies);
	const drafts =
		currentTenant && hasPrivilege(privileges, 'communications.create')
			? await listCommunications(locals.supabase, currentTenant.id, user.id, 'drafts', {
					pageSize: 5
				})
			: null;
	return { drafts };
};
