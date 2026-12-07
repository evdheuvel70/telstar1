<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Placeholders: these widgets get real data once communications and templates exist.
	const widgets = [
		{ title: m.dashboard_my_drafts, empty: m.dashboard_my_drafts_empty },
		{ title: m.dashboard_awaiting_approval, empty: m.dashboard_awaiting_approval_empty },
		{ title: m.dashboard_recent_templates, empty: m.dashboard_recent_templates_empty },
		{ title: m.dashboard_starred_templates, empty: m.dashboard_starred_templates_empty }
	];
</script>

<svelte:head><title>{m.dashboard_title()} · Telstar1</title></svelte:head>

<div>
	<h1 class="text-2xl font-semibold tracking-tight">{m.dashboard_title()}</h1>
	<p class="text-muted-foreground">
		{m.dashboard_welcome({ name: data.profile.full_name || data.profile.email })}
	</p>
</div>

<div class="grid gap-4 md:grid-cols-2">
	{#each widgets as widget (widget.title)}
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
