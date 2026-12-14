<!--
	Side panel content for one content area of a template: the settings that the editor writes
	back into the area's data-* attributes. Edits a draft; the page decides when to apply it.
-->
<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import FileText from '@lucide/svelte/icons/file-text';
	import Library from '@lucide/svelte/icons/library';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import TranslatableInput from '#lib/components/data-models/translatable-input.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { NativeSelect } from '#lib/components/ui/native-select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import {
		AREA_TYPES,
		CHOICE_MODES,
		FORMATTING_LEVELS,
		type AreaIssue,
		type AreaOption,
		type ContentArea
	} from '#lib/content/areas.js';
	import {
		areaIcon,
		areaIssueMessage,
		choiceModeHint,
		choiceModeLabel,
		formattingHint,
		formattingLabel
	} from '#lib/content/area-messages.js';
	import type { SnippetLibrary } from '#lib/content/snippet-library.js';
	import type { Translatable } from '#lib/data-models/definition.js';
	import { m } from '#lib/paraglide/messages.js';
	import { inputValue } from '#lib/utils.js';

	type Props = {
		area: ContentArea;
		library: SnippetLibrary;
		defaultLocale: string;
		issues: AreaIssue[];
		update: (patch: Partial<ContentArea>) => void;
		/** Omitted for an area that is not in the template yet. */
		ondelete?: () => void;
	};
	let { area, library, defaultLocale, issues, update, ondelete }: Props = $props();

	const snippetById = $derived(new Map(library.snippets.map((s) => [s.id, s])));
	const numberOrNull = (v: string) =>
		v.trim() === '' || Number.isNaN(Number(v)) ? null : Math.round(Number(v));

	// The standard text of an editable area: inline in the template, or a snippet.
	// An empty snippet id means "snippet, not picked yet" (reported by the checks).
	const editableSource = $derived<'inline' | 'snippet'>(
		area.snippetId !== null ? 'snippet' : 'inline'
	);
	function setEditableSource(source: 'inline' | 'snippet') {
		update({ snippetId: source === 'snippet' ? (area.snippetId ?? '') : null, version: null });
	}

	function setOptions(options: AreaOption[]) {
		update({ options });
	}
	function updateOption(i: number, patch: Partial<AreaOption>) {
		const options = [...area.options];
		options[i] = { ...options[i], ...patch };
		// Single and optional areas start with at most one option chosen.
		if (patch.preselected && area.mode !== 'multiple') {
			options.forEach((o, j) => j !== i && (options[j] = { ...o, preselected: false }));
		}
		setOptions(options);
	}
	function moveOption(i: number, delta: number) {
		const options = [...area.options];
		const j = i + delta;
		if (j < 0 || j >= options.length) return;
		[options[i], options[j]] = [options[j], options[i]];
		setOptions(options);
	}
	function addOption(kind: 'snippet' | 'inline') {
		setOptions([
			...area.options,
			{
				id: '',
				label: {},
				snippetId: kind === 'snippet' ? (library.snippets[0]?.id ?? '') : null,
				version: null,
				preselected: false,
				html: ''
			}
		]);
	}
	const versionsOf = (id: string | null) => {
		const n = id ? (snippetById.get(id)?.versionNo ?? 0) : 0;
		return Array.from({ length: n }, (_, i) => n - i);
	};
</script>

<div class="grid gap-5 px-4 pb-4">
	{#if issues.length}
		<div
			role="alert"
			class="grid gap-1 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
		>
			{#each issues as issue, i (i)}
				<p>{areaIssueMessage(issue)}</p>
			{/each}
		</div>
	{/if}

	<div class="grid gap-2">
		<Label for="area-name">{m.ca_name()}</Label>
		<Input
			id="area-name"
			value={area.name}
			oninput={(e: Event) => update({ name: inputValue(e).trim() })}
			class="font-mono"
			autocomplete="off"
			spellcheck="false"
			aria-describedby="area-name-hint"
		/>
		<p id="area-name-hint" class="text-xs text-muted-foreground">{m.ca_name_hint()}</p>
	</div>

	<TranslatableInput
		id="area-label"
		label={m.ca_label()}
		value={area.label}
		{defaultLocale}
		hint={m.ca_label_hint()}
		onchange={(label: Translatable) => update({ label })}
	/>

	<TranslatableInput
		id="area-help"
		label={m.ca_help()}
		value={area.help}
		{defaultLocale}
		multiline
		onchange={(help: Translatable) => update({ help })}
	/>

	<fieldset class="grid gap-2">
		<legend class="mb-2 text-sm font-medium">{m.ca_type()}</legend>
		<div class="grid gap-2 sm:grid-cols-2">
			{#each AREA_TYPES as t (t)}
				{@const Icon = areaIcon({ type: t, mode: 'single' })}
				<label
					class="flex cursor-pointer items-start gap-2 rounded-md border p-3 text-sm has-checked:border-primary has-checked:bg-accent"
				>
					<input
						type="radio"
						name="area-type"
						value={t}
						checked={area.type === t}
						onchange={() => update({ type: t })}
						class="mt-0.5 accent-primary"
					/>
					<span>
						<span class="flex items-center gap-1.5 font-medium">
							<Icon class="size-3.5" aria-hidden="true" />
							{t === 'editable' ? m.ca_type_editable() : m.ca_type_choice()}
						</span>
						<span class="block text-xs text-muted-foreground">
							{t === 'editable' ? m.ca_type_editable_hint() : m.ca_type_choice_hint()}
						</span>
					</span>
				</label>
			{/each}
		</div>
	</fieldset>

	<div class="flex items-center gap-2">
		<Checkbox
			id="area-required"
			checked={area.required}
			onCheckedChange={(v: boolean) => update({ required: v === true })}
		/>
		<Label for="area-required">
			{area.type === 'choice' ? m.ca_required_choice() : m.ca_required_editable()}
		</Label>
	</div>

	{#if area.type === 'editable'}
		<fieldset class="grid gap-3">
			<legend class="mb-2 text-sm font-medium">{m.ca_standard_text()}</legend>
			<div class="grid gap-2 sm:grid-cols-2">
				{#each [{ value: 'inline', label: m.ca_source_inline(), hint: m.ca_source_inline_hint(), Icon: FileText }, { value: 'snippet', label: m.ca_source_snippet(), hint: m.ca_source_snippet_hint(), Icon: Library }] as const as s (s.value)}
					<label
						class="flex cursor-pointer items-start gap-2 rounded-md border p-3 text-sm has-checked:border-primary has-checked:bg-accent"
					>
						<input
							type="radio"
							name="area-source"
							value={s.value}
							checked={editableSource === s.value}
							onchange={() => setEditableSource(s.value)}
							class="mt-0.5 accent-primary"
						/>
						<span>
							<span class="flex items-center gap-1.5 font-medium">
								<s.Icon class="size-3.5" aria-hidden="true" />{s.label}
							</span>
							<span class="block text-xs text-muted-foreground">{s.hint}</span>
						</span>
					</label>
				{/each}
			</div>
			{#if editableSource === 'inline'}
				<Textarea
					value={area.html}
					rows={6}
					aria-label={m.ca_standard_text()}
					spellcheck="false"
					class="font-mono text-[13px]"
					placeholder="&lt;p&gt;…&lt;/p&gt;"
					oninput={(e: Event) => update({ html: inputValue(e) })}
				/>
				<p class="text-xs text-muted-foreground">
					{m.ca_inline_hint({ example: '{{firstName}}' })}
				</p>
			{:else}
				{@render snippetPicker('area-snippet', area.snippetId, area.version, (snippetId, version) =>
					update({ snippetId: snippetId ?? '', version })
				)}
			{/if}
		</fieldset>

		{@render formattingSelect()}

		<div class="grid gap-4 sm:grid-cols-2">
			<div class="grid gap-2">
				<Label for="area-max-length">{m.ca_max_length()}</Label>
				<Input
					id="area-max-length"
					type="number"
					min={1}
					value={area.maxLength ?? ''}
					placeholder={m.ca_no_limit()}
					oninput={(e: Event) => update({ maxLength: numberOrNull(inputValue(e)) })}
				/>
			</div>
		</div>

		<div class="flex items-start gap-2">
			<Checkbox
				id="area-fields"
				checked={area.fields}
				onCheckedChange={(v: boolean) => update({ fields: v === true })}
				class="mt-0.5"
			/>
			<div class="grid gap-0.5">
				<Label for="area-fields">{m.ca_insert_field()}</Label>
				<p class="text-xs text-muted-foreground">{m.ca_insert_field_hint()}</p>
			</div>
		</div>
	{:else if area.type === 'choice'}
		<fieldset class="grid gap-2">
			<legend class="mb-2 text-sm font-medium">{m.ca_mode()}</legend>
			<div class="grid gap-2 sm:grid-cols-3">
				{#each CHOICE_MODES as mode (mode)}
					{@const Icon = areaIcon({ type: 'choice', mode })}
					<label
						class="flex cursor-pointer items-start gap-2 rounded-md border p-3 text-sm has-checked:border-primary has-checked:bg-accent"
					>
						<input
							type="radio"
							name="area-mode"
							value={mode}
							checked={area.mode === mode}
							onchange={() => update({ mode })}
							class="mt-0.5 accent-primary"
						/>
						<span>
							<span class="flex items-center gap-1.5 font-medium">
								<Icon class="size-3.5" aria-hidden="true" />{choiceModeLabel[mode]()}
							</span>
							<span class="block text-xs text-muted-foreground">{choiceModeHint[mode]()}</span>
						</span>
					</label>
				{/each}
			</div>
		</fieldset>

		{#if area.mode === 'multiple'}
			<div class="grid gap-4 sm:grid-cols-2">
				<div class="grid gap-2">
					<Label for="area-min">{m.ca_min()}</Label>
					<Input
						id="area-min"
						type="number"
						min={0}
						value={area.min ?? ''}
						placeholder={m.ca_no_limit()}
						oninput={(e: Event) => update({ min: numberOrNull(inputValue(e)) })}
					/>
				</div>
				<div class="grid gap-2">
					<Label for="area-max">{m.ca_max()}</Label>
					<Input
						id="area-max"
						type="number"
						min={1}
						value={area.max ?? ''}
						placeholder={m.ca_no_limit()}
						oninput={(e: Event) => update({ max: numberOrNull(inputValue(e)) })}
					/>
				</div>
			</div>
			<div class="flex items-center gap-2">
				<Checkbox
					id="area-reorder"
					checked={area.reorder}
					onCheckedChange={(v: boolean) => update({ reorder: v === true })}
				/>
				<Label for="area-reorder">{m.ca_reorder()}</Label>
			</div>
		{/if}

		<div class="flex items-start gap-2">
			<Checkbox
				id="area-editable"
				checked={area.editable}
				onCheckedChange={(v: boolean) => update({ editable: v === true })}
				class="mt-0.5"
			/>
			<div class="grid gap-0.5">
				<Label for="area-editable">{m.ca_editable_choice()}</Label>
				<p class="text-xs text-muted-foreground">{m.ca_editable_choice_hint()}</p>
			</div>
		</div>
		{#if area.editable}
			{@render formattingSelect()}
		{/if}

		<fieldset class="grid gap-2">
			<legend class="mb-1 text-sm font-medium">{m.ca_options()}</legend>
			<p class="text-xs text-muted-foreground">{m.ca_options_hint()}</p>
			{#each area.options as option, i (i)}
				<div class="grid gap-3 rounded-md border p-3">
					<div class="flex items-center gap-2">
						<span class="flex flex-1 items-center gap-1.5 text-sm font-medium">
							{#if option.snippetId !== null}
								<Library class="size-3.5 text-muted-foreground" aria-hidden="true" />
								{m.ca_option_snippet({ n: i + 1 })}
							{:else}
								<FileText class="size-3.5 text-muted-foreground" aria-hidden="true" />
								{m.ca_option_inline({ n: i + 1 })}
							{/if}
						</span>
						<Button
							variant="ghost"
							size="icon"
							aria-label={m.common_move_up()}
							disabled={i === 0}
							onclick={() => moveOption(i, -1)}
						>
							<ArrowUp />
						</Button>
						<Button
							variant="ghost"
							size="icon"
							aria-label={m.common_move_down()}
							disabled={i === area.options.length - 1}
							onclick={() => moveOption(i, 1)}
						>
							<ArrowDown />
						</Button>
						<Button
							variant="ghost"
							size="icon"
							aria-label={m.common_delete()}
							onclick={() => setOptions(area.options.filter((_, j) => j !== i))}
						>
							<Trash2 />
						</Button>
					</div>
					{#if option.snippetId !== null}
						{@render snippetPicker(
							`area-option-${i}`,
							option.snippetId,
							option.version,
							(snippetId, version) => updateOption(i, { snippetId: snippetId ?? '', version })
						)}
						{#if snippetById.get(option.snippetId)?.description}
							<p class="text-xs text-muted-foreground">
								{snippetById.get(option.snippetId)?.description}
							</p>
						{/if}
					{:else}
						<TranslatableInput
							id="area-option-{i}-label"
							label={m.ca_option_label()}
							value={option.label}
							{defaultLocale}
							required
							onchange={(label: Translatable) => updateOption(i, { label })}
						/>
						<Textarea
							value={option.html}
							rows={4}
							aria-label={m.ca_option_text()}
							spellcheck="false"
							class="font-mono text-[13px]"
							placeholder="&lt;p&gt;…&lt;/p&gt;"
							oninput={(e: Event) => updateOption(i, { html: inputValue(e) })}
						/>
					{/if}
					<div class="flex items-center gap-2">
						<Checkbox
							id="area-option-{i}-pre"
							checked={option.preselected}
							onCheckedChange={(v: boolean) => updateOption(i, { preselected: v === true })}
						/>
						<Label for="area-option-{i}-pre" class="font-normal">
							{area.mode === 'optional' ? m.ca_option_included() : m.ca_option_preselected()}
						</Label>
					</div>
				</div>
			{/each}
			<div class="flex flex-wrap gap-2">
				<Button
					variant="outline"
					size="sm"
					onclick={() => addOption('snippet')}
					disabled={library.snippets.length === 0}
				>
					<Plus />
					{m.ca_option_add_snippet()}
				</Button>
				<Button variant="outline" size="sm" onclick={() => addOption('inline')}>
					<Plus />
					{m.ca_option_add_inline()}
				</Button>
			</div>
			{#if library.snippets.length === 0}
				<p class="text-xs text-muted-foreground">{m.ca_no_snippets()}</p>
			{/if}
		</fieldset>

		<div class="grid gap-2">
			<Label for="area-folder">{m.ca_folder()}</Label>
			<NativeSelect
				id="area-folder"
				value={area.folderId ?? ''}
				onchange={(e: Event) => update({ folderId: inputValue(e) || null })}
			>
				<option value="">{m.ca_folder_none()}</option>
				{#each library.folders as f (f.id)}
					<option value={f.id}>{f.label}</option>
				{/each}
			</NativeSelect>
			<p class="text-xs text-muted-foreground">{m.ca_folder_hint()}</p>
		</div>
	{/if}

	{#if ondelete}
		<div class="flex items-center justify-between gap-4 border-t pt-4">
			<p class="text-sm text-muted-foreground">{m.ca_delete_text()}</p>
			<Button variant="destructive" onclick={ondelete}>
				<Trash2 />
				{m.ca_delete()}
			</Button>
		</div>
	{/if}
</div>

{#snippet formattingSelect()}
	<div class="grid gap-2">
		<Label for="area-formatting">{m.ca_formatting()}</Label>
		<NativeSelect
			id="area-formatting"
			value={area.formatting}
			onchange={(e: Event) => update({ formatting: inputValue(e) })}
		>
			{#each FORMATTING_LEVELS as f (f)}
				<option value={f}>{formattingLabel[f]()}</option>
			{/each}
		</NativeSelect>
		{#if (FORMATTING_LEVELS as readonly string[]).includes(area.formatting)}
			<p class="text-xs text-muted-foreground">
				{formattingHint[area.formatting as (typeof FORMATTING_LEVELS)[number]]()}
			</p>
		{/if}
	</div>
{/snippet}

{#snippet snippetPicker(
	id: string,
	snippetId: string | null,
	version: number | null,
	set: (snippetId: string | null, version: number | null) => void
)}
	<div class="grid gap-3 sm:grid-cols-[1fr_10rem]">
		<div class="grid gap-2">
			<Label for={id} class="text-xs text-muted-foreground">{m.ca_snippet()}</Label>
			<NativeSelect
				{id}
				value={snippetId ?? ''}
				onchange={(e: Event) => set(inputValue(e) || null, null)}
			>
				<option value="" disabled>{m.ca_snippet_pick()}</option>
				{#each library.snippets as s (s.id)}
					<option value={s.id}>{s.label}</option>
				{/each}
				{#if snippetId && !snippetById.has(snippetId)}
					<option value={snippetId}>{m.ca_snippet_unknown({ id: snippetId })}</option>
				{/if}
			</NativeSelect>
		</div>
		<div class="grid gap-2">
			<Label for="{id}-version" class="text-xs text-muted-foreground">{m.ca_version()}</Label>
			<NativeSelect
				id="{id}-version"
				value={version === null ? '' : String(version)}
				disabled={!snippetId}
				onchange={(e: Event) => set(snippetId, numberOrNull(inputValue(e)))}
			>
				<option value="">{m.ca_version_latest()}</option>
				{#each versionsOf(snippetId) as v (v)}
					<option value={String(v)}>{m.ca_version_pinned({ version: v })}</option>
				{/each}
			</NativeSelect>
		</div>
	</div>
{/snippet}
