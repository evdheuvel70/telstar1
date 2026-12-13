<script lang="ts" module>
	export type Crumb = { label: string; href?: string };
</script>

<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { cn } from '#lib/utils.js';

	/**
	 * Parent levels of the current page. The current page itself is not included: the page
	 * title shows it. Entries with an href are links.
	 */
	let { crumbs, class: className }: { crumbs: Crumb[]; class?: string } = $props();
</script>

{#if crumbs.length}
	<nav aria-label={m.common_breadcrumb()} class={cn(className)}>
		<ol class="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
			{#each crumbs as crumb, i (i)}
				{#if i > 0}
					<li aria-hidden="true">/</li>
				{/if}
				<li>
					{#if crumb.href}
						<!-- Callers pass hrefs that are already resolved (see #lib/paths). -->
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
						<a href={crumb.href} class="hover:text-foreground">{crumb.label}</a>
					{:else}
						<span>{crumb.label}</span>
					{/if}
				</li>
			{/each}
		</ol>
	</nav>
{/if}
