<script lang="ts">
	import { enhance } from '$app/forms';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { draftCrumbs } from '#lib/communications/crumbs.js';
	import {
		applyMapping,
		emptyRequiredCounts,
		unmappedRequired,
		type ColumnMapping
	} from '#lib/communications/mapping.js';
	import { FlowSteps } from '#lib/components/communications/index.js';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { NativeSelect } from '#lib/components/ui/native-select/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { translate } from '#lib/data-models/definition.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { communicationPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	/**
	 * Simple first version of the mapping step: one row per database field of the data model with a
	 * column picker. Erik will provide a proof of concept for the final design.
	 */
	let { data, form }: PageProps = $props();

	const locale = getLocale();
	const label = (f: (typeof data.fields)[number]) =>
		translate(f.label, locale, data.defaultLocale) || f.name;

	// Field name -> column header ('' = not mapped).
	// svelte-ignore state_referenced_locally
	let mapping = $state<Record<string, string>>(
		Object.fromEntries(
			data.fields.map((f) => [f.name, (form?.mapping ?? data.dataFile.mapping)[f.name] ?? ''])
		)
	);
	let saving = $state(false);
	/** Recipient shown in the preview sidebar (index into the preview rows). */
	let previewIndex = $state(0);

	const comm = $derived(data.communication);
	const current = $derived<ColumnMapping>(
		Object.fromEntries(Object.entries(mapping).filter(([, c]) => c))
	);
	const missing = $derived(unmappedRequired(data.fields, current));
	const empties = $derived(emptyRequiredCounts(data.fields, current, data.dataFile.emptyCounts));
	const unused = $derived(data.dataFile.columns.filter((c) => !Object.values(current).includes(c)));
	const mappedFields = $derived(data.fields.filter((f) => current[f.name]));
	const preview = $derived(data.preview.map((row) => applyMapping(row, current)));
	const firstRow = $derived(data.preview[0] ?? {});
	const previewRow = $derived(preview[Math.min(previewIndex, preview.length - 1)] ?? {});
</script>

<svelte:head><title>{m.comm_step_mapping()} · {comm.title} · Telstar1</title></svelte:head>

<div class="grid gap-6">
	<PageHeader
		crumbs={draftCrumbs(comm, m.comm_step_mapping())}
		title={m.comm_step_mapping()}
		description={m.comm_mapping_description({ file: data.dataFile.fileName })}
	/>

	<FlowSteps
		current="mapping"
		draftId={comm.id}
		needsData
		hasFile={data.progress.hasFile}
		mappingDone={data.progress.mappingDone}
		fieldsDone={data.progress.fieldsDone}
	/>

	<form
		method="POST"
		action="?/save"
		class="grid max-w-6xl items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]"
		use:enhance={() => {
			saving = true;
			return async ({ update }) => {
				await update({ reset: false, navigate: false });
				saving = false;
			};
		}}
	>
		<div class="grid min-w-0 gap-4">
			{#if !data.dataFile.mappingConfirmed}
				<p class="text-sm text-muted-foreground">{m.comm_mapping_suggested()}</p>
			{/if}

			<div class="rounded-lg border">
				<Table.Root>
					<Table.Header>
						<Table.Row>
							<Table.Head class="w-1/3">{m.comm_mapping_col_field()}</Table.Head>
							<Table.Head class="w-1/3">{m.comm_mapping_col_column()}</Table.Head>
							<Table.Head>{m.comm_mapping_col_sample()}</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each data.fields as field (field.id)}
							{@const isMissing = field.required && !mapping[field.name]}
							<Table.Row>
								<Table.Cell>
									<div class="flex flex-wrap items-center gap-2">
										<label for="map-{field.name}" class="font-medium">{label(field)}</label>
										{#if field.required}
											<Badge variant="secondary">{m.comm_mapping_required()}</Badge>
										{/if}
									</div>
									<code class="text-xs text-muted-foreground">{field.name}</code>
								</Table.Cell>
								<Table.Cell>
									<NativeSelect
										id="map-{field.name}"
										name="map.{field.name}"
										bind:value={mapping[field.name]}
										aria-invalid={isMissing && form?.error === 'missing' ? true : undefined}
									>
										<option value="">{m.comm_mapping_none()}</option>
										{#each data.dataFile.columns as column (column)}
											<option value={column}>{column}</option>
										{/each}
									</NativeSelect>
								</Table.Cell>
								<Table.Cell class="max-w-64 truncate text-muted-foreground">
									{mapping[field.name] ? (firstRow[mapping[field.name]] ?? '') : ''}
								</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			</div>

			{#if missing.length || empties.length || unused.length}
				<div class="grid gap-1.5 text-sm">
					{#if missing.length}
						<p class="flex items-start gap-2 text-destructive" role="alert">
							<TriangleAlert class="mt-0.5 size-4 shrink-0" />
							{m.comm_mapping_missing({ fields: missing.map(label).join(', ') })}
						</p>
					{/if}
					{#each empties as e (e.field.id)}
						<p class="flex items-start gap-2 text-amber-700 dark:text-amber-500">
							<TriangleAlert class="mt-0.5 size-4 shrink-0" />
							{m.comm_mapping_empty_warning({
								count: e.count,
								rows: data.dataFile.rowCount,
								field: label(e.field)
							})}
						</p>
					{/each}
					{#if unused.length}
						<p class="text-muted-foreground">
							{m.comm_mapping_unused({ columns: unused.join(', ') })}
						</p>
					{/if}
				</div>
			{/if}

			{#if form?.error === 'not_editable'}
				<p class="text-sm text-destructive">{m.comm_not_editable()}</p>
			{/if}

			<div class="flex justify-end gap-3">
				<Button variant="ghost" href={communicationPaths.data(comm.id)}>{m.common_back()}</Button>
				<Button type="submit" disabled={saving || missing.length > 0}>
					{m.comm_mapping_save()}
				</Button>
			</div>
		</div>

		<!-- Preview sidebar: one recipient at a time, with the current mapping. -->
		<aside
			class="grid gap-3 rounded-lg border p-4 lg:sticky lg:top-4"
			aria-labelledby="preview-title"
		>
			<div>
				<h2 id="preview-title" class="font-semibold">{m.comm_mapping_preview()}</h2>
				<p class="text-sm text-muted-foreground">{m.comm_mapping_preview_text()}</p>
			</div>
			{#if mappedFields.length && preview.length}
				<div class="flex items-center justify-between gap-2">
					<Button
						type="button"
						size="icon"
						variant="ghost"
						class="size-8"
						aria-label={m.comm_mapping_preview_prev()}
						disabled={previewIndex === 0}
						onclick={() => (previewIndex -= 1)}
					>
						<ChevronLeft />
					</Button>
					<span class="text-sm text-muted-foreground" aria-live="polite">
						{m.comm_mapping_preview_position({ n: previewIndex + 1, total: preview.length })}
					</span>
					<Button
						type="button"
						size="icon"
						variant="ghost"
						class="size-8"
						aria-label={m.comm_mapping_preview_next()}
						disabled={previewIndex >= preview.length - 1}
						onclick={() => (previewIndex += 1)}
					>
						<ChevronRight />
					</Button>
				</div>
				<dl class="grid gap-2.5 text-sm">
					{#each mappedFields as field (field.id)}
						<div class="min-w-0">
							<dt class="text-xs text-muted-foreground">{label(field)}</dt>
							<dd class="truncate" title={previewRow[field.name]}>
								{previewRow[field.name] || '–'}
							</dd>
						</div>
					{/each}
				</dl>
			{:else}
				<p class="text-sm text-muted-foreground">{m.comm_mapping_preview_empty()}</p>
			{/if}
		</aside>
	</form>
</div>
