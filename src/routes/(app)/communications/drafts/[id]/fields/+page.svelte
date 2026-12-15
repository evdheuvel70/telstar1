<script lang="ts">
	import { enhance } from '$app/forms';
	import { draftCrumbs } from '#lib/communications/crumbs.js';
	import {
		areaValueKey,
		checkContentValues,
		chosenOptions,
		standardText,
		toRenderValues,
		type AreaValue,
		type AreaValueError,
		type ContentValues
	} from '#lib/communications/content-values.js';
	import { initialValues, type FieldError } from '#lib/communications/field-values.js';
	import { FlowSteps, RecordBrowser } from '#lib/components/communications/index.js';
	import AreaFillPanel from '#lib/components/communications/area-fill-panel.svelte';
	import DocumentPreview from '#lib/components/communications/document-preview.svelte';
	import TextAreaList from '#lib/components/communications/text-area-list.svelte';
	import type { AreaDescription, AreaRow } from '#lib/components/communications/fill-types.js';
	import UserInputFields from '#lib/components/data-models/user-input-fields.svelte';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { offeredOptions, parseAreas, type ContentArea } from '#lib/content/areas.js';
	import { renderTemplate } from '#lib/content/render.js';
	import { libraryResolver } from '#lib/content/snippet-library.js';
	import { previewDocument } from '#lib/content/template-meta.js';
	import { translate } from '#lib/data-models/definition.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { communicationPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	/**
	 * Content step: the data model's user input fields and the template's content areas (edited
	 * one at a time in a shared panel) on line tabs, next to a live read-only preview with a
	 * record browser (docs/interactive-content.md, section 5).
	 */
	let { data, form }: PageProps = $props();

	const locale = getLocale();
	// svelte-ignore state_referenced_locally
	let values = $state<Record<string, string>>(
		form?.raw ?? initialValues(data.definition.fields, data.fieldValues)
	);
	// svelte-ignore state_referenced_locally
	let contentValues = $state<ContentValues>(structuredClone(data.contentValues));
	let busy = $state(false);

	const comm = $derived(data.communication);
	const hasFields = $derived(data.definition.fields.some((f) => f.source === 'userinput'));
	/** User input fields in groups: the group titles are the subheadings then. */
	const hasGroups = $derived(
		data.definition.fields.some((f) => f.source === 'userinput' && f.groupId !== null)
	);
	const p = $derived(data.progress);
	const t = (text: Record<string, string> | undefined) =>
		translate(text, locale, data.defaultLocale);

	// ------------------------------------------------------------ content areas

	const areas = $derived(parseAreas(data.preview.body, data.defaultLocale));
	const resolver = $derived(libraryResolver(data.preview.library));
	const offered = $derived(
		new Map(
			areas.map((a) => [areaValueKey(a), a.type === 'choice' ? offeredOptions(a, resolver) : []])
		)
	);
	const standards = $derived(
		new Map(
			areas.map((a) => [areaValueKey(a), a.type === 'editable' ? standardText(a, resolver) : ''])
		)
	);
	let selectedKey = $state<string | null>(null);
	const selectedIndex = $derived(areas.findIndex((a) => areaValueKey(a) === selectedKey));
	const selected = $derived(selectedIndex >= 0 ? areas[selectedIndex] : null);

	/** Errors shown per area: live limits always; required ones once Continue was tried. */
	let showRequired = $state(false);
	const areaErrors = $derived<Record<string, AreaValueError>>(
		checkContentValues(areas, contentValues, resolver, showRequired)
	);

	// --------------------------------------------------------------------- tabs

	type Tab = 'fields' | 'areas';
	/** Tabs only when there is more than one section; hidden tabs stay in the form. */
	const showTabs = $derived(hasFields && areas.length > 0);
	// svelte-ignore state_referenced_locally
	let tab = $state<Tab>(hasFields ? 'fields' : 'areas');

	function select(key: string) {
		selectedKey = key;
		tab = 'areas';
	}
	function step(delta: number) {
		const next = areas[selectedIndex + delta];
		if (next) selectedKey = areaValueKey(next);
	}
	function setValue(key: string, value: AreaValue | undefined) {
		if (value === undefined) delete contentValues[key];
		else contentValues[key] = value;
	}

	const fieldOptions = $derived(
		data.definition.fields.map((f) => ({ expr: f.name, label: t(f.label) || f.name }))
	);

	function typeOf(a: ContentArea): AreaRow['type'] {
		if (a.type === 'editable') return 'editable';
		return a.mode === 'multiple'
			? 'choice-multiple'
			: a.mode === 'optional'
				? 'choice-optional'
				: 'choice-single';
	}
	function hintOf(a: ContentArea): string {
		if (a.type === 'editable') return m.fill_kind_editable();
		if (a.mode === 'single') return m.fill_kind_single();
		if (a.mode === 'optional') return m.fill_kind_optional();
		return a.max !== null ? m.fill_kind_multiple_max({ max: a.max }) : m.fill_kind_multiple();
	}
	function statusOf(a: ContentArea): AreaRow['status'] {
		const key = areaValueKey(a);
		const value = contentValues[key];
		const error = checkContentValues([a], contentValues, resolver, true)[key];
		const live = areaErrors[key];
		if (live === 'max_length') return { text: m.fill_status_too_long(), tone: 'problem' };
		if (live === 'max') return { text: m.fill_status_too_many(), tone: 'problem' };
		if (a.type === 'editable') {
			if (error === 'required') return { text: m.fill_status_required(), tone: 'problem' };
			return value
				? { text: m.fill_status_modified(), tone: 'modified' }
				: { text: m.fill_status_standard(), tone: 'neutral' };
		}
		const count = chosenOptions(a, value, offered.get(key) ?? []).length;
		if (error === 'required') return { text: m.fill_status_required(), tone: 'problem' };
		if (a.mode === 'optional') {
			return {
				text: count ? m.fill_status_included() : m.fill_status_not_included(),
				tone: 'neutral'
			};
		}
		if (a.mode === 'single') {
			return { text: count ? m.fill_status_chosen() : m.fill_status_none(), tone: 'neutral' };
		}
		const of = a.max ?? offered.get(key)?.length ?? 0;
		return {
			text: m.fill_status_chosen_of({ count, of }),
			tone: error === 'min' ? 'problem' : 'neutral'
		};
	}
	const rows = $derived<AreaRow[]>(
		areas.map((a) => ({
			key: areaValueKey(a),
			label: t(a.label) || a.name,
			type: typeOf(a),
			hint: hintOf(a),
			status: statusOf(a)
		}))
	);

	function describe(key: string): AreaDescription | null {
		const a = areas.find((x) => areaValueKey(x) === key);
		if (!a) return null;
		const label = t(a.label) || a.name;
		const hint = `${label} · ${hintOf(a)}`;
		return {
			action:
				a.type === 'editable' ? m.fill_action_edit({ label }) : m.fill_action_choose({ label }),
			hint,
			placeholder:
				a.type === 'editable' ? m.fill_placeholder_edit({ label }) : `${label}: ${hintOf(a)}`,
			problem: !!checkContentValues([a], contentValues, resolver, showRequired)[key]
		};
	}

	// ----------------------------------------------------------------- preview

	// Record browser: the preview shows one recipient at a time, fetched when the user steps to it.
	let recordIndex = $state(0);
	// svelte-ignore state_referenced_locally
	let recipient = $state<Record<string, string> | null>(data.preview.recipient);
	let recordError = $state(false);
	// Not reactive on purpose: a cache of fetched records.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const records = new Map<number, Record<string, string>>();
	// svelte-ignore state_referenced_locally
	if (data.preview.recipient) records.set(0, data.preview.recipient);
	$effect(() => {
		const n = recordIndex;
		const cached = records.get(n);
		if (cached) {
			recipient = cached;
			recordError = false;
			return;
		}
		let stale = false;
		fetch(`${communicationPaths.fields(comm.id)}/record?n=${n}`)
			.then((r) =>
				r.ok
					? (r.json() as Promise<Record<string, string>>)
					: Promise.reject(new Error(String(r.status)))
			)
			.then((record) => {
				records.set(n, record);
				if (!stale) {
					recipient = record;
					recordError = false;
				}
			})
			.catch(() => {
				if (!stale) recordError = true;
			});
		return () => (stale = true);
	});

	const context = $derived({ ...values, ...(recipient ?? {}) });
	const rendered = $derived(
		renderTemplate(data.preview.body, context, {
			defaultLocale: data.defaultLocale,
			snippets: resolver,
			values: toRenderValues(contentValues),
			preview: true,
			strict: false
		})
	);
	const previewHtml = $derived(previewDocument(rendered.ok ? rendered.html : '', data.preview.css));

	// ------------------------------------------------------------------- forms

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
	const fieldsProblem = $derived(Object.keys(errors).length > 0);
	const areasProblem = $derived(rows.some((r) => r.status.tone === 'problem'));
	// Field errors come back from the server: show the Fields tab then.
	$effect(() => {
		if (form?.errors && Object.keys(form.errors).length) tab = 'fields';
	});

	/** Continue checks every area first and opens the first one with a problem. */
	function beforeContinue(): boolean {
		showRequired = true;
		const all = checkContentValues(areas, contentValues, resolver, true);
		const first = areas.find((a) => all[areaValueKey(a)]);
		if (first) {
			select(areaValueKey(first));
			return false;
		}
		return true;
	}
</script>

<svelte:head><title>{m.comm_step_fields()} · {comm.title} · Telstar1</title></svelte:head>

<div class="grid gap-6">
	<PageHeader
		crumbs={draftCrumbs(comm, m.comm_step_fields())}
		title={m.comm_step_fields()}
		description={areas.length
			? m.fill_description_areas()
			: hasFields
				? m.comm_fields_description()
				: undefined}
	/>

	<FlowSteps
		current="fields"
		draftId={comm.id}
		needsData={p.needsData}
		hasFile={p.hasFile}
		mappingDone={p.mappingDone}
		fieldsDone={p.fieldsDone}
	/>

	<div class="grid items-start gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
		<form
			method="POST"
			action="?/continue"
			novalidate
			class="grid gap-6"
			use:enhance={({ submitter, cancel }) => {
				const isContinue = !submitter?.getAttribute('formaction');
				if (isContinue && !beforeContinue()) {
					cancel();
					return;
				}
				busy = true;
				return async ({ update }) => {
					await update({ reset: false, navigate: false });
					busy = false;
				};
			}}
		>
			{#if showTabs}
				<div class="border-b">
					<Tabs.Root value={tab} onValueChange={(v) => (tab = v as Tab)}>
						<Tabs.List variant="line" class="-mb-px">
							<Tabs.Trigger value="fields">
								{m.fill_tab_fields()}
								{#if fieldsProblem}
									<span class="size-2 rounded-full bg-red-500" aria-label={m.fill_tab_problem()}
									></span>
								{/if}
							</Tabs.Trigger>
							<Tabs.Trigger value="areas">
								{m.fill_text_areas()}
								<span class="text-muted-foreground">{areas.length}</span>
								{#if areasProblem}
									<span class="size-2 rounded-full bg-red-500" aria-label={m.fill_tab_problem()}
									></span>
								{/if}
							</Tabs.Trigger>
						</Tabs.List>
					</Tabs.Root>
				</div>
			{/if}

			{#if hasFields}
				<section
					class="grid gap-2"
					class:hidden={showTabs && tab !== 'fields'}
					aria-label={m.fill_tab_fields()}
				>
					{#if !showTabs && !hasGroups}
						<h2 class="text-sm font-medium">{m.fill_letter_details()}</h2>
					{/if}
					<UserInputFields
						definition={data.definition}
						{locale}
						defaultLocale={data.defaultLocale}
						bind:values
						{errors}
						emptyText={m.comm_fields_none()}
						plainGroups
					/>
				</section>
			{:else if !areas.length}
				<p class="text-sm text-muted-foreground">{m.comm_fields_none()}</p>
			{/if}

			{#if areas.length}
				<div class="grid gap-6" class:hidden={showTabs && tab !== 'areas'}>
					<TextAreaList {rows} selected={selectedKey} onselect={select} hideTitle={showTabs} />
					<AreaFillPanel
						area={selected}
						index={selectedIndex}
						count={areas.length}
						value={selected ? contentValues[areaValueKey(selected)] : undefined}
						standard={selected ? (standards.get(areaValueKey(selected)) ?? '') : ''}
						offered={selected ? (offered.get(areaValueKey(selected)) ?? []) : []}
						error={selected ? areaErrors[areaValueKey(selected)] : undefined}
						fields={fieldOptions}
						{locale}
						defaultLocale={data.defaultLocale}
						onchange={(v: AreaValue | undefined) => selected && setValue(areaValueKey(selected), v)}
						onstep={step}
						onstart={() => areas[0] && select(areaValueKey(areas[0]))}
					/>
				</div>
				<input type="hidden" name="contentValues" value={JSON.stringify(contentValues)} />
			{/if}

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
				{#if hasFields || areas.length}
					<Button type="submit" variant="outline" formaction="?/save" disabled={busy}>
						{m.comm_save_draft()}
					</Button>
				{/if}
				<Button type="submit" disabled={busy}>{m.comm_continue()}</Button>
			</div>
		</form>

		<!-- No heading above the preview, so it gets the space (Erik). -->
		<section class="grid gap-3 xl:sticky xl:top-4" aria-label={m.fill_preview()}>
			{#if !rendered.ok}
				<p
					role="alert"
					class="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
				>
					{m.fill_preview_error({ detail: rendered.error })}
				</p>
			{/if}
			<DocumentPreview
				html={previewHtml}
				selected={selectedKey}
				{describe}
				onselect={select}
				class="h-[74vh] w-full rounded-xl border bg-neutral-200"
			/>
			{#if data.preview.recipientCount > 0}
				<div class="flex flex-wrap items-center gap-3">
					<RecordBrowser
						bind:index={recordIndex}
						total={data.preview.recipientCount}
						countLabel={m.fill_documents_count({ count: data.preview.recipientCount })}
					/>
					{#if recordError}
						<span role="alert" class="text-sm text-destructive">{m.fill_record_error()}</span>
					{/if}
				</div>
			{/if}
		</section>
	</div>
</div>
