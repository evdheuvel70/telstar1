<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { NativeSelect } from '#lib/components/ui/native-select/index.js';
	import type { DiffLine } from '#lib/content/diff.js';
	import { contentNav, contentPaths, type ContentKind } from '#lib/content/kinds.js';
	import { formatDateTime } from '#lib/data-models/messages.js';
	import type { FolderRow } from '#lib/folders.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { contentCrumbs } from './crumbs.js';
	import DiffTable from './diff-table.svelte';

	type VersionInfo = {
		versionNo: number;
		note: string;
		createdAt: string;
		createdBy: string | null;
	};
	type Props = {
		kind: ContentKind;
		data: {
			item: { id: string; name: string; folderId: string | null };
			folders: FolderRow[];
			latestNo: number;
			from: VersionInfo;
			to: VersionInfo;
			diff: DiffLine[];
			/** Template styles (CSS) diff, empty when unchanged. */
			stylesDiff: DiffLine[];
			/** Template properties that changed (empty for styles and snippets). */
			properties: {
				property: 'style' | 'dataModel';
				from: string | null;
				to: string | null;
			}[];
		};
	};
	let { kind, data }: Props = $props();

	const paths = $derived(contentPaths(kind));
	const crumbs = $derived([
		...contentCrumbs(kind, data.folders, data.item.folderId),
		{ label: data.item.name, href: paths.editor(data.item.id) },
		{ label: m.dm_history(), href: paths.history(data.item.id) },
		{ label: m.dm_compare_title() }
	]);
	const versionNumbers = $derived(
		Array.from({ length: data.latestNo }, (_, i) => data.latestNo - i)
	);
	const locale = $derived(getLocale());

	const propertyLabel = {
		style: m.tpl_prop_style,
		dataModel: m.tpl_prop_data_model
	};

	const contentChanged = $derived(data.diff.some((l) => l.kind !== 'same'));
</script>

<svelte:head>
	<title>{m.dm_compare_title()} · {data.item.name} · {contentNav(kind).label} · Telstar1</title>
</svelte:head>

<PageHeader {crumbs} title={m.dm_compare_title()}>
	{#snippet actions()}
		<form method="GET" class="flex flex-wrap items-center gap-2">
			<Label for="from" class="text-sm text-muted-foreground">{m.dm_compare_from()}</Label>
			<NativeSelect id="from" name="from" value={String(data.from.versionNo)} class="w-24">
				{#each versionNumbers as n (n)}<option value={String(n)}>v{n}</option>{/each}
			</NativeSelect>
			<Label for="to" class="text-sm text-muted-foreground">{m.dm_compare_to()}</Label>
			<NativeSelect id="to" name="to" value={String(data.to.versionNo)} class="w-24">
				{#each versionNumbers as n (n)}<option value={String(n)}>v{n}</option>{/each}
			</NativeSelect>
			<Button type="submit" variant="outline">{m.dm_compare_button()}</Button>
		</form>
	{/snippet}
</PageHeader>

<div class="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
	{#each [data.from, data.to] as v, i (i)}
		{#if i === 1}<ArrowRight class="hidden size-5 text-muted-foreground md:block" />{/if}
		<Card.Root class="gap-1 py-4">
			<Card.Content class="grid gap-1">
				<div class="flex items-center gap-2">
					<Badge variant={i === 1 ? 'default' : 'secondary'}>v{v.versionNo}</Badge>
					<span class="text-sm">{formatDateTime(v.createdAt, locale)} · {v.createdBy ?? '-'}</span>
				</div>
				<p class="text-sm text-muted-foreground">{v.note || '-'}</p>
			</Card.Content>
		</Card.Root>
	{/each}
</div>

{#if data.properties.length}
	<h2 class="text-lg font-semibold">{m.tpl_tab_properties()}</h2>
	<Card.Root class="py-0">
		<table class="w-full text-sm">
			<tbody>
				{#each data.properties as p (p.property)}
					<tr class="border-b last:border-0">
						<td class="w-48 px-4 py-2 font-medium">{propertyLabel[p.property]()}</td>
						<td class="w-1/3 px-4 py-2 text-muted-foreground line-through">
							{p.from ?? m.tpl_prop_none()}
						</td>
						<td class="w-6"><ArrowRight class="size-4 text-muted-foreground" /></td>
						<td class="px-4 py-2">{p.to ?? m.tpl_prop_none()}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</Card.Root>
{/if}

{#if !contentChanged && !data.stylesDiff.length && !data.properties.length}
	<p class="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
		{m.content_compare_same()}
	</p>
{/if}
{#if contentChanged}
	{#if data.properties.length || data.stylesDiff.length}
		<h2 class="text-lg font-semibold">{m.content_compare_content()}</h2>
	{/if}
	<DiffTable diff={data.diff} />
{/if}
{#if data.stylesDiff.length}
	<h2 class="text-lg font-semibold">{m.tpl_styles_title()}</h2>
	<DiffTable diff={data.stylesDiff} />
{/if}
