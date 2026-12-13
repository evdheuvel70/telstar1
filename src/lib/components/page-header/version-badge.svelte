<script lang="ts">
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/** Version badge for a page title; links to the version history. */
	type Props = { version: number; href: string };
	let { version, href }: Props = $props();
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			<!-- href is already resolved by the caller (see paths.ts). -->
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				{href}
				{...props}
				aria-label={m.dm_view_history_of({ version })}
				class="inline-flex w-fit shrink-0 items-center rounded-md border border-transparent bg-secondary px-2 py-0.5 text-xs font-medium whitespace-nowrap text-secondary-foreground transition-colors hover:bg-secondary/70 hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
			>
				v{version}
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content>{m.dm_history()}</Tooltip.Content>
</Tooltip.Root>
