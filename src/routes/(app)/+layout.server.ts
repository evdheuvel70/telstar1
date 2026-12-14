import { LIST_HREF, type CommList } from '#lib/communications/lifecycle.js';
import { loadAppContext } from '#lib/server/context.js';
import { unseenCounts } from '#lib/server/communications/lists.js';
import type { LayoutServerLoad } from './$types';

export type { TenantSummary } from '#lib/server/context.js';

export const load: LayoutServerLoad = async ({ locals, cookies, depends, url }) => {
	// Sidebar dots: refreshed on every navigation, and by invalidate('app:unseen') once a page
	// has marked a communication as seen.
	depends('app:unseen');
	void url.pathname;

	const { profile, tenants, currentTenant, privileges } = await loadAppContext(locals, cookies);
	const counts = currentTenant ? await unseenCounts(locals.supabase, currentTenant.id) : {};
	/** Sidebar hrefs that get a red dot: lists with communications changed by someone else. */
	const unseen = Object.entries(counts)
		.filter(([, n]) => (n ?? 0) > 0)
		.map(([list]) => LIST_HREF[list as CommList])
		.filter(Boolean);
	return { profile, tenants, currentTenant, privileges, unseen };
};
