<script lang="ts">
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import { HelpContent } from '#lib/components/help/index.js';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { helpGroupLabel } from '#lib/help/messages.js';
	import { m } from '#lib/paraglide/messages.js';
	import { appPath } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.page.title} · {m.help_title()}</title></svelte:head>

<div class="mx-auto grid w-full max-w-6xl gap-8 lg:grid-cols-[minmax(0,1fr)_14rem]">
	<div class="grid min-w-0 content-start gap-6">
		<PageHeader
			crumbs={[
				{ label: m.help_title(), href: appPath('/help'), icon: CircleHelp },
				{ label: data.page.title }
			]}
			title={data.page.title}
		/>
		<HelpContent html={data.page.html} class="max-w-3xl" />
	</div>
	<nav aria-label={m.help_all_topics()} class="hidden text-sm lg:block">
		<div class="sticky top-4 grid gap-4">
			{#each data.index as group (group.group)}
				<div class="grid gap-1">
					<p class="font-medium">{helpGroupLabel(group.group)}</p>
					{#each group.topics as topic (topic.slug)}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- appPath resolves -->
						<a
							href={appPath(`/help/${topic.slug}`)}
							aria-current={topic.slug === data.page.slug ? 'page' : undefined}
							class="rounded-md px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:font-medium aria-[current=page]:text-foreground"
						>
							{topic.title}
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{/each}
				</div>
			{/each}
		</div>
	</nav>
</div>
