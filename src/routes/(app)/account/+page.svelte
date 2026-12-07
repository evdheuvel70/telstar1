<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Read-only for now; editing and the signature upload come in a later step.
	const fields = $derived([
		{ label: m.account_name(), value: data.profile.full_name },
		{ label: m.account_job_title(), value: data.profile.job_title },
		{ label: m.account_email(), value: data.profile.email },
		{ label: m.account_phone(), value: data.profile.phone },
		{
			label: m.account_signature(),
			value: data.profile.signature_path ?? m.account_signature_none()
		},
		{ label: m.account_tenants(), value: data.tenants.map((t) => t.name).join(', ') || '-' }
	]);
</script>

<svelte:head><title>{m.account_title()} · Telstar1</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">{m.account_title()}</h1>

<Card.Root class="max-w-2xl">
	<Card.Content>
		<dl class="grid gap-4 sm:grid-cols-[12rem_1fr]">
			{#each fields as field (field.label)}
				<dt class="text-sm text-muted-foreground">{field.label}</dt>
				<dd class="text-sm">{field.value || '-'}</dd>
			{/each}
		</dl>
	</Card.Content>
</Card.Root>
