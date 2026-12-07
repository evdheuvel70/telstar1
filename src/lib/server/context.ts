import type { Cookies } from '@sveltejs/kit';
import { error } from '@sveltejs/kit';
import { hasPrivilege, resolvePrivileges, type Privilege } from '#lib/auth/privileges.js';
import { m } from '#lib/paraglide/messages.js';

export type TenantSummary = { id: string; name: string; slug: string; defaultLocale: string };

/**
 * Who is signed in, which tenant they are working in and what they may do. Used by the app
 * layout and by form actions (which do not get layout data).
 */
export async function loadAppContext(locals: App.Locals, cookies: Cookies) {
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
				.select('tenants (id, name, slug, settings)')
				.eq('user_id', user.id)
				.eq('active', true)
		]);

	if (profileError) error(500, profileError.message);
	if (tenantsError) error(500, tenantsError.message);

	const memberships: TenantSummary[] = (tenants ?? []).flatMap((t) =>
		t.tenants
			? [
					{
						id: t.tenants.id,
						name: t.tenants.name,
						slug: t.tenants.slug,
						defaultLocale: readDefaultLocale(t.tenants.settings)
					}
				]
			: []
	);
	memberships.sort((a, b) => a.name.localeCompare(b.name));

	// Current tenant: remembered in a cookie, else the first membership. A switcher comes later.
	const wanted = cookies.get('tenant');
	const currentTenant = memberships.find((t) => t.id === wanted) ?? memberships[0] ?? null;

	const privileges = resolvePrivileges({
		isSuperAdmin: profile.is_super_admin,
		isMember: currentTenant !== null
	});

	return { user, profile, tenants: memberships, currentTenant, privileges };
}

function readDefaultLocale(settings: unknown): string {
	const value =
		settings && typeof settings === 'object'
			? (settings as Record<string, unknown>).default_locale
			: undefined;
	return typeof value === 'string' && value ? value : 'en';
}

/** Context for pages that work inside the current tenant and need a privilege. */
export async function requireTenantPrivilege(
	locals: App.Locals,
	cookies: Cookies,
	privilege: Privilege
) {
	const ctx = await loadAppContext(locals, cookies);
	// UX-level check. Real enforcement is RLS in the database.
	if (!ctx.currentTenant || !hasPrivilege(ctx.privileges, privilege)) error(403, m.forbidden());
	return { ...ctx, tenant: ctx.currentTenant };
}
