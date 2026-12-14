<script lang="ts">
	import { valueText } from '#lib/communications/field-values.js';
	import { translate, type DataModelDefinition } from '#lib/data-models/definition.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	/** Read-only list of the filled-in user input fields (label and value), in form order. */
	type Props = {
		definition: DataModelDefinition;
		values: Record<string, unknown>;
		defaultLocale: string;
	};
	let { definition, values, defaultLocale }: Props = $props();

	const locale = getLocale();
	const fields = $derived(definition.fields.filter((f) => f.source === 'userinput'));

	function display(f: (typeof fields)[number]): string {
		const v = values[f.name];
		const text = valueText(v);
		if (text === '') return '';
		if (f.type === 'boolean') return v === true ? m.common_yes() : m.common_no();
		if (f.type === 'list') {
			const option = f.options?.find((o) => o.value === text);
			return option ? translate(option.label, locale, defaultLocale) || option.value : text;
		}
		if (f.type === 'date') {
			const d = new Date(`${text}T00:00:00`);
			return Number.isNaN(d.getTime()) ? text : d.toLocaleDateString(locale, { dateStyle: 'long' });
		}
		return text;
	}
</script>

{#if fields.length === 0}
	<p class="text-sm text-muted-foreground">{m.comm_fields_none()}</p>
{:else}
	<dl class="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[minmax(8rem,auto)_1fr]">
		{#each fields as f (f.id)}
			{@const text = display(f)}
			<dt class="text-muted-foreground">{translate(f.label, locale, defaultLocale) || f.name}</dt>
			<dd class="whitespace-pre-wrap">
				{#if text}{text}{:else}<span class="text-muted-foreground">–</span>{/if}
			</dd>
		{/each}
	</dl>
{/if}
