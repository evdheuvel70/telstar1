<script lang="ts">
	import { page } from '$app/state';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { topicForRoute } from '#lib/help/topics.js';
	import { m } from '#lib/paraglide/messages.js';
	import { appPath } from '#lib/paths.js';
	import HelpContent from './help-content.svelte';

	/**
	 * The Help button in the app's top bar. It opens a side sheet with the help page for the
	 * current screen (see src/lib/help/topics.ts); links to other topics open in the same sheet.
	 */
	type Loaded = { slug: string; title: string; html: string };

	let open = $state(false);
	let topic = $state<Loaded | null>(null);
	let loading = $state(false);
	let failed = $state(false);
	let body = $state<HTMLElement | null>(null);

	async function show(slug: string, hash = '') {
		loading = true;
		failed = false;
		try {
			const res = await fetch(appPath(`/api/help/${slug}`));
			if (!res.ok) throw new Error(String(res.status));
			topic = (await res.json()) as Loaded;
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
		// After the new content is in the DOM: go to the anchor, or back to the top.
		requestAnimationFrame(() => {
			const target = hash ? body?.querySelector(`#${CSS.escape(hash)}`) : null;
			if (target) target.scrollIntoView({ block: 'start' });
			else body?.scrollTo({ top: 0 });
		});
	}

	function openHelp() {
		open = true;
		void show(topicForRoute(page.route.id));
	}
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant="ghost"
				size="icon"
				aria-label={m.help_button()}
				onclick={openHelp}
			>
				<CircleHelp />
			</Button>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content>{m.help_button()}</Tooltip.Content>
</Tooltip.Root>

<Sheet.Root bind:open>
	<Sheet.Content class="w-full gap-0 sm:max-w-xl">
		<Sheet.Header class="border-b pr-12">
			<Sheet.Title>{topic?.title ?? m.help_title()}</Sheet.Title>
			<div class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
				<!-- eslint-disable svelte/no-navigation-without-resolve -- appPath resolves -->
				{#if topic}
					<a
						class="inline-flex items-center gap-1 text-muted-foreground underline-offset-2 hover:underline"
						href={appPath(`/help/${topic.slug}`)}
						onclick={() => (open = false)}
					>
						{m.help_open_page()}
						<ExternalLink class="size-3.5" />
					</a>
				{/if}
				<a
					class="text-muted-foreground underline-offset-2 hover:underline"
					href={appPath('/help')}
					onclick={() => (open = false)}
				>
					{m.help_all_topics()}
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>
		</Sheet.Header>
		<div bind:this={body} class="flex-1 overflow-y-auto p-4">
			{#if loading && !topic}
				<p class="flex items-center gap-2 text-sm text-muted-foreground">
					<LoaderCircle class="size-4 animate-spin" />
					{m.help_loading()}
				</p>
			{:else if failed}
				<p class="text-sm text-destructive">{m.help_failed()}</p>
			{:else if topic}
				<HelpContent html={topic.html} onTopic={show} />
			{/if}
		</div>
	</Sheet.Content>
</Sheet.Root>
