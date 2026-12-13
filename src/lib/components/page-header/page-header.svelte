<script lang="ts">
	import type { Snippet } from 'svelte';
	import Breadcrumb from './breadcrumb.svelte';
	import type { Crumb } from './types.js';

	/**
	 * Page header used by management and editor pages: breadcrumb (sidebar item, folders, current page), then the
	 * title with optional badges and object-level actions on the right, then the description.
	 */
	type Props = {
		crumbs: Crumb[];
		title: string;
		description?: string | null;
		/** Shown right after the title, e.g. a version badge. */
		badges?: Snippet;
		/** Object-level actions at the right of the title row (primary, edit, more). */
		actions?: Snippet;
	};
	let { crumbs, title, description, badges, actions }: Props = $props();
</script>

<header class="grid gap-1">
	<Breadcrumb {crumbs} class="mb-4" />
	<div class="flex flex-wrap items-start gap-3">
		<div class="min-w-0 flex-1">
			<div class="flex min-h-9 flex-wrap items-center gap-2">
				<h1 class="text-2xl font-semibold tracking-tight">{title}</h1>
				{#if badges}
					<!-- Nudged down 2px: halfway between centring on the title's line box (too high)
					     and sitting on its text baseline (too low). -->
					<span class="flex translate-y-0.5 items-center gap-2">{@render badges()}</span>
				{/if}
			</div>
			{#if description}
				<p class="text-sm text-muted-foreground">{description}</p>
			{/if}
		</div>
		{#if actions}
			<div class="flex flex-wrap items-center gap-2">{@render actions()}</div>
		{/if}
	</div>
</header>
