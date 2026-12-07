<script lang="ts">
	import { findNavItem } from '#lib/navigation.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const item = $derived(findNavItem(data.href));
</script>

<svelte:head><title>{item?.label()} · Telstar1</title></svelte:head>

{#if item}
	<div class="flex items-center gap-3">
		<item.icon class="size-6 text-muted-foreground" />
		<h1 class="text-2xl font-semibold tracking-tight">{item.label()}</h1>
	</div>
	<div class="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
		{m.placeholder_text()}
	</div>
{/if}
