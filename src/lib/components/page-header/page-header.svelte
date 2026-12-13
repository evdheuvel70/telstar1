<script lang="ts">
	import type { Snippet } from 'svelte';
	import Breadcrumb, { type Crumb } from './breadcrumb.svelte';

	/**
	 * Page header used by management and editor pages: breadcrumb (parent levels only), then the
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
	<Breadcrumb {crumbs} />
	<div class="flex flex-wrap items-start gap-3">
		<div class="min-w-0 flex-1">
			<!-- Baseline alignment keeps badges level with the title text. -->
			<div class="flex min-h-9 flex-wrap items-baseline gap-2">
				<h1 class="text-2xl font-semibold tracking-tight">{title}</h1>
				{@render badges?.()}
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
