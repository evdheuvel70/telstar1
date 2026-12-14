<script lang="ts">
	import { initialValues } from '#lib/communications/field-values.js';
	import type { DataModelDefinition } from '#lib/data-models/definition.js';
	import UserInputFields from './user-input-fields.svelte';

	/**
	 * A look at the form users get in the Fill in fields step of a communication. Not wired to
	 * anything: values start at the field defaults and are not saved.
	 */
	type Props = { definition: DataModelDefinition; locale: string; defaultLocale: string };
	let { definition, locale, defaultLocale }: Props = $props();

	let values = $derived(initialValues(definition.fields, {}));
</script>

<form onsubmit={(e) => e.preventDefault()} novalidate>
	<UserInputFields {definition} {locale} {defaultLocale} bind:values prefix="preview." />
</form>
