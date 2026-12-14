<script lang="ts">
	import FilePen from '@lucide/svelte/icons/file-pen';
	import { UnseenDot } from '#lib/components/communications/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { communicationPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Placeholders: these widgets get real data in later steps.
	const placeholders = [
		{ title: m.dashboard_awaiting_approval, empty: m.dashboard_awaiting_approval_empty },
		{ title: m.dashboard_recent_templates, empty: m.dashboard_recent_templates_empty },
		{ title: m.dashboard_starred_templates, empty: m.dashboard_starred_templates_empty }
	];

	const formatDate = (iso: string) =>
		new Date(iso).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });
</script>

<svelte:head><title>{m.dashboard_title()} · Telstar1</title></svelte:head>

<div>
	<h1 class="text-2xl font-semibold tracking-tight">{m.dashboard_title()}</h1>
	<p class="text-muted-foreground">
		{m.dashboard_welcome({ name: data.profile.full_name || data.profile.email })}
	</p>
</div>

<div class="grid gap-4 md:grid-cols-2">
	{#if data.drafts}
		{@const drafts = data.drafts}
		<Card.Root>
			<Card.Header>
				<Card.Title>{m.dashboard_my_drafts()}</Card.Title>
				{#if drafts.total > 0}
					<Card.Description>
						{m.dashboard_my_drafts_count({ count: drafts.total })}
					</Card.Description>
				{/if}
				<Card.Action>
					<Button variant="ghost" size="sm" href={communicationPaths.drafts()}>
						{m.dashboard_view_all()}
					</Button>
				</Card.Action>
			</Card.Header>
			<Card.Content>
				{#if drafts.rows.length === 0}
					<p class="text-sm text-muted-foreground">{m.dashboard_my_drafts_empty()}</p>
					<Button class="mt-3" size="sm" href={communicationPaths.new()}>
						{m.nav_new_communication()}
					</Button>
				{:else}
					<ul class="-mx-2 grid">
						{#each drafts.rows as draft (draft.id)}
							<li>
								<!-- eslint-disable svelte/no-navigation-without-resolve -- href comes from communicationPaths -->
								<a
									href={communicationPaths.draft(draft.id)}
									class="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-muted"
								>
									<FilePen class="size-4 shrink-0 text-muted-foreground" />
									<span class="grid min-w-0 flex-1">
										<span class="flex items-center gap-2 truncate text-sm font-medium">
											{draft.title}
											{#if draft.unseen}<UnseenDot />{/if}
										</span>
										<span class="truncate text-xs text-muted-foreground">
											{draft.templateName}
										</span>
									</span>
									<span class="shrink-0 text-xs text-muted-foreground">
										{formatDate(draft.updatedAt)}
									</span>
								</a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							</li>
						{/each}
					</ul>
				{/if}
			</Card.Content>
		</Card.Root>
	{/if}
	{#each placeholders as widget (widget.title)}
		<Card.Root>
			<Card.Header>
				<Card.Title>{widget.title()}</Card.Title>
			</Card.Header>
			<Card.Content>
				<p class="text-sm text-muted-foreground">{widget.empty()}</p>
			</Card.Content>
		</Card.Root>
	{/each}
</div>
