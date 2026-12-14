<script lang="ts">
	import FileText from '@lucide/svelte/icons/file-text';
	import * as Table from '#lib/components/ui/table/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { communicationHref } from '#lib/paths.js';
	import type { CommunicationRow } from '#lib/server/communications/lists.js';
	import StatusBadge from './status-badge.svelte';
	import UnseenDot from './unseen-dot.svelte';

	/** A list of communications: title (with a dot when unseen), template, status, recipients. */
	type Props = {
		rows: CommunicationRow[];
		emptyText: string;
		/** Show who created it (approvals). */
		showCreator?: boolean;
		showStatus?: boolean;
	};
	let { rows, emptyText, showCreator = false, showStatus = true }: Props = $props();

	const formatDate = (iso: string) =>
		new Date(iso).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });
</script>

{#if rows.length === 0}
	<div class="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
		{emptyText}
	</div>
{:else}
	<div class="rounded-lg border">
		<Table.Root>
			<Table.Header>
				<Table.Row>
					<Table.Head>{m.comm_col_title()}</Table.Head>
					<Table.Head>{m.comm_col_template()}</Table.Head>
					{#if showCreator}<Table.Head>{m.comm_col_created_by()}</Table.Head>{/if}
					{#if showStatus}<Table.Head>{m.comm_col_status()}</Table.Head>{/if}
					<Table.Head class="text-right">{m.comm_col_recipients()}</Table.Head>
					<Table.Head>{m.comm_col_updated()}</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each rows as row (row.id)}
					<Table.Row>
						<Table.Cell>
							<!-- eslint-disable svelte/no-navigation-without-resolve -- href comes from communicationPaths -->
							<a
								href={communicationHref(row)}
								class="flex items-center gap-2 hover:underline {row.unseen
									? 'font-semibold'
									: 'font-medium'}"
							>
								<FileText class="size-4 shrink-0 text-muted-foreground" />
								{row.title}
								{#if row.unseen}<UnseenDot />{/if}
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						</Table.Cell>
						<Table.Cell class="text-muted-foreground">{row.templateName}</Table.Cell>
						{#if showCreator}
							<Table.Cell class="text-muted-foreground">{row.createdByName}</Table.Cell>
						{/if}
						{#if showStatus}
							<Table.Cell><StatusBadge status={row.status} /></Table.Cell>
						{/if}
						<Table.Cell class="text-right tabular-nums">{row.recipients ?? '–'}</Table.Cell>
						<Table.Cell class="text-muted-foreground">{formatDate(row.updatedAt)}</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</div>
{/if}
