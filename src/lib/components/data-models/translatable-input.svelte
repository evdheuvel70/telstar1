<script lang="ts">
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import type { Translatable } from '#lib/data-models/definition.js';
	import { m } from '#lib/paraglide/messages.js';
	import { inputValue } from '#lib/utils.js';
	import { locales } from '#lib/paraglide/runtime.js';

	type Props = {
		id: string;
		label: string;
		value: Translatable;
		/** Tenant default language: shown first and required when `required` is set. */
		defaultLocale: string;
		required?: boolean;
		multiline?: boolean;
		hint?: string;
		onchange: (next: Translatable) => void;
	};
	let {
		id,
		label,
		value,
		defaultLocale,
		required = false,
		multiline = false,
		hint,
		onchange
	}: Props = $props();

	const ordered = $derived([
		...locales.filter((l) => l === defaultLocale),
		...locales.filter((l) => l !== defaultLocale)
	]);
	const localeNames: Record<string, () => string> = { en: m.lang_en, nl: m.lang_nl };

	function set(locale: string, text: string) {
		onchange({ ...value, [locale]: text });
	}
</script>

<fieldset class="grid gap-2">
	<legend class="mb-2 text-sm font-medium">{label}</legend>
	{#each ordered as locale (locale)}
		{@const inputId = `${id}-${locale}`}
		<div class="grid grid-cols-[3.5rem_1fr] items-start gap-2">
			<Label
				for={inputId}
				class="pt-2 text-xs text-muted-foreground uppercase"
				title={localeNames[locale]?.()}
			>
				{locale}{locale === defaultLocale && required ? ' *' : ''}
			</Label>
			{#if multiline}
				<Textarea
					id={inputId}
					value={value[locale] ?? ''}
					rows={2}
					oninput={(e: Event) => set(locale, inputValue(e))}
					placeholder={locale === defaultLocale ? '' : m.dm_translation_fallback_hint()}
				/>
			{:else}
				<Input
					id={inputId}
					value={value[locale] ?? ''}
					oninput={(e: Event) => set(locale, inputValue(e))}
					placeholder={locale === defaultLocale ? '' : m.dm_translation_fallback_hint()}
				/>
			{/if}
		</div>
	{/each}
	{#if hint}<p class="text-xs text-muted-foreground">{hint}</p>{/if}
</fieldset>
