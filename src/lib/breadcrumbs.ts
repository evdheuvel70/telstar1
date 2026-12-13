import type { Crumb } from '#lib/components/page-header/types.js';
import { folderPath, type FolderRow } from '#lib/folders.js';
import { findNavItem } from '#lib/navigation.js';

type SectionCrumbOptions = {
	/** The sidebar item's href, e.g. `/management/templates`: gives the first item's label and icon. */
	navHref: string;
	/** Resolved link for a folder level; `null` is the section root. */
	folderHref: (folderId: string | null) => string;
	folders?: FolderRow[];
	/** Folder to end at; its ancestors are included. `null` stops at the section root. */
	folderId?: string | null;
};

/**
 * Breadcrumb start for a sidebar section with folders: the sidebar item (with its icon), then
 * the full folder hierarchy. Callers append the current page or object as the last item.
 */
export function sectionCrumbs({
	navHref,
	folderHref,
	folders = [],
	folderId = null
}: SectionCrumbOptions): Crumb[] {
	const item = findNavItem(navHref);
	if (!item) throw new Error(`No sidebar item for ${navHref}`);
	return [
		{ label: item.label(), href: folderHref(null), icon: item.icon },
		...folderPath(folders, folderId).map((f) => ({ label: f.name, href: folderHref(f.id) }))
	];
}
