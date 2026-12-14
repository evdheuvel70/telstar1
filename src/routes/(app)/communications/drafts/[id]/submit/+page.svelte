<script lang="ts">
	import { enhance } from '$app/forms';
	import Send from '@lucide/svelte/icons/send';
	import { draftCrumbs } from '#lib/communications/crumbs.js';
	import {
		FieldValuesSummary,
		FlowSteps,
		RecipientPreview,
		RejectionNotice
	} from '#lib/components/communications/index.js';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { communicationPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);

	const comm = $derived(data.communication);
	const p = $derived(data.progress);
	const approval = $derived(data.settings.approvalEnabled);
</script>

<svelte:head><title>{m.comm_step_submit()} · {comm.title} · Telstar1</title></svelte:head>

<div class="grid gap-6">
	<PageHeader
		crumbs={draftCrumbs(comm, m.comm_step_submit())}
		title={m.comm_step_submit()}
		description={approval ? m.comm_submit_description_approval() : m.comm_submit_description()}
	/>

	<FlowSteps
		current="submit"
		draftId={comm.id}
		needsData={p.needsData}
		hasFile={p.hasFile}
		mappingDone={p.mappingDone}
		fieldsDone={p.fieldsDone}
	/>

	<div class="grid max-w-3xl gap-4">
		{#if data.rejection}
			<RejectionNotice {...data.rejection} />
		{/if}

		<Card.Root>
			<Card.Header>
				<Card.Title>{m.comm_summary()}</Card.Title>
			</Card.Header>
			<Card.Content>
				<dl class="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[minmax(8rem,auto)_1fr]">
					<dt class="text-muted-foreground">{m.comm_title_label()}</dt>
					<dd>{comm.title}</dd>
					<dt class="text-muted-foreground">{m.comm_col_template()}</dt>
					<dd>{data.template.name}</dd>
					<dt class="text-muted-foreground">{m.comm_col_recipients()}</dt>
					<dd>
						{#if !p.needsData}
							{m.comm_no_data_needed()}
						{:else if data.dataFile}
							{m.comm_recipients_count({
								count: data.dataFile.rowCount,
								file: data.dataFile.fileName
							})}
						{:else}
							{m.comm_no_file_yet()}
						{/if}
					</dd>
				</dl>
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title>{m.comm_fields_card()}</Card.Title>
			</Card.Header>
			<Card.Content>
				<FieldValuesSummary
					definition={data.definition}
					values={data.fieldValues}
					defaultLocale={data.defaultLocale}
				/>
			</Card.Content>
			<Card.Footer>
				<Button variant="outline" href={communicationPaths.fields(comm.id)}>
					{m.comm_edit_fields()}
				</Button>
			</Card.Footer>
		</Card.Root>

		{#if data.fields.length && data.preview.length}
			<Card.Root>
				<Card.Header>
					<Card.Title>{m.comm_overview_recipients()}</Card.Title>
					<Card.Description>
						{m.comm_recipient_preview_text({
							shown: data.preview.length,
							count: data.dataFile?.rowCount ?? 0
						})}
					</Card.Description>
				</Card.Header>
				<Card.Content>
					<RecipientPreview
						fields={data.fields}
						rows={data.preview}
						defaultLocale={data.defaultLocale}
					/>
				</Card.Content>
			</Card.Root>
		{/if}

		{#if !data.ready}
			<p class="text-sm text-destructive" role="alert">{m.comm_submit_incomplete()}</p>
		{/if}

		<form
			method="POST"
			action="?/submit"
			class="grid gap-4"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update({ reset: false });
					busy = false;
				};
			}}
		>
			<div class="grid gap-2">
				<Label for="submit-notes">
					{approval ? m.comm_submit_note_approval() : m.comm_submit_note()}
				</Label>
				<Textarea id="submit-notes" name="notes" rows={3} maxlength={4000} />
			</div>

			{#if form?.error === 'incomplete'}
				<p class="text-sm text-destructive" role="alert">{m.comm_submit_incomplete()}</p>
			{:else if form?.error === 'not_editable' || form?.error === 'wrong_status'}
				<p class="text-sm text-destructive" role="alert">{m.comm_not_editable()}</p>
			{:else if form?.error === 'not_allowed'}
				<p class="text-sm text-destructive" role="alert">{m.comm_err_not_allowed()}</p>
			{/if}

			<div class="flex justify-end gap-3">
				<Button variant="ghost" href={communicationPaths.fields(comm.id)}>
					{m.common_back()}
				</Button>
				<Button type="submit" disabled={busy || !data.ready}>
					<Send />
					{approval ? m.comm_submit_for_approval() : m.comm_submit_now()}
				</Button>
			</div>
		</form>
	</div>
</div>
