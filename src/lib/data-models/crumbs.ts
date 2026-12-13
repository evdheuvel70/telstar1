import type { Crumb } from '#lib/components/page-header/types.js';
import { folderPath, type FolderRow } from '#lib/folders.js';
import { m } from '#lib/paraglide/messages.js';
import { dataModelPaths } from '#lib/paths.js';

/** Breadcrumb for pages inside a data model folder: Management / Data models / …folders. */
export function dataModelCrumbs(folders: FolderRow[], folderId: string | null): Crumb[] {
	return [
		{ label: m.nav_section_management() },
		{ label: m.nav_data_models(), href: dataModelPaths.list(null) },
		...folderPath(folders, folderId).map((f) => ({
			label: f.name,
			href: dataModelPaths.list(f.id)
		}))
	];
}
