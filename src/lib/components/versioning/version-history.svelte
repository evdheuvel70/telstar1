<script lang="ts">
	import { enhance } from '$app/forms';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import GitCompare from '@lucide/svelte/icons/git-compare';
	import MessageSquarePlus from '@lucide/svelte/icons/message-square-plus';
	import MessageSquareText from '@lucide/svelte/icons/message-square-text';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import { PageHeader, type Crumb } from '#lib/components/page-header/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { formatDateTime } from '#lib/data-models/messages.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { formatChangeSummary } from '#lib/versioning/format.js';
	import type { VersionedResource } from '#lib/versioning/types.js';
	import { openVersionComment } from './comment-dialog-state.svelte.js';

	/**
	 * Version history page body, shared by every versioned resource: per version its number,
	 * when and by whom it was saved, the generated change summary and the optional comment, with
	 * compare, restore and add/edit comment. The resource-specific part is one count column
	 * (fields, lines) and the links.
	 */
	export type HistoryVersion = {
		versionNo: number;
		createdAt: string;
		createdBy: string | null;
		/** Stored change summary; null for versions saved before summaries existed. */
		changeSummary: unknown;
		comment: string;
		/** Value of the resource-specific count column. */
		count: number;
	};

	type Props = {
		resourceType: VersionedResource;
		resourceId: string;
		crumbs: Crumb[];
		versions: HistoryVersion[];
		countLabel: string;
		compareHref: (from: number, to: number) => string;
		errorText?: string;
	};
	let { resourceType, resourceId, crumbs, versions, countLabel, compareHref, errorText }: Props =
		$props();

	const latestNo = $derived(versions[0]?.versionNo ?? 0);
	// Default selection: the latest version and the one before it.
	const initialLatest = () => versions[0]?.versionNo ?? 1;
	let from = $state(Math.max(1, initialLatest() - 1));
	let to = $state(initialLatest());

	const editComment = (v: HistoryVersion) =>
		openVersionComment({ resourceType, resourceId, versionNo: v.versionNo }, v.comment);
</script>

<PageHeader {crumbs} title={m.dm_history()}>
	{#snippet actions()}
		{#if versions.length > 1}
			<Button href={compareHref(from, to)} disabled={from === to}>
				<GitCompare />
				{m.dm_compare_selected({ from, to })}
			</Button>
		{/if}
	{/snippet}
</PageHeader>

{#if errorText}
	<p role="alert" class="text-sm text-destructive">{errorText}</p>
{/if}

<Card.Root class="py-0">
	<Table.Root>
		<Table.Header>
			<Table.Row>
				<Table.Head class="pl-4">{m.dm_col_version()}</Table.Head>
				{#if versions.length > 1}
					<Table.Head class="text-center">{m.dm_compare_from()}</Table.Head>
					<Table.Head class="text-center">{m.dm_compare_to()}</Table.Head>
				{/if}
				<Table.Head>{m.vs_col_changes()}</Table.Head>
				<Table.Head class="text-right">{countLabel}</Table.Head>
				<Table.Head class="pr-4"><span class="sr-only">{m.common_actions()}</span></Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each versions as v (v.versionNo)}
				{@const summaryText = formatChangeSummary(v.changeSummary)}
				<Table.Row>
					<Table.Cell class="pl-4 align-top">
						<Badge variant={v.versionNo === latestNo ? 'default' : 'secondary'}>
							v{v.versionNo}
						</Badge>
						{#if v.versionNo === latestNo}
							<span class="ml-1 text-xs text-muted-foreground">{m.dm_latest()}</span>
						{/if}
					</Table.Cell>
					{#if versions.length > 1}
						<Table.Cell class="text-center align-top">
							<input
								type="radio"
								name="from"
								value={v.versionNo}
								bind:group={from}
								aria-label="{m.dm_compare_from()} v{v.versionNo}"
								class="accent-primary"
							/>
						</Table.Cell>
						<Table.Cell class="text-center align-top">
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
					<!-- When and who, then what changed (generated), then why (the user's comment). -->
					<Table.Cell class="max-w-xl align-top text-sm whitespace-normal">
						<div class="text-xs text-muted-foreground">
							{formatDateTime(v.createdAt, getLocale())} · {v.createdBy ?? '-'}
						</div>
						{#if summaryText}
							<p class="mt-0.5">{summaryText}</p>
						{/if}
						{#if v.comment}
							<p class="mt-0.5 whitespace-pre-line text-muted-foreground italic">{v.comment}</p>
						{/if}
					</Table.Cell>
					<Table.Cell class="text-right align-top tabular-nums">{v.count}</Table.Cell>
					<Table.Cell class="pr-4 align-top">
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
							<DropdownMenu.Root>
								<DropdownMenu.Trigger>
									{#snippet child({ props })}
										<Button
											variant="ghost"
											size="icon"
											class="size-8"
											aria-label={m.vs_version_actions({ version: v.versionNo })}
											title={m.common_more_actions()}
											{...props}
										>
											<EllipsisVertical />
										</Button>
									{/snippet}
								</DropdownMenu.Trigger>
								<DropdownMenu.Content align="end" class="min-w-44">
									<DropdownMenu.Item onSelect={() => editComment(v)}>
										{#if v.comment}
											<MessageSquareText />
											{m.vs_edit_comment()}
										{:else}
											<MessageSquarePlus />
											{m.vs_add_comment()}
										{/if}
									</DropdownMenu.Item>
								</DropdownMenu.Content>
							</DropdownMenu.Root>
						</div>
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</Card.Root>
<p class="text-xs text-muted-foreground">{m.dm_history_hint()}</p>
