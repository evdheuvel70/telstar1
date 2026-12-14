<script lang="ts">
	import { enhance } from '$app/forms';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import FileSpreadsheet from '@lucide/svelte/icons/file-spreadsheet';
	import LayoutTemplate from '@lucide/svelte/icons/layout-template';
	import Pencil from '@lucide/svelte/icons/pencil';
	import TextCursorInput from '@lucide/svelte/icons/text-cursor-input';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { draftCrumbs } from '#lib/communications/crumbs.js';
	import Send from '@lucide/svelte/icons/send';
	import { invalidate } from '$app/navigation';
	import { onMount } from 'svelte';
	import { FlowSteps, RejectionNotice, StatusBadge } from '#lib/components/communications/index.js';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { communicationPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// Opening it marks it seen (on the server); refresh the sidebar dots.
	onMount(() => invalidate('app:unseen'));

	let renameOpen = $state(false);
	let deleteOpen = $state(false);

	const comm = $derived(data.communication);
	const p = $derived(data.progress);
	const needsData = $derived(p.needsData);
	const mappingDone = $derived(p.mappingDone);
	const current = $derived(
		needsData && !p.hasFile
			? 'data'
			: needsData && !mappingDone
				? 'mapping'
				: !p.fieldsDone
					? 'fields'
					: 'submit'
	);
</script>

<svelte:head><title>{comm.title} · Telstar1</title></svelte:head>

<div class="grid gap-6">
	<PageHeader crumbs={draftCrumbs(comm)} title={comm.title}>
		{#snippet badges()}
			{#if comm.status === 'rejected'}<StatusBadge status={comm.status} />{/if}
		{/snippet}
		{#snippet actions()}
			{#if comm.editable}
				<Button
					variant="outline"
					size="icon"
					onclick={() => (renameOpen = true)}
					aria-label={m.comm_rename()}
					title={m.comm_rename()}
				>
					<Pencil />
				</Button>
			{/if}
			{#if comm.status === 'draft'}
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button
								variant="outline"
								size="icon"
								aria-label={m.common_more_actions()}
								title={m.common_more_actions()}
								{...props}
							>
								<EllipsisVertical />
							</Button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="end" class="min-w-48">
						<DropdownMenu.Item variant="destructive" onSelect={() => (deleteOpen = true)}>
							<Trash2 />
							{m.comm_delete_draft()}
						</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			{/if}
		{/snippet}
	</PageHeader>

	<FlowSteps
		{current}
		draftId={comm.id}
		{needsData}
		hasFile={p.hasFile}
		{mappingDone}
		fieldsDone={p.fieldsDone}
	/>

	{#if form?.error === 'not_editable'}
		<p class="text-sm text-destructive">{m.comm_not_editable()}</p>
	{/if}

	<div class="grid max-w-3xl gap-4">
		{#if data.rejection}
			<RejectionNotice {...data.rejection} />
		{/if}

		<Card.Root>
			<Card.Header>
				<Card.Title class="flex items-center gap-2">
					<LayoutTemplate class="size-4 text-muted-foreground" />
					{m.comm_col_template()}
				</Card.Title>
				<Card.Description>{data.template.name}</Card.Description>
			</Card.Header>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title class="flex items-center gap-2">
					<FileSpreadsheet class="size-4 text-muted-foreground" />
					{m.comm_overview_recipients()}
				</Card.Title>
				<Card.Description>
					{#if !needsData}
						{m.comm_no_data_needed()}
					{:else if !data.dataFile}
						{m.comm_no_file_yet()}
					{:else}
						{m.comm_recipients_count({
							count: data.dataFile.rowCount,
							file: data.dataFile.fileName
						})}.
						{mappingDone ? m.comm_mapping_done() : m.comm_mapping_open()}
					{/if}
				</Card.Description>
			</Card.Header>
			{#if needsData && comm.editable}
				<Card.Content class="flex flex-wrap gap-2">
					{#if data.dataFile}
						<Button
							variant={mappingDone ? 'outline' : 'default'}
							href={communicationPaths.mapping(comm.id)}
						>
							{mappingDone ? m.comm_edit_mapping() : m.comm_step_mapping()}
						</Button>
						<Button variant="outline" href={communicationPaths.data(comm.id)}>
							{m.comm_change_file()}
						</Button>
					{:else}
						<Button href={communicationPaths.data(comm.id)}>{m.comm_upload_file()}</Button>
					{/if}
				</Card.Content>
			{/if}
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title class="flex items-center gap-2">
					<TextCursorInput class="size-4 text-muted-foreground" />
					{m.comm_fields_card()}
				</Card.Title>
				<Card.Description>
					{p.fieldsDone ? m.comm_fields_status_done() : m.comm_fields_status_open()}
				</Card.Description>
			</Card.Header>
			{#if comm.editable}
				<Card.Content>
					<Button
						variant={p.fieldsDone ? 'outline' : 'default'}
						href={communicationPaths.fields(comm.id)}
					>
						{p.fieldsDone ? m.comm_edit_fields() : m.comm_fill_fields()}
					</Button>
				</Card.Content>
			{/if}
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title class="flex items-center gap-2">
					<Send class="size-4 text-muted-foreground" />
					{m.comm_step_submit()}
				</Card.Title>
				<Card.Description>
					{data.ready ? m.comm_submit_status_ready() : m.comm_submit_status_open()}
				</Card.Description>
			</Card.Header>
			{#if data.ready}
				<Card.Content>
					<Button href={communicationPaths.submit(comm.id)}>{m.comm_review_and_submit()}</Button>
				</Card.Content>
			{/if}
		</Card.Root>
	</div>
</div>

<Dialog.Root bind:open={renameOpen}>
	<Dialog.Content>
		<form
			method="POST"
			action="?/rename"
			class="grid gap-4"
			use:enhance={() =>
				async ({ update }) => {
					await update({ navigate: false });
					renameOpen = false;
				}}
		>
			<Dialog.Header>
				<Dialog.Title>{m.comm_rename()}</Dialog.Title>
			</Dialog.Header>
			<div class="grid gap-2">
				<Label for="comm-title">{m.comm_title_label()}</Label>
				<Input id="comm-title" name="title" value={comm.title} required maxlength={200} />
			</div>
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (renameOpen = false)}>{m.common_cancel()}</Button>
				<Button type="submit">{m.common_save()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={deleteOpen}>
	<Dialog.Content>
		<form method="POST" action="?/delete" class="grid gap-4" use:enhance>
			<Dialog.Header>
				<Dialog.Title>{m.comm_delete_draft()}</Dialog.Title>
				<Dialog.Description>{m.comm_delete_text({ title: comm.title })}</Dialog.Description>
			</Dialog.Header>
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (deleteOpen = false)}>{m.common_cancel()}</Button>
				<Button type="submit" variant="destructive">{m.common_delete()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
