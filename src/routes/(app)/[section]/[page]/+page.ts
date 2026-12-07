import { error } from '@sveltejs/kit';
import { hasPrivilege } from '#lib/auth/privileges.js';
import { findNavItem } from '#lib/navigation.js';
import { m } from '#lib/paraglide/messages.js';
import type { PageLoad } from './$types';

// Placeholder for every sidebar page that is not built yet. A real page added as
// e.g. src/routes/(app)/management/templates/+page.svelte takes precedence over this route.
export const load: PageLoad = async ({ url, parent }) => {
	const item = findNavItem(url.pathname);
	if (!item) error(404);

	// UX-level check only. Real enforcement is RLS in the database (and server actions).
	const { privileges } = await parent();
	if (!hasPrivilege(privileges, item.privilege)) error(403, m.forbidden());

	return { href: item.href };
};
