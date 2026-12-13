<script lang="ts">
	import { VersionHistory, type HistoryVersion } from '#lib/components/versioning/index.js';
	import { contentNav, contentPaths, type ContentKind } from '#lib/content/kinds.js';
	import { contentErrorMessage } from '#lib/content/messages.js';
	import type { FolderRow } from '#lib/folders.js';
	import { m } from '#lib/paraglide/messages.js';
	import { contentCrumbs } from './crumbs.js';

	/** Version history of a template, style or snippet (shared layout: VersionHistory). */
	type Props = {
		kind: ContentKind;
		data: {
			item: { id: string; name: string; folderId: string | null };
			folders: FolderRow[];
			versions: HistoryVersion[];
		};
		form: unknown;
	};
	let { kind, data, form }: Props = $props();

	const paths = $derived(contentPaths(kind));
	// [icon] Section / …folders / item (links back to the editor) / Version history.
	const crumbs = $derived([
		...contentCrumbs(kind, data.folders, data.item.folderId),
		{ label: data.item.name, href: paths.editor(data.item.id) },
		{ label: m.dm_history() }
	]);
</script>

<svelte:head>
	<title>{m.dm_history()} · {data.item.name} · {contentNav(kind).label} · Telstar1</title>
</svelte:head>

<VersionHistory
	resourceType={kind}
	resourceId={data.item.id}
	{crumbs}
	versions={data.versions}
	countLabel={m.content_col_lines()}
	compareHref={(from: number, to: number) => paths.compare(data.item.id, from, to)}
	errorText={contentErrorMessage(kind, form)}
/>
