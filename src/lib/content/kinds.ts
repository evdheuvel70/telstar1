import type { Component } from 'svelte';
import type { Privilege } from '#lib/auth/privileges.js';
import type { Database } from '#lib/database.types.js';
import { findNavItem } from '#lib/navigation.js';
import { m } from '#lib/paraglide/messages.js';
import { appPath } from '#lib/paths.js';

/**
 * Sections that store versioned text content: templates (HTML), styles (CSS) and snippets
 * (HTML). They share one set of tables (content_items, content_versions), server code and
 * pages; this file holds what differs per section.
 */
export type ContentKind = Database['public']['Enums']['content_kind'];

export const contentKindList: ContentKind[] = ['template', 'style', 'snippet'];

export type ContentText = {
	/** Label of the section root in folder pickers, e.g. "All templates". */
	root: () => string;
	newItem: () => string;
	newItemText: () => string;
	searchPlaceholder: () => string;
	searchEmpty: () => string;
	moveMenu: () => string;
	moveText: () => string;
	deleteMenu: () => string;
	deleteText: () => string;
	nameTaken: () => string;
};

export type ContentKindConfig = {
	kind: ContentKind;
	/** The sidebar item (src/lib/navigation.ts); also the base path of the section. */
	navHref: string;
	privilege: Privilege;
	/** What the content is written in. A source editor for both comes later. */
	language: 'html' | 'css';
	text: ContentText;
};

export const contentKinds: Record<ContentKind, ContentKindConfig> = {
	template: {
		kind: 'template',
		navHref: '/management/templates',
		privilege: 'templates.manage',
		language: 'html',
		text: {
			root: m.tpl_root_folder,
			newItem: m.tpl_new,
			newItemText: m.tpl_new_text,
			searchPlaceholder: m.tpl_search_placeholder,
			searchEmpty: m.tpl_search_empty,
			moveMenu: m.tpl_move_menu,
			moveText: m.tpl_move_text,
			deleteMenu: m.tpl_delete_menu,
			deleteText: m.tpl_delete_text,
			nameTaken: m.tpl_error_name_taken
		}
	},
	style: {
		kind: 'style',
		navHref: '/management/styles',
		privilege: 'styles.manage',
		language: 'css',
		text: {
			root: m.sty_root_folder,
			newItem: m.sty_new,
			newItemText: m.sty_new_text,
			searchPlaceholder: m.sty_search_placeholder,
			searchEmpty: m.sty_search_empty,
			moveMenu: m.sty_move_menu,
			moveText: m.sty_move_text,
			deleteMenu: m.sty_delete_menu,
			deleteText: m.sty_delete_text,
			nameTaken: m.sty_error_name_taken
		}
	},
	snippet: {
		kind: 'snippet',
		navHref: '/management/snippets',
		privilege: 'snippets.manage',
		language: 'html',
		text: {
			root: m.snp_root_folder,
			newItem: m.snp_new,
			newItemText: m.snp_new_text,
			searchPlaceholder: m.snp_search_placeholder,
			searchEmpty: m.snp_search_empty,
			moveMenu: m.snp_move_menu,
			moveText: m.snp_move_text,
			deleteMenu: m.snp_delete_menu,
			deleteText: m.snp_delete_text,
			nameTaken: m.snp_error_name_taken
		}
	}
};

/** The section's sidebar label and icon. */
export function contentNav(kind: ContentKind): { label: string; icon: Component } {
	const item = findNavItem(contentKinds[kind].navHref);
	if (!item) throw new Error(`No sidebar item for ${kind}`);
	return { label: item.label(), icon: item.icon };
}

export function contentPaths(kind: ContentKind) {
	const base = contentKinds[kind].navHref;
	return {
		list: (folderId?: string | null) => appPath(base) + (folderId ? `?folder=${folderId}` : ''),
		editor: (id: string) => appPath(`${base}/${id}`),
		history: (id: string) => appPath(`${base}/${id}/history`),
		compare: (id: string, from: number, to: number) =>
			appPath(`${base}/${id}/compare`) + `?from=${from}&to=${to}`
	};
}

/** Latest CSS of a style (used by the template preview). */
export function styleCssPath(id: string): string {
	return appPath(`/management/styles/${id}/style.css`);
}
