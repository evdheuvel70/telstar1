import { error } from '@sveltejs/kit';
import { resolvePrivileges } from '#lib/auth/privileges.js';
import type { LayoutServerLoad } from './$types';

export type TenantSummary = { id: string; name: string; slug: string };

export const load: LayoutServerLoad = async ({ locals, cookies }) => {
	const user = locals.user;
	if (!user) error(401); // The auth guard in hooks.server.ts redirects before this.

	const [{ data: profile, error: profileError }, { data: tenants, error: tenantsError }] =
		await Promise.all([
			locals.supabase
				.from('profiles')
				.select('id, full_name, job_title, email, phone, signature_path, is_super_admin')
				.eq('id', user.id)
				.single(),
			locals.supabase
				.from('tenant_members')
				.select('tenants (id, name, slug)')
				.eq('user_id', user.id)
				.eq('active', true)
		]);

	if (profileError) error(500, profileError.message);
	if (tenantsError) error(500, tenantsError.message);

	const memberships: TenantSummary[] = (tenants ?? []).flatMap((t) =>
		t.tenants ? [t.tenants] : []
	);
	memberships.sort((a, b) => a.name.localeCompare(b.name));

	// Current tenant: remembered in a cookie, else the first membership. A switcher comes later.
	const wanted = cookies.get('tenant');
	const currentTenant = memberships.find((t) => t.id === wanted) ?? memberships[0] ?? null;

	const privileges = resolvePrivileges({
		isSuperAdmin: profile.is_super_admin,
		isMember: currentTenant !== null
	});

	return { profile, tenants: memberships, currentTenant, privileges };
};
