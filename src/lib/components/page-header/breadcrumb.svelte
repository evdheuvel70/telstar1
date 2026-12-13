<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { Crumb } from './types.js';
	import { cn } from '#lib/utils.js';

	/**
	 * Breadcrumb starting at the sidebar item (with its icon), through any folders, ending with
	 * the current page or object. Parent levels are links; the last item is the current page and
	 * is plain text.
	 */
	let { crumbs, class: className }: { crumbs: Crumb[]; class?: string } = $props();
</script>

{#if crumbs.length}
	<nav aria-label={m.common_breadcrumb()} class={cn(className)}>
		<ol class="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
			{#each crumbs as crumb, i (i)}
				{@const current = i === crumbs.length - 1}
				{@const Icon = i === 0 ? crumb.icon : undefined}
				{#if i > 0}
					<li aria-hidden="true">/</li>
				{/if}
				<li class="inline-flex items-center gap-1.5">
					{#if current}
						<span aria-current="page" class="inline-flex items-center gap-1.5 text-foreground">
							{#if Icon}<Icon class="size-4 shrink-0" aria-hidden="true" />{/if}
							{crumb.label}
						</span>
					{:else if crumb.href}
						<!-- Callers pass hrefs that are already resolved (see #lib/paths). -->
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
						<a href={crumb.href} class="inline-flex items-center gap-1.5 hover:text-foreground">
							{#if Icon}<Icon class="size-4 shrink-0" aria-hidden="true" />{/if}
							{crumb.label}
						</a>
					{:else}
						<span class="inline-flex items-center gap-1.5">
							{#if Icon}<Icon class="size-4 shrink-0" aria-hidden="true" />{/if}
							{crumb.label}
						</span>
					{/if}
				</li>
			{/each}
		</ol>
	</nav>
{/if}
