import type { Component } from 'svelte';
import { m } from '#lib/paraglide/messages.js';
import { hasPrivilege, type Privilege } from '#lib/auth/privileges.js';

import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
import FilePlus from '@lucide/svelte/icons/file-plus';
import FilePen from '@lucide/svelte/icons/file-pen';
import Hourglass from '@lucide/svelte/icons/hourglass';
import Send from '@lucide/svelte/icons/send';
import Archive from '@lucide/svelte/icons/archive';
import CheckCheck from '@lucide/svelte/icons/check-check';
import LayoutTemplate from '@lucide/svelte/icons/layout-template';
import TextQuote from '@lucide/svelte/icons/text-quote';
import Palette from '@lucide/svelte/icons/palette';
import Image from '@lucide/svelte/icons/image';
import Paperclip from '@lucide/svelte/icons/paperclip';
import Database from '@lucide/svelte/icons/database';
import Table from '@lucide/svelte/icons/table';
import Plug from '@lucide/svelte/icons/plug';
import ShieldCheck from '@lucide/svelte/icons/shield-check';
import Printer from '@lucide/svelte/icons/printer';
import Users from '@lucide/svelte/icons/users';
import UsersRound from '@lucide/svelte/icons/users-round';
import KeyRound from '@lucide/svelte/icons/key-round';
import Settings from '@lucide/svelte/icons/settings';
import Building2 from '@lucide/svelte/icons/building-2';
import ScrollText from '@lucide/svelte/icons/scroll-text';

export type NavItem = {
	/** Path under the app, e.g. `/communications/new`. */
	href: string;
	label: () => string;
	icon: Component;
	privilege?: Privilege;
};

export type NavSection = {
	id: 'communications' | 'management' | 'settings';
	label: () => string;
	items: NavItem[];
};

export const dashboardItem: NavItem = {
	href: '/',
	label: m.nav_dashboard,
	icon: LayoutDashboard
};

export const navSections: NavSection[] = [
	{
		id: 'communications',
		label: m.nav_section_communications,
		items: [
			{
				href: '/communications/new',
				label: m.nav_new_communication,
				icon: FilePlus,
				privilege: 'communications.create'
			},
			{ href: '/communications/drafts', label: m.nav_drafts, icon: FilePen },
			{ href: '/communications/pending', label: m.nav_pending, icon: Hourglass },
			{ href: '/communications/submitted', label: m.nav_submitted, icon: Send },
			{ href: '/communications/archive', label: m.nav_archive, icon: Archive },
			{
				href: '/communications/approvals',
				label: m.nav_approvals,
				icon: CheckCheck,
				privilege: 'communications.approve'
			}
		]
	},
	{
		id: 'management',
		label: m.nav_section_management,
		items: [
			{
				href: '/management/templates',
				label: m.nav_templates,
				icon: LayoutTemplate,
				privilege: 'templates.manage'
			},
			{
				href: '/management/snippets',
				label: m.nav_snippets,
				icon: TextQuote,
				privilege: 'snippets.manage'
			},
			{
				href: '/management/styles',
				label: m.nav_styles,
				icon: Palette,
				privilege: 'styles.manage'
			},
			{ href: '/management/media', label: m.nav_media, icon: Image, privilege: 'media.manage' },
			{
				href: '/management/attachments',
				label: m.nav_attachments,
				icon: Paperclip,
				privilege: 'attachments.manage'
			},
			{
				href: '/management/data-models',
				label: m.nav_data_models,
				icon: Database,
				privilege: 'data_models.manage'
			},
			{
				href: '/management/data-collections',
				label: m.nav_data_collections,
				icon: Table,
				privilege: 'data_collections.manage'
			},
			{
				href: '/management/integrations',
				label: m.nav_integrations,
				icon: Plug,
				privilege: 'integrations.manage'
			},
			{
				href: '/management/content-approvals',
				label: m.nav_content_approvals,
				icon: ShieldCheck,
				privilege: 'content.approve'
			},
			{
				href: '/management/print-production',
				label: m.nav_print_production,
				icon: Printer,
				privilege: 'print_production.run'
			}
		]
	},
	{
		id: 'settings',
		label: m.nav_section_settings,
		items: [
			{ href: '/settings/users', label: m.nav_users, icon: Users, privilege: 'users.manage' },
			{
				href: '/settings/groups',
				label: m.nav_groups,
				icon: UsersRound,
				privilege: 'groups.manage'
			},
			{ href: '/settings/roles', label: m.nav_roles, icon: KeyRound, privilege: 'roles.manage' },
			{
				href: '/settings/tenant',
				label: m.nav_tenant_settings,
				icon: Settings,
				privilege: 'tenant.settings'
			},
			{
				href: '/settings/tenants',
				label: m.nav_tenants,
				icon: Building2,
				privilege: 'tenants.manage'
			},
			{
				href: '/settings/audit-log',
				label: m.nav_audit_log,
				icon: ScrollText,
				privilege: 'audit_log.view'
			}
		]
	}
];

/** Sections and items the user may see; sections without visible items are dropped. */
export function visibleSections(privileges: readonly Privilege[]): NavSection[] {
	return navSections
		.map((s) => ({ ...s, items: s.items.filter((i) => hasPrivilege(privileges, i.privilege)) }))
		.filter((s) => s.items.length > 0);
}

export function findNavItem(pathname: string): NavItem | undefined {
	for (const s of navSections) {
		const item = s.items.find((i) => i.href === pathname);
		if (item) return item;
	}
	return undefined;
}
