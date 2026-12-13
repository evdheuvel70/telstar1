import { sectionCrumbs } from '#lib/breadcrumbs.js';
import type { Crumb } from '#lib/components/page-header/types.js';
import type { FolderRow } from '#lib/folders.js';
import { dataModelPaths } from '#lib/paths.js';

/** Breadcrumb up to a data model folder: [Database] Data models / …folders. */
export function dataModelCrumbs(folders: FolderRow[], folderId: string | null): Crumb[] {
	return sectionCrumbs({
		navHref: '/management/data-models',
		folderHref: dataModelPaths.list,
		folders,
		folderId
	});
}
