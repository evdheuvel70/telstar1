/** Folder trees, shared by every section that organises items in folders. */

export type FolderRow = { id: string; parent_id: string | null; name: string };

export type FolderNode = FolderRow & { children: FolderNode[]; depth: number };

export function buildFolderTree(rows: FolderRow[]): FolderNode[] {
	const nodes = new Map<string, FolderNode>(
		rows.map((r) => [r.id, { ...r, children: [], depth: 0 }])
	);
	const roots: FolderNode[] = [];
	for (const node of nodes.values()) {
		const parent = node.parent_id ? nodes.get(node.parent_id) : undefined;
		if (parent) parent.children.push(node);
		else roots.push(node);
	}
	const sort = (list: FolderNode[], depth: number) => {
		list.sort((a, b) => a.name.localeCompare(b.name));
		for (const n of list) {
			n.depth = depth;
			sort(n.children, depth + 1);
		}
	};
	sort(roots, 0);
	return roots;
}

/** Depth-first list, for <select> options with indentation. */
export function flattenFolderTree(tree: FolderNode[]): FolderNode[] {
	return tree.flatMap((n) => [n, ...flattenFolderTree(n.children)]);
}

/** Folders from the root down to `id` (inclusive), for breadcrumbs. */
export function folderPath(rows: FolderRow[], id: string | null): FolderRow[] {
	const byId = new Map(rows.map((r) => [r.id, r]));
	const path: FolderRow[] = [];
	let current = id ? byId.get(id) : undefined;
	while (current && path.length < 50) {
		path.unshift(current);
		current = current.parent_id ? byId.get(current.parent_id) : undefined;
	}
	return path;
}

/** The ids of a folder and everything below it. */
export function descendantIds(rows: FolderRow[], id: string): Set<string> {
	const ids = new Set([id]);
	let grew = true;
	while (grew) {
		grew = false;
		for (const r of rows) {
			if (r.parent_id && ids.has(r.parent_id) && !ids.has(r.id)) {
				ids.add(r.id);
				grew = true;
			}
		}
	}
	return ids;
}
