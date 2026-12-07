<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { NativeSelect } from '#lib/components/ui/native-select/index.js';
	import {
		FIELD_SOURCES,
		FIELD_TYPES,
		INPUT_TYPES,
		inputTypesFor,
		translate,
		type FieldDefinition,
		type FieldValidation,
		type GroupDefinition,
		type InputOptions,
		type ListOption,
		type Translatable,
		type ValidationIssue
	} from '#lib/data-models/definition.js';
	import {
		fieldSourceLabel,
		fieldTypeLabel,
		inputTypeLabel,
		issueMessage
	} from '#lib/data-models/messages.js';
	import { m } from '#lib/paraglide/messages.js';
	import { inputValue } from '#lib/utils.js';
	import { getLocale, locales } from '#lib/paraglide/runtime.js';
	import TranslatableInput from './translatable-input.svelte';

	type Props = {
		field: FieldDefinition;
		groups: GroupDefinition[];
		defaultLocale: string;
		issues: ValidationIssue[];
		/** Name in the last saved version, if the field existed there. */
		savedName: string | undefined;
		/** Field names (lower case) used by templates. */
		usedNames: Set<string>;
		update: (patch: Partial<FieldDefinition>) => void;
		/** Omitted for a field that is not in the model yet. */
		ondelete?: () => void;
	};
	let { field, groups, defaultLocale, issues, savedName, usedNames, update, ondelete }: Props =
		$props();

	const uiLocale = $derived(getLocale());
	const renamedWhileUsed = $derived(
		savedName !== undefined &&
			savedName.toLowerCase() !== field.name.toLowerCase() &&
			usedNames.has(savedName.toLowerCase())
	);
	const rules = $derived(field.input ? (INPUT_TYPES[field.input.type]?.rules ?? []) : []);

	function updateInput(patch: Partial<InputOptions>) {
		if (field.input) update({ input: { ...field.input, ...patch } });
	}
	function updateValidation(patch: Partial<FieldValidation>) {
		if (!field.input) return;
		const validation = { ...field.input.validation, ...patch };
		for (const k of Object.keys(validation) as (keyof FieldValidation)[]) {
			if (validation[k] === undefined || validation[k] === '') delete validation[k];
		}
		updateInput({ validation });
	}
	const numberOrUndefined = (v: string) =>
		v.trim() === '' || Number.isNaN(Number(v)) ? undefined : Number(v);

	function setOptions(options: ListOption[]) {
		update({ options });
	}
	function moveOption(i: number, delta: number) {
		const options = [...(field.options ?? [])];
		const j = i + delta;
		if (j < 0 || j >= options.length) return;
		[options[i], options[j]] = [options[j], options[i]];
		setOptions(options);
	}
</script>

<div class="grid gap-5 px-4 pb-4">
	{#if issues.length}
		<div
			role="alert"
			class="grid gap-1 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
		>
			{#each issues as issue, i (i)}
				<p>{issueMessage(issue)}</p>
			{/each}
		</div>
	{/if}

	<div class="grid gap-2">
		<Label for="field-name">{m.dm_field_name()}</Label>
		<Input
			id="field-name"
			value={field.name}
			oninput={(e: Event) => update({ name: inputValue(e).trim() })}
			class="font-mono"
			autocomplete="off"
			spellcheck="false"
			aria-describedby="field-name-hint"
		/>
		<p id="field-name-hint" class="text-xs text-muted-foreground">
			{m.dm_field_name_hint({ example: `{{${field.name || 'firstName'}}}` })}
		</p>
		{#if renamedWhileUsed}
			<p class="flex items-start gap-2 text-xs text-amber-700 dark:text-amber-400">
				<TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
				{m.dm_rename_used_warning({ name: savedName ?? '' })}
			</p>
		{/if}
	</div>

	<TranslatableInput
		id="field-label"
		label={m.dm_field_label()}
		value={field.label}
		{defaultLocale}
		required
		hint={m.dm_field_label_hint()}
		onchange={(label: Translatable) => update({ label })}
	/>

	<div class="grid gap-4 sm:grid-cols-2">
		<div class="grid gap-2">
			<Label for="field-type">{m.dm_field_type()}</Label>
			<NativeSelect
				id="field-type"
				value={field.type}
				onchange={(e: Event) => update({ type: inputValue(e) as FieldDefinition['type'] })}
			>
				{#each FIELD_TYPES as t (t)}
					<option value={t}>{fieldTypeLabel[t]()}</option>
				{/each}
			</NativeSelect>
		</div>
		<div class="grid gap-2">
			<Label for="field-group">{m.dm_field_group()}</Label>
			<NativeSelect
				id="field-group"
				value={field.groupId ?? ''}
				onchange={(e: Event) => update({ groupId: inputValue(e) || null })}
			>
				<option value="">{m.dm_no_group()}</option>
				{#each groups as g (g.id)}
					<option value={g.id}>
						{translate(g.title, uiLocale, defaultLocale) || m.dm_untitled_group()}
					</option>
				{/each}
			</NativeSelect>
		</div>
	</div>

	<fieldset class="grid gap-2">
		<legend class="mb-2 text-sm font-medium">{m.dm_field_source()}</legend>
		<div class="grid gap-2 sm:grid-cols-2">
			{#each FIELD_SOURCES as s (s)}
				<label
					class="flex cursor-pointer items-start gap-2 rounded-md border p-3 text-sm has-checked:border-primary has-checked:bg-accent"
				>
					<input
						type="radio"
						name="field-source"
						value={s}
						checked={field.source === s}
						onchange={() => update({ source: s })}
						class="mt-0.5 accent-primary"
					/>
					<span>
						<span class="font-medium">{fieldSourceLabel[s]()}</span>
						<span class="block text-xs text-muted-foreground">
							{s === 'data' ? m.dm_source_data_hint() : m.dm_source_userinput_hint()}
						</span>
					</span>
				</label>
			{/each}
		</div>
	</fieldset>

	<div class="flex items-center gap-2">
		<Checkbox
			id="field-required"
			checked={field.required}
			onCheckedChange={(v: boolean) => update({ required: v === true })}
		/>
		<Label for="field-required">{m.dm_field_required()}</Label>
	</div>

	{#if field.type === 'list'}
		<fieldset class="grid gap-2">
			<legend class="mb-1 text-sm font-medium">{m.dm_options()}</legend>
			<p class="text-xs text-muted-foreground">{m.dm_options_hint()}</p>
			{#each field.options ?? [] as option, i (i)}
				<div class="grid gap-2 rounded-md border p-2">
					<div class="flex items-center gap-2">
						<Input
							value={option.value}
							aria-label={m.dm_option_value()}
							placeholder={m.dm_option_value()}
							class="font-mono"
							oninput={(e: Event) => {
								const options = [...(field.options ?? [])];
								options[i] = { ...option, value: inputValue(e) };
								setOptions(options);
							}}
						/>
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
							disabled={i === (field.options?.length ?? 0) - 1}
							onclick={() => moveOption(i, 1)}
						>
							<ArrowDown />
						</Button>
						<Button
							variant="ghost"
							size="icon"
							aria-label={m.common_delete()}
							onclick={() => setOptions((field.options ?? []).filter((_, j) => j !== i))}
						>
							<Trash2 />
						</Button>
					</div>
					<div class="grid gap-2 sm:grid-cols-2">
						{#each locales as locale (locale)}
							<Input
								value={option.label[locale] ?? ''}
								aria-label="{m.dm_option_label()} ({locale})"
								placeholder="{m.dm_option_label()} ({locale})"
								oninput={(e: Event) => {
									const options = [...(field.options ?? [])];
									options[i] = {
										...option,
										label: { ...option.label, [locale]: inputValue(e) }
									};
									setOptions(options);
								}}
							/>
						{/each}
					</div>
				</div>
			{/each}
			<Button
				variant="outline"
				size="sm"
				class="w-fit"
				onclick={() => setOptions([...(field.options ?? []), { value: '', label: {} }])}
			>
				<Plus />
				{m.dm_option_add()}
			</Button>
		</fieldset>
	{/if}

	{#if field.input}
		<div class="grid gap-4 rounded-lg border bg-muted/30 p-4">
			<div>
				<h3 class="text-sm font-semibold">{m.dm_form_options()}</h3>
				<p class="text-xs text-muted-foreground">{m.dm_form_options_hint()}</p>
			</div>
			<div class="grid gap-2">
				<Label for="field-input-type">{m.dm_input_type()}</Label>
				<NativeSelect
					id="field-input-type"
					value={field.input.type}
					onchange={(e: Event) => updateInput({ type: inputValue(e) })}
				>
					{#each inputTypesFor(field.type) as t (t)}
						<option value={t}>{inputTypeLabel(t)}</option>
					{/each}
				</NativeSelect>
			</div>

			<TranslatableInput
				id="field-help"
				label={m.dm_help_text()}
				value={field.input.help}
				{defaultLocale}
				multiline
				onchange={(help: Translatable) => updateInput({ help })}
			/>

			<div class="grid gap-2">
				<Label for="field-default">{m.dm_default_value()}</Label>
				{#if field.type === 'boolean'}
					<NativeSelect
						id="field-default"
						value={field.input.default}
						onchange={(e: Event) => updateInput({ default: inputValue(e) })}
					>
						<option value="">{m.dm_default_none()}</option>
						<option value="true">{m.common_yes()}</option>
						<option value="false">{m.common_no()}</option>
					</NativeSelect>
				{:else if field.type === 'list'}
					<NativeSelect
						id="field-default"
						value={field.input.default}
						onchange={(e: Event) => updateInput({ default: inputValue(e) })}
					>
						<option value="">{m.dm_default_none()}</option>
						{#each field.options ?? [] as o (o.value)}
							<option value={o.value}>
								{translate(o.label, uiLocale, defaultLocale) || o.value}
							</option>
						{/each}
					</NativeSelect>
				{:else}
					<Input
						id="field-default"
						value={field.input.default}
						type={field.type === 'number' ? 'number' : 'text'}
						oninput={(e: Event) => updateInput({ default: inputValue(e) })}
						aria-describedby={field.type === 'date' ? 'field-default-hint' : undefined}
					/>
					{#if field.type === 'date'}
						<p id="field-default-hint" class="text-xs text-muted-foreground">
							{m.dm_default_date_hint()}
						</p>
					{/if}
				{/if}
			</div>

			{#if rules.length}
				<fieldset class="grid gap-3">
					<legend class="mb-1 text-sm font-medium">{m.dm_validation()}</legend>
					{#if rules.includes('length')}
						<div class="grid grid-cols-2 gap-2">
							<div class="grid gap-1">
								<Label for="v-minlength" class="text-xs">{m.dm_validation_min_length()}</Label>
								<Input
									id="v-minlength"
									type="number"
									min="0"
									value={field.input.validation.minLength ?? ''}
									oninput={(e: Event) =>
										updateValidation({ minLength: numberOrUndefined(inputValue(e)) })}
								/>
							</div>
							<div class="grid gap-1">
								<Label for="v-maxlength" class="text-xs">{m.dm_validation_max_length()}</Label>
								<Input
									id="v-maxlength"
									type="number"
									min="0"
									value={field.input.validation.maxLength ?? ''}
									oninput={(e: Event) =>
										updateValidation({ maxLength: numberOrUndefined(inputValue(e)) })}
								/>
							</div>
						</div>
					{/if}
					{#if rules.includes('range')}
						<div class="grid grid-cols-2 gap-2">
							<div class="grid gap-1">
								<Label for="v-min" class="text-xs">{m.dm_validation_min()}</Label>
								<Input
									id="v-min"
									type="number"
									value={field.input.validation.min ?? ''}
									oninput={(e: Event) =>
										updateValidation({ min: numberOrUndefined(inputValue(e)) })}
								/>
							</div>
							<div class="grid gap-1">
								<Label for="v-max" class="text-xs">{m.dm_validation_max()}</Label>
								<Input
									id="v-max"
									type="number"
									value={field.input.validation.max ?? ''}
									oninput={(e: Event) =>
										updateValidation({ max: numberOrUndefined(inputValue(e)) })}
								/>
							</div>
						</div>
					{/if}
					{#if rules.includes('pattern')}
						<div class="grid gap-1">
							<Label for="v-pattern" class="text-xs">{m.dm_validation_pattern()}</Label>
							<Input
								id="v-pattern"
								class="font-mono"
								value={field.input.validation.pattern ?? ''}
								placeholder={'^[0-9]{4}[A-Z]{2}$'}
								oninput={(e: Event) => updateValidation({ pattern: inputValue(e) || undefined })}
							/>
						</div>
						{#if field.input.validation.pattern}
							<TranslatableInput
								id="v-pattern-message"
								label={m.dm_validation_pattern_message()}
								value={field.input.validation.patternMessage ?? {}}
								{defaultLocale}
								onchange={(patternMessage: Translatable) => updateValidation({ patternMessage })}
							/>
						{/if}
					{/if}
				</fieldset>
			{/if}
		</div>
	{/if}

	{#if ondelete}
		<div class="flex items-center justify-between gap-4 border-t pt-4">
			<p class="text-xs text-muted-foreground">{m.dm_field_delete_text()}</p>
			<Button variant="destructive" onclick={ondelete}>
				<Trash2 />
				{m.dm_field_delete()}
			</Button>
		</div>
	{/if}
</div>
