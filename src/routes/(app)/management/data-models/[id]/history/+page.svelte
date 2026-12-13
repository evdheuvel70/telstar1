<script lang="ts">
	import { enhance } from '$app/forms';
	import GitCompare from '@lucide/svelte/icons/git-compare';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { dataModelCrumbs } from '#lib/data-models/crumbs.js';
	import { formatDateTime, formErrorMessage } from '#lib/data-models/messages.js';
	import { m } from '#lib/paraglide/messages.js';
	import { dataModelPaths } from '#lib/paths.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const editorHref = $derived(dataModelPaths.editor(data.model.id));
	// [Database] Data models / …folders / model (links back to the editor) / Version history.
	const crumbs = $derived([
		...dataModelCrumbs(data.folders, data.model.folderId),
		{ label: data.model.name, href: editorHref },
		{ label: m.dm_history() }
	]);
	const compareHref = (from: number, to: number) => dataModelPaths.compare(data.model.id, from, to);

	const latestNo = $derived(data.versions[0]?.versionNo ?? 0);
	// Default selection: the latest version and the one before it.
	const initialLatest = () => data.versions[0]?.versionNo ?? 1;
	let from = $state(Math.max(1, initialLatest() - 1));
	let to = $state(initialLatest());
</script>

<svelte:head><title>{m.dm_history()} · {data.model.name} · Telstar1</title></svelte:head>

<PageHeader {crumbs} title={m.dm_history()}>
	{#snippet actions()}
		{#if data.versions.length > 1}
			<Button href={compareHref(from, to)} disabled={from === to}>
				<GitCompare />
				{m.dm_compare_selected({ from, to })}
			</Button>
		{/if}
	{/snippet}
</PageHeader>

{#if formErrorMessage(form)}
	<p role="alert" class="text-sm text-destructive">{formErrorMessage(form)}</p>
{/if}

<Card.Root class="py-0">
	<Table.Root>
		<Table.Header>
			<Table.Row>
				<Table.Head class="pl-4">{m.dm_col_version()}</Table.Head>
				{#if data.versions.length > 1}
					<Table.Head class="text-center">{m.dm_compare_from()}</Table.Head>
					<Table.Head class="text-center">{m.dm_compare_to()}</Table.Head>
				{/if}
				<Table.Head>{m.dm_col_saved()}</Table.Head>
				<Table.Head>{m.dm_change_note()}</Table.Head>
				<Table.Head class="text-right">{m.dm_col_fields()}</Table.Head>
				<Table.Head class="pr-4"><span class="sr-only">{m.common_actions()}</span></Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each data.versions as v (v.versionNo)}
				<Table.Row>
					<Table.Cell class="pl-4">
						<Badge variant={v.versionNo === latestNo ? 'default' : 'secondary'}>
							v{v.versionNo}
						</Badge>
						{#if v.versionNo === latestNo}
							<span class="ml-1 text-xs text-muted-foreground">{m.dm_latest()}</span>
						{/if}
					</Table.Cell>
					{#if data.versions.length > 1}
						<Table.Cell class="text-center">
							<input
								type="radio"
								name="from"
								value={v.versionNo}
								bind:group={from}
								aria-label="{m.dm_compare_from()} v{v.versionNo}"
								class="accent-primary"
							/>
						</Table.Cell>
						<Table.Cell class="text-center">
							<input
								type="radio"
								name="to"
								value={v.versionNo}
								bind:group={to}
								aria-label="{m.dm_compare_to()} v{v.versionNo}"
								class="accent-primary"
							/>
						</Table.Cell>
					{/if}
					<Table.Cell class="text-sm">
						{formatDateTime(v.createdAt, getLocale())}
						<div class="text-xs text-muted-foreground">{v.createdBy ?? '-'}</div>
					</Table.Cell>
					<Table.Cell class="max-w-md text-sm whitespace-normal">{v.note || '-'}</Table.Cell>
					<Table.Cell class="text-right tabular-nums">{v.fieldCount}</Table.Cell>
					<Table.Cell class="pr-4">
						<div class="flex justify-end gap-1">
							{#if v.versionNo > 1}
								<Button variant="ghost" size="sm" href={compareHref(v.versionNo - 1, v.versionNo)}>
									<GitCompare />
									{m.dm_compare_previous()}
								</Button>
							{/if}
							{#if v.versionNo !== latestNo}
								<form method="POST" action="?/restore" use:enhance>
									<input type="hidden" name="versionNo" value={v.versionNo} />
									<Button type="submit" variant="ghost" size="sm">
										<RotateCcw />
										{m.dm_restore()}
									</Button>
								</form>
							{/if}
						</div>
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</Card.Root>
<p class="text-xs text-muted-foreground">{m.dm_history_hint()}</p>
