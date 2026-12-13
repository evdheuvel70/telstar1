<script lang="ts">
	import FilePen from '@lucide/svelte/icons/file-pen';
	import { sectionCrumbs } from '#lib/breadcrumbs.js';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { communicationPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const drafts = $derived(data.drafts.map((d) => ({ ...d, href: communicationPaths.draft(d.id) })));

	const crumbs = sectionCrumbs({
		navHref: '/communications/drafts',
		folderHref: () => communicationPaths.drafts()
	});
	const formatDate = (iso: string) =>
		new Date(iso).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });
</script>

<svelte:head><title>{m.nav_drafts()} · Telstar1</title></svelte:head>

<PageHeader {crumbs} title={m.nav_drafts()} description={m.comm_drafts_description()}>
	{#snippet actions()}
		<Button href={communicationPaths.new()}>{m.nav_new_communication()}</Button>
	{/snippet}
</PageHeader>

{#if data.drafts.length === 0}
	<div class="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
		{m.comm_drafts_empty()}
	</div>
{:else}
	<div class="rounded-lg border">
		<Table.Root>
			<Table.Header>
				<Table.Row>
					<Table.Head>{m.comm_col_title()}</Table.Head>
					<Table.Head>{m.comm_col_template()}</Table.Head>
					<Table.Head class="text-right">{m.comm_col_recipients()}</Table.Head>
					<Table.Head>{m.comm_col_updated()}</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each drafts as draft (draft.id)}
					<Table.Row>
						<Table.Cell>
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href comes from communicationPaths -->
							<a href={draft.href} class="flex items-center gap-2 font-medium hover:underline">
								<FilePen class="size-4 text-muted-foreground" />
								{draft.title}
							</a>
						</Table.Cell>
						<Table.Cell class="text-muted-foreground">
							{draft.templateName}
							{#if draft.status === 'rejected'}
								<Badge variant="destructive" class="ml-2">{m.comm_status_rejected()}</Badge>
							{/if}
						</Table.Cell>
						<Table.Cell class="text-right tabular-nums">{draft.recipients ?? '–'}</Table.Cell>
						<Table.Cell class="text-muted-foreground">{formatDate(draft.updatedAt)}</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</div>
{/if}
