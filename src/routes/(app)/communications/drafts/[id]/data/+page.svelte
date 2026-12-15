<script lang="ts">
	import { enhance } from '$app/forms';
	import Calendar from '@lucide/svelte/icons/calendar';
	import Download from '@lucide/svelte/icons/download';
	import FileSpreadsheet from '@lucide/svelte/icons/file-spreadsheet';
	import Hash from '@lucide/svelte/icons/hash';
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import Mail from '@lucide/svelte/icons/mail';
	import SquareCheck from '@lucide/svelte/icons/square-check';
	import Type from '@lucide/svelte/icons/type';
	import type { Component } from 'svelte';
	import Upload from '@lucide/svelte/icons/upload';
	import { draftCrumbs } from '#lib/communications/crumbs.js';
	import { FlowSteps } from '#lib/components/communications/index.js';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { translate, type FieldType } from '#lib/data-models/definition.js';
	import { fieldTypeLabel } from '#lib/data-models/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { communicationPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** Same icons as the data model editor's field list. */
	const typeIcons: Record<FieldType, Component> = {
		text: Type,
		number: Hash,
		date: Calendar,
		boolean: SquareCheck,
		email: Mail,
		list: ListFilter
	};
	const sampleHref = (delimiter: 'comma' | 'semicolon') =>
		communicationPaths.sampleCsv(comm.id, delimiter);

	let uploading = $state(false);
	let fileChosen = $state(false);

	const comm = $derived(data.communication);
	const locale = getLocale();
	const formatDate = (iso: string) =>
		new Date(iso).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });

	const errorText = $derived.by(() => {
		switch (form?.error) {
			case 'missing':
				return m.comm_csv_missing();
			case 'too_large':
				return m.comm_csv_too_large({ max: data.limits.mb });
			case 'empty':
				return m.comm_csv_empty();
			case 'no_header':
				return m.comm_csv_no_header();
			case 'no_rows':
				return m.comm_csv_no_rows();
			case 'too_many_rows':
				return m.comm_csv_too_many_rows({ max: data.limits.rows.toLocaleString(locale) });
			case 'too_many_columns':
				return m.comm_csv_too_many_columns({ max: data.limits.columns });
			case 'not_editable':
				return m.comm_not_editable();
			default:
				return '';
		}
	});
</script>

<svelte:head><title>{m.comm_step_data()} · {comm.title} · Telstar1</title></svelte:head>

<div class="grid gap-6">
	<PageHeader
		crumbs={draftCrumbs(comm, m.comm_step_data())}
		title={m.comm_upload_file()}
		description={m.comm_data_description()}
	/>

	<FlowSteps
		current="data"
		draftId={comm.id}
		needsData
		hasFile={data.progress.hasFile}
		mappingDone={data.progress.mappingDone}
		fieldsDone={data.progress.fieldsDone}
	/>

	<div class="grid max-w-3xl gap-4">
		{#if data.dataFile}
			<Card.Root>
				<Card.Header>
					<Card.Title class="flex items-center gap-2">
						<FileSpreadsheet class="size-4 text-muted-foreground" />
						{m.comm_data_current()}: {data.dataFile.fileName}
					</Card.Title>
					<Card.Description>
						{m.comm_data_current_text({
							rows: data.dataFile.rowCount,
							columns: data.dataFile.columns.length,
							date: formatDate(data.dataFile.uploadedAt)
						})}
					</Card.Description>
					<Card.Action>
						<Button href={communicationPaths.mapping(comm.id)}>{m.comm_continue()}</Button>
					</Card.Action>
				</Card.Header>
			</Card.Root>
		{/if}

		<Card.Root>
			<Card.Content>
				<form
					method="POST"
					action="?/upload"
					enctype="multipart/form-data"
					class="grid gap-3"
					use:enhance={() => {
						uploading = true;
						return async ({ update }) => {
							await update({ navigate: false });
							uploading = false;
						};
					}}
				>
					<Label for="data-file">
						{data.dataFile ? m.comm_data_replace() : m.comm_data_file()}
					</Label>
					<div class="flex flex-wrap items-center gap-2">
						<Input
							id="data-file"
							name="file"
							type="file"
							accept=".csv,.txt,text/csv"
							required
							class="max-w-md"
							onchange={(e: Event) =>
								(fileChosen = !!(e.currentTarget as HTMLInputElement).files?.length)}
						/>
						<Button
							type="submit"
							variant={data.dataFile ? 'outline' : 'default'}
							disabled={!fileChosen || uploading}
						>
							<Upload />
							{uploading ? m.comm_data_uploading() : m.comm_data_upload()}
						</Button>
					</div>
					{#if errorText}
						<p class="text-sm text-destructive" role="alert">{errorText}</p>
					{/if}
					<p class="text-xs text-muted-foreground">{m.comm_data_temporary()}</p>
				</form>
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title>{m.comm_data_expected()}</Card.Title>
				<Card.Description>
					{m.comm_data_expected_text({ model: data.model?.name ?? '' })}
				</Card.Description>
				<Card.Action>
					<DropdownMenu.Root>
						<DropdownMenu.Trigger>
							{#snippet child({ props })}
								<Button size="sm" variant="secondary" {...props}>
									<Download />
									{m.comm_data_download_sample()}
								</Button>
							{/snippet}
						</DropdownMenu.Trigger>
						<DropdownMenu.Content align="end" class="w-72">
							<DropdownMenu.Label class="text-xs font-normal text-muted-foreground">
								{m.comm_data_sample_hint()}
							</DropdownMenu.Label>
							<DropdownMenu.Item onSelect={() => (window.location.href = sampleHref('comma'))}>
								{m.dm_sample_csv_comma()}
							</DropdownMenu.Item>
							<DropdownMenu.Item onSelect={() => (window.location.href = sampleHref('semicolon'))}>
								{m.dm_sample_csv_semicolon()}
							</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</Card.Action>
			</Card.Header>
			<Card.Content>
				<ul class="divide-y rounded-md border text-sm">
					{#each data.fields as field (field.id)}
						{@const TypeIcon = typeIcons[field.type]}
						<li class="flex items-center gap-3 px-3 py-2">
							<TypeIcon
								class="size-4 shrink-0 text-muted-foreground"
								aria-label={fieldTypeLabel[field.type]()}
							/>
							<span class="min-w-0 flex-1 truncate">
								{translate(field.label, locale, data.defaultLocale) || field.name}
							</span>
							<code class="font-mono text-xs text-muted-foreground">{field.name}</code>
							<span class="w-20 text-right">
								{#if field.required}
									<Badge variant="secondary">{m.comm_mapping_required()}</Badge>
								{/if}
							</span>
						</li>
					{/each}
				</ul>
			</Card.Content>
		</Card.Root>
	</div>
</div>
