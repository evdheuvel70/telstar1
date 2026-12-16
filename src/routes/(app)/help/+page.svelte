<script lang="ts">
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { helpGroupLabel } from '#lib/help/messages.js';
	import { m } from '#lib/paraglide/messages.js';
	import { appPath } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{m.help_title()} · {m.app_name()}</title></svelte:head>

<div class="mx-auto grid w-full max-w-4xl gap-8">
	<PageHeader
		crumbs={[{ label: m.help_title(), icon: CircleHelp }]}
		title={m.help_title()}
		description={m.help_description()}
	/>
	{#each data.index as group (group.group)}
		<section class="grid gap-2">
			<h2 class="text-base font-semibold">{helpGroupLabel(group.group)}</h2>
			<ul class="divide-y rounded-lg border">
				{#each group.topics as topic (topic.slug)}
					<li>
						<!-- eslint-disable svelte/no-navigation-without-resolve -- appPath resolves -->
						<a
							href={appPath(`/help/${topic.slug}`)}
							class="flex items-center gap-3 px-4 py-3 hover:bg-muted/50"
						>
							<span class="min-w-0 flex-1">
								<span class="block font-medium">{topic.title}</span>
								<span class="line-clamp-2 block text-sm text-muted-foreground">
									{topic.summary}
								</span>
							</span>
							<ChevronRight class="size-4 shrink-0 text-muted-foreground" />
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>
