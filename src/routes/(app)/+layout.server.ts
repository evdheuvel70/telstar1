import { loadAppContext } from '#lib/server/context.js';
import type { LayoutServerLoad } from './$types';

export type { TenantSummary } from '#lib/server/context.js';

export const load: LayoutServerLoad = async ({ locals, cookies }) => {
	const { profile, tenants, currentTenant, privileges } = await loadAppContext(locals, cookies);
	return { profile, tenants, currentTenant, privileges };
};
