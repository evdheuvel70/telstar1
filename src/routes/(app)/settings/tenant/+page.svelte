<script lang="ts">
	import { enhance } from '$app/forms';
	import { sectionCrumbs } from '#lib/breadcrumbs.js';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { toast } from '#lib/components/ui/toast/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { appPath } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// svelte-ignore state_referenced_locally
	let approval = $state(data.settings.approvalEnabled);
	// svelte-ignore state_referenced_locally
	let lock = $state(data.settings.lockContentAtApproval);
	let busy = $state(false);

	const crumbs = sectionCrumbs({
		navHref: '/settings/tenant',
		folderHref: () => appPath('/settings/tenant')
	});
</script>

<svelte:head><title>{m.nav_tenant_settings()} · Telstar1</title></svelte:head>

<div class="grid gap-6">
	<PageHeader {crumbs} title={m.nav_tenant_settings()} description={data.tenant.name} />

	<form
		method="POST"
		action="?/save"
		class="grid max-w-2xl gap-4"
		use:enhance={() => {
			busy = true;
			return async ({ update, result }) => {
				await update({ reset: false });
				busy = false;
				if (result.type === 'success') toast.success(m.tenant_settings_saved());
			};
		}}
	>
		<Card.Root>
			<Card.Header>
				<Card.Title>{m.tenant_settings_communications()}</Card.Title>
			</Card.Header>
			<Card.Content class="grid gap-5">
				<div class="flex items-start gap-3">
					<Checkbox id="approval" name="approval_enabled" bind:checked={approval} class="mt-0.5" />
					<div class="grid gap-1">
						<Label for="approval">{m.tenant_settings_approval()}</Label>
						<p class="text-sm text-muted-foreground">{m.tenant_settings_approval_help()}</p>
					</div>
				</div>
				<div class="flex items-start gap-3">
					<Checkbox id="lock" name="lock_content_at_approval" bind:checked={lock} class="mt-0.5" />
					<div class="grid gap-1">
						<Label for="lock">{m.tenant_settings_lock()}</Label>
						<p class="text-sm text-muted-foreground">{m.tenant_settings_lock_help()}</p>
					</div>
				</div>
			</Card.Content>
		</Card.Root>

		{#if form && 'error' in form}
			<p class="text-sm text-destructive" role="alert">{m.comm_err_not_allowed()}</p>
		{/if}

		<div class="flex justify-end">
			<Button type="submit" disabled={busy}>{m.common_save()}</Button>
		</div>
	</form>
</div>
