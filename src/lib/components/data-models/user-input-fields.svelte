<script lang="ts">
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { NativeSelect } from '#lib/components/ui/native-select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import {
		fieldsByGroup,
		translate,
		type DataModelDefinition,
		type FieldDefinition
	} from '#lib/data-models/definition.js';
	import { m } from '#lib/paraglide/messages.js';

	/**
	 * The form for a data model's user input fields (source "userinput"), with groups as
	 * fieldsets. Used by the Fill in fields step of a communication and by the form preview in the
	 * data model editor. Renders inputs only; the caller supplies the <form>.
	 */
	type Props = {
		definition: DataModelDefinition;
		locale: string;
		defaultLocale: string;
		/** Field name -> value as text ("true"/"false" for checkboxes). */
		values: Record<string, string>;
		/** Field name -> message shown under the field. */
		errors?: Record<string, string>;
		/** Prefix for input names and ids; inputs get name `<prefix><field name>`. */
		prefix?: string;
		/** Shown when the model has no user input fields. */
		emptyText?: string;
		/** Groups as a simple subheading instead of a bordered box (Fill in fields). */
		plainGroups?: boolean;
	};
	let {
		definition,
		locale,
		defaultLocale,
		values = $bindable(),
		errors = {},
		prefix = 'f.',
		emptyText = m.dm_preview_empty(),
		plainGroups = false
	}: Props = $props();

	const t = (text: Record<string, string> | undefined) => translate(text, locale, defaultLocale);
	const sections = $derived(
		fieldsByGroup(definition)
			.map((s) => ({ ...s, fields: s.fields.filter((f) => f.source === 'userinput') }))
			.filter((s) => s.fields.length > 0)
	);
	const idOf = (f: FieldDefinition) => `${prefix.replace(/\W/g, '-')}${f.id}`;
</script>

{#snippet input(f: FieldDefinition)}
	{@const id = idOf(f)}
	{@const name = `${prefix}${f.name}`}
	{@const help = t(f.input?.help)}
	{@const error = errors[f.name]}
	{@const v = f.input?.validation ?? {}}
	{@const label = `${t(f.label) || f.name}${f.required ? ' *' : ''}`}
	<div class="grid gap-2">
		{#if f.input?.type === 'checkbox'}
			<label class="flex items-center gap-2 text-sm font-medium">
				<input
					type="checkbox"
					{name}
					value="true"
					checked={values[f.name] === 'true'}
					onchange={(e) => (values[f.name] = e.currentTarget.checked ? 'true' : 'false')}
					class="size-4 accent-primary"
				/>
				{label}
			</label>
		{:else if f.input?.type === 'radio'}
			<fieldset class="grid gap-1">
				<legend class="mb-1 text-sm font-medium">{label}</legend>
				{#each f.options ?? [] as o (o.value)}
					<label class="flex items-center gap-2 text-sm">
						<input
							type="radio"
							{name}
							value={o.value}
							bind:group={values[f.name]}
							class="accent-primary"
						/>
						{t(o.label) || o.value}
					</label>
				{/each}
			</fieldset>
		{:else}
			<Label for={id}>{label}</Label>
			{#if f.input?.type === 'select'}
				<NativeSelect
					{id}
					{name}
					bind:value={values[f.name]}
					aria-invalid={error ? true : undefined}
				>
					<option value="">-</option>
					{#each f.options ?? [] as o (o.value)}
						<option value={o.value}>{t(o.label) || o.value}</option>
					{/each}
				</NativeSelect>
			{:else if f.input?.type === 'multiline' || f.input?.type === 'richtext'}
				<Textarea
					{id}
					{name}
					rows={f.input.type === 'richtext' ? 6 : 3}
					bind:value={values[f.name]}
					minlength={v.minLength}
					maxlength={v.maxLength}
					placeholder={f.input.type === 'richtext' ? m.dm_preview_richtext() : ''}
					aria-invalid={error ? true : undefined}
				/>
			{:else}
				<Input
					{id}
					{name}
					type={f.input?.type === 'number'
						? 'number'
						: f.input?.type === 'date'
							? 'date'
							: f.input?.type === 'email'
								? 'email'
								: 'text'}
					step={f.input?.type === 'number' ? 'any' : undefined}
					bind:value={values[f.name]}
					min={v.min}
					max={v.max}
					minlength={v.minLength}
					maxlength={v.maxLength}
					pattern={v.pattern}
					title={t(v.patternMessage) || undefined}
					aria-invalid={error ? true : undefined}
				/>
			{/if}
		{/if}
		{#if error}<p class="text-xs text-destructive">{error}</p>{/if}
		{#if help}<p class="text-xs text-muted-foreground">{help}</p>{/if}
	</div>
{/snippet}

{#if sections.length === 0}
	<p class="py-10 text-center text-sm text-muted-foreground">{emptyText}</p>
{:else}
	<div class="grid max-w-2xl gap-6">
		{#each sections as section (section.group?.id ?? 'ungrouped')}
			{#if section.group}
				<fieldset class={plainGroups ? 'grid gap-4' : 'grid gap-4 rounded-lg border p-4'}>
					<legend class={plainGroups ? 'mb-2 text-sm font-medium' : 'px-1 text-sm font-semibold'}>
						{t(section.group.title)}
					</legend>
					{#if t(section.group.description)}
						<p class="-mt-2 text-sm text-muted-foreground">{t(section.group.description)}</p>
					{/if}
					{#each section.fields as f (f.id)}{@render input(f)}{/each}
				</fieldset>
			{:else}
				<div class="grid gap-4">
					{#each section.fields as f (f.id)}{@render input(f)}{/each}
				</div>
			{/if}
		{/each}
	</div>
{/if}
