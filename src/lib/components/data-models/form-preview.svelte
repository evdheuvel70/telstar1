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
	 * A look at the form users get in the new-communication flow: the fields they fill in
	 * (source "userinput"), with groups as fieldsets. Not wired to anything.
	 */
	type Props = { definition: DataModelDefinition; locale: string; defaultLocale: string };
	let { definition, locale, defaultLocale }: Props = $props();

	const t = (text: Record<string, string> | undefined) => translate(text, locale, defaultLocale);
	const sections = $derived(
		fieldsByGroup(definition)
			.map((s) => ({ ...s, fields: s.fields.filter((f) => f.source === 'userinput') }))
			.filter((s) => s.fields.length > 0)
	);
	const today = new Date().toISOString().slice(0, 10);
	const defaultOf = (f: FieldDefinition) =>
		f.input?.default === 'today' ? today : (f.input?.default ?? '');
</script>

{#snippet input(f: FieldDefinition)}
	{@const id = `preview-${f.id}`}
	{@const help = t(f.input?.help)}
	{@const v = f.input?.validation ?? {}}
	<div class="grid gap-2">
		{#if f.input?.type === 'checkbox'}
			<label class="flex items-center gap-2 text-sm font-medium">
				<input type="checkbox" checked={defaultOf(f) === 'true'} class="size-4 accent-primary" />
				{t(f.label) || f.name}{f.required ? ' *' : ''}
			</label>
		{:else if f.input?.type === 'radio'}
			<fieldset class="grid gap-1">
				<legend class="mb-1 text-sm font-medium">
					{t(f.label) || f.name}{f.required ? ' *' : ''}
				</legend>
				{#each f.options ?? [] as o (o.value)}
					<label class="flex items-center gap-2 text-sm">
						<input
							type="radio"
							name={id}
							value={o.value}
							checked={defaultOf(f) === o.value}
							class="accent-primary"
						/>
						{t(o.label) || o.value}
					</label>
				{/each}
			</fieldset>
		{:else}
			<Label for={id}>{t(f.label) || f.name}{f.required ? ' *' : ''}</Label>
			{#if f.input?.type === 'select'}
				<NativeSelect {id} value={defaultOf(f)} required={f.required}>
					<option value="">-</option>
					{#each f.options ?? [] as o (o.value)}
						<option value={o.value}>{t(o.label) || o.value}</option>
					{/each}
				</NativeSelect>
			{:else if f.input?.type === 'multiline' || f.input?.type === 'richtext'}
				<Textarea
					{id}
					rows={f.input.type === 'richtext' ? 5 : 3}
					value={defaultOf(f)}
					required={f.required}
					minlength={v.minLength}
					maxlength={v.maxLength}
					placeholder={f.input.type === 'richtext' ? m.dm_preview_richtext() : ''}
				/>
			{:else}
				<Input
					{id}
					type={f.input?.type === 'number'
						? 'number'
						: f.input?.type === 'date'
							? 'date'
							: f.input?.type === 'email'
								? 'email'
								: 'text'}
					value={defaultOf(f)}
					required={f.required}
					min={v.min}
					max={v.max}
					minlength={v.minLength}
					maxlength={v.maxLength}
					pattern={v.pattern}
					title={t(v.patternMessage) || undefined}
				/>
			{/if}
		{/if}
		{#if help}<p class="text-xs text-muted-foreground">{help}</p>{/if}
	</div>
{/snippet}

{#if sections.length === 0}
	<p class="py-10 text-center text-sm text-muted-foreground">{m.dm_preview_empty()}</p>
{:else}
	<form class="grid max-w-2xl gap-6" onsubmit={(e) => e.preventDefault()} novalidate>
		{#each sections as section (section.group?.id ?? 'ungrouped')}
			{#if section.group}
				<fieldset class="grid gap-4 rounded-lg border p-4">
					<legend class="px-1 text-sm font-semibold">{t(section.group.title)}</legend>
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
	</form>
{/if}
