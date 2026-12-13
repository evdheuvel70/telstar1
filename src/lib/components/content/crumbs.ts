import { sectionCrumbs } from '#lib/breadcrumbs.js';
import type { Crumb } from '#lib/components/page-header/types.js';
import { contentKinds, contentPaths, type ContentKind } from '#lib/content/kinds.js';
import type { FolderRow } from '#lib/folders.js';

/** Breadcrumb up to a folder: [icon] Templates / …folders. */
export function contentCrumbs(
	kind: ContentKind,
	folders: FolderRow[],
	folderId: string | null
): Crumb[] {
	return sectionCrumbs({
		navHref: contentKinds[kind].navHref,
		folderHref: contentPaths(kind).list,
		folders,
		folderId
	});
}
