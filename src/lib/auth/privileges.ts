/**
 * Privilege-based access control.
 *
 * Roles are user-definable sets of privileges (stored per tenant later). Code only ever checks
 * privileges, never role names. For now `resolvePrivileges` is a stub that grants every
 * tenant member all tenant-level privileges; super-admin-only privileges come from the
 * `profiles.is_super_admin` flag.
 */
export const PRIVILEGES = [
	// Communications
	'communications.create',
	'communications.approve',
	'communications.send_on_behalf',
	// Management
	'templates.manage',
	'snippets.manage',
	'styles.manage',
	'media.manage',
	'attachments.manage',
	'data_models.manage',
	'data_collections.manage',
	'integrations.manage',
	'content.approve',
	'print_production.run',
	// System settings
	'users.manage',
	'groups.manage',
	'roles.manage',
	'tenant.settings',
	'audit_log.view',
	// Platform (super admin)
	'tenants.manage'
] as const;

export type Privilege = (typeof PRIVILEGES)[number];

const SUPER_ADMIN_ONLY: readonly Privilege[] = ['tenants.manage'];

export function resolvePrivileges(opts: { isSuperAdmin: boolean; isMember: boolean }): Privilege[] {
	// TODO: replace with roles -> privileges lookup once roles are modelled.
	if (opts.isSuperAdmin) return [...PRIVILEGES];
	if (!opts.isMember) return [];
	return PRIVILEGES.filter((p) => !SUPER_ADMIN_ONLY.includes(p));
}

export function hasPrivilege(
	privileges: readonly Privilege[],
	required: Privilege | undefined
): boolean {
	return required === undefined || privileges.includes(required);
}
