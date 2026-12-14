<script lang="ts">
	import { enhance } from '$app/forms';
	import FileSpreadsheet from '@lucide/svelte/icons/file-spreadsheet';
	import Upload from '@lucide/svelte/icons/upload';
	import { draftCrumbs } from '#lib/communications/crumbs.js';
	import { FlowSteps } from '#lib/components/communications/index.js';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { translate } from '#lib/data-models/definition.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { communicationPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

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
			</Card.Header>
			<Card.Content>
				<ul class="grid gap-1.5 text-sm sm:grid-cols-2">
					{#each data.fields as field (field.id)}
						<li class="flex items-center gap-2">
							<span>{translate(field.label, locale, data.defaultLocale) || field.name}</span>
							<code class="text-xs text-muted-foreground">{field.name}</code>
							{#if field.required}
								<Badge variant="secondary">{m.comm_mapping_required()}</Badge>
							{/if}
						</li>
					{/each}
				</ul>
			</Card.Content>
		</Card.Root>
	</div>
</div>
