<script lang="ts">
	import { enhance } from '$app/forms';
	import { draftCrumbs } from '#lib/communications/crumbs.js';
	import { initialValues, type FieldError } from '#lib/communications/field-values.js';
	import { FlowSteps } from '#lib/components/communications/index.js';
	import UserInputFields from '#lib/components/data-models/user-input-fields.svelte';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { communicationPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	/** The form defined by the user input fields of the template's data model. */
	let { data, form }: PageProps = $props();

	const locale = getLocale();
	// svelte-ignore state_referenced_locally
	let values = $state<Record<string, string>>(
		form?.raw ?? initialValues(data.definition.fields, data.fieldValues)
	);
	let busy = $state(false);

	const comm = $derived(data.communication);
	const hasFields = $derived(data.definition.fields.some((f) => f.source === 'userinput'));
	const p = $derived(data.progress);

	const errorMessages: Record<FieldError, () => string> = {
		required: m.comm_err_required,
		number: m.comm_err_number,
		min: m.comm_err_min,
		max: m.comm_err_max,
		minLength: m.comm_err_min_length,
		maxLength: m.comm_err_max_length,
		pattern: m.comm_err_pattern,
		email: m.comm_err_email,
		date: m.comm_err_date,
		option: m.comm_err_option
	};
	const errors = $derived(
		Object.fromEntries(Object.entries(form?.errors ?? {}).map(([k, e]) => [k, errorMessages[e]()]))
	);
</script>

<svelte:head><title>{m.comm_step_fields()} · {comm.title} · Telstar1</title></svelte:head>

<div class="grid gap-6">
	<PageHeader
		crumbs={draftCrumbs(comm, m.comm_step_fields())}
		title={m.comm_step_fields()}
		description={hasFields ? m.comm_fields_description() : undefined}
	/>

	<FlowSteps
		current="fields"
		draftId={comm.id}
		needsData={p.needsData}
		hasFile={p.hasFile}
		mappingDone={p.mappingDone}
		fieldsDone={p.fieldsDone}
	/>

	<form
		method="POST"
		action="?/continue"
		novalidate
		class="grid max-w-2xl gap-6"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update({ reset: false, navigate: false });
				busy = false;
			};
		}}
	>
		<UserInputFields
			definition={data.definition}
			{locale}
			defaultLocale={data.defaultLocale}
			bind:values
			{errors}
			emptyText={m.comm_fields_none()}
		/>

		{#if form?.error === 'invalid'}
			<p class="text-sm text-destructive" role="alert">{m.comm_fields_invalid()}</p>
		{:else if form?.error === 'not_editable'}
			<p class="text-sm text-destructive" role="alert">{m.comm_not_editable()}</p>
		{:else if form && 'saved' in form}
			<p class="text-sm text-muted-foreground" role="status">{m.comm_saved()}</p>
		{/if}

		<div class="flex justify-end gap-3">
			{#if p.needsData}
				<Button variant="ghost" href={communicationPaths.mapping(comm.id)}>
					{m.common_back()}
				</Button>
			{/if}
			{#if hasFields}
				<Button type="submit" variant="outline" formaction="?/save" disabled={busy}>
					{m.comm_save_draft()}
				</Button>
			{/if}
			<Button type="submit" disabled={busy}>{m.comm_continue()}</Button>
		</div>
	</form>
</div>
