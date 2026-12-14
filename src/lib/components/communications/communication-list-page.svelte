<script lang="ts">
	import type { Snippet } from 'svelte';
	import { sectionCrumbs } from '#lib/breadcrumbs.js';
	import { LIST_HREF, type CommList } from '#lib/communications/lifecycle.js';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { findNavItem } from '#lib/navigation.js';
	import { communicationPaths } from '#lib/paths.js';
	import type { CommunicationRow } from '#lib/server/communications/lists.js';
	import CommunicationTable from './communication-table.svelte';
	import ListPagination from './list-pagination.svelte';

	/** A sidebar list page of communications: header, table, pages of 25. */
	type Props = {
		list: CommList;
		description: string;
		emptyText: string;
		result: { rows: CommunicationRow[]; total: number; page: number; pageSize: number };
		showCreator?: boolean;
		showStatus?: boolean;
		actions?: Snippet;
	};
	let { list, description, emptyText, result, showCreator, showStatus, actions }: Props = $props();

	const href = $derived(LIST_HREF[list]);
	const title = $derived(findNavItem(href)?.label() ?? '');
	const crumbs = $derived(
		sectionCrumbs({ navHref: href, folderHref: () => communicationPaths.list(href) })
	);
</script>

<svelte:head><title>{title} · Telstar1</title></svelte:head>

<PageHeader {crumbs} {title} {description} {actions} />

<CommunicationTable rows={result.rows} {emptyText} {showCreator} {showStatus} />
<ListPagination page={result.page} pageSize={result.pageSize} total={result.total} />
