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
	import { cn } from '#lib/utils.js';
	import { contentCrumbs } from './crumbs.js';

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
			/** Template properties that changed (empty for styles and snippets). */
			properties: {
				property: 'style' | 'dataModel' | 'pageSize' | 'margins';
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
		dataModel: m.tpl_prop_data_model,
		pageSize: m.tpl_prop_page_size,
		margins: m.tpl_prop_margins
	};

	const added = $derived(data.diff.filter((l) => l.kind === 'added').length);
	const removed = $derived(data.diff.filter((l) => l.kind === 'removed').length);

	/** Unchanged lines shown around each change; longer unchanged runs are folded. */
	const CONTEXT = 3;
	let showAll = $state(false);

	type Row = { type: 'line'; line: DiffLine } | { type: 'fold'; count: number };
	const rows: Row[] = $derived.by(() => {
		const lines = data.diff;
		if (showAll) return lines.map((line) => ({ type: 'line' as const, line }));
		const keep = lines.map(() => false);
		lines.forEach((l, i) => {
			if (l.kind === 'same') return;
			for (let j = Math.max(0, i - CONTEXT); j <= Math.min(lines.length - 1, i + CONTEXT); j++) {
				keep[j] = true;
			}
		});
		// Folding a single line saves no space, so show it.
		keep.forEach((k, i) => {
			if (!k && (i === 0 || keep[i - 1]) && (i === keep.length - 1 || keep[i + 1])) keep[i] = true;
		});
		const out: Row[] = [];
		let folded = 0;
		lines.forEach((line, i) => {
			if (keep[i]) {
				if (folded) out.push({ type: 'fold', count: folded });
				folded = 0;
				out.push({ type: 'line', line });
			} else folded++;
		});
		if (folded) out.push({ type: 'fold', count: folded });
		return out;
	});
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
	{#if added || removed}<h2 class="text-lg font-semibold">{m.content_compare_content()}</h2>{/if}
{/if}

{#if added === 0 && removed === 0}
	{#if !data.properties.length}
		<p class="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
			{m.content_compare_same()}
		</p>
	{/if}
{:else}
	<div class="flex flex-wrap items-center justify-between gap-2">
		<p class="text-sm">
			<span class="text-emerald-700 dark:text-emerald-400">
				{m.content_compare_added({ count: added })}
			</span>
			·
			<span class="text-destructive">{m.content_compare_removed({ count: removed })}</span>
		</p>
		<Button variant="outline" size="sm" onclick={() => (showAll = !showAll)}>
			{showAll ? m.content_compare_changes_only() : m.content_compare_show_all()}
		</Button>
	</div>
	<Card.Root class="overflow-hidden py-0">
		<div class="overflow-x-auto">
			<table class="w-full border-collapse font-mono text-xs leading-5">
				<tbody>
					{#each rows as row, i (i)}
						{#if row.type === 'fold'}
							<tr class="bg-muted/50 text-muted-foreground">
								<td colspan="4" class="px-4 py-1 font-sans">
									{m.content_compare_folded({ count: row.count })}
								</td>
							</tr>
						{:else}
							{@const l = row.line}
							<tr
								class={cn(
									l.kind === 'added' && 'bg-emerald-600/10',
									l.kind === 'removed' && 'bg-destructive/10'
								)}
							>
								<td class="w-12 px-2 text-right text-muted-foreground select-none">
									{l.kind === 'added' ? '' : l.from}
								</td>
								<td class="w-12 px-2 text-right text-muted-foreground select-none">
									{l.kind === 'removed' ? '' : l.to}
								</td>
								<td
									class={cn(
										'w-5 text-center select-none',
										l.kind === 'added' && 'text-emerald-700 dark:text-emerald-400',
										l.kind === 'removed' && 'text-destructive'
									)}
								>
									{l.kind === 'added' ? '+' : l.kind === 'removed' ? '-' : ''}
								</td>
								<td class="pr-4 whitespace-pre [tab-size:2]">{l.text}</td>
							</tr>
						{/if}
					{/each}
				</tbody>
			</table>
		</div>
	</Card.Root>
{/if}
