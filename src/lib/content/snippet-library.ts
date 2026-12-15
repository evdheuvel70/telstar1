import type { SnippetResolver } from './areas.js';

/**
 * The snippets a template's content areas can use, as the template editor gets them: every
 * snippet of the tenant with its latest text, plus the texts of pinned versions that the saved
 * template refers to.
 */
export type SnippetInfo = {
	id: string;
	name: string;
	/** Folder path and name, e.g. "Policy clauses / Motor / Late payment". */
	label: string;
	description: string;
	folderId: string | null;
	versionNo: number;
	body: string;
	/** Texts of older versions by version number (only those the template pins). */
	pinned: Record<string, string>;
};

export type SnippetFolderInfo = { id: string; label: string };

export type SnippetLibrary = { snippets: SnippetInfo[]; folders: SnippetFolderInfo[] };

/**
 * Snippet texts for rendering. A pinned version that is not loaded (pinned in the editor but not
 * saved yet) shows the latest text until the template is saved.
 */
export function libraryResolver(library: SnippetLibrary): SnippetResolver {
	const byId = new Map(library.snippets.map((s) => [s.id, s]));
	return {
		body: (id, version) => {
			const s = byId.get(id);
			if (!s) return null;
			if (version === null || version === s.versionNo) return s.body;
			return s.pinned[String(version)] ?? s.body;
		},
		name: (id) => byId.get(id)?.name ?? null,
		inFolder: (folderId) =>
			library.snippets
				.filter((s) => s.folderId === folderId)
				.sort((a, b) => a.name.localeCompare(b.name))
	};
}
