<script lang="ts">
	import AppSidebar from '#lib/components/app-sidebar.svelte';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { Toaster } from '#lib/components/ui/toast/index.js';
	import { VersionCommentDialog } from '#lib/components/versioning/index.js';
	import { HelpButton } from '#lib/components/help/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

<Tooltip.Provider delayDuration={300}>
	<Sidebar.Provider>
		<AppSidebar
			profile={data.profile}
			currentTenant={data.currentTenant}
			privileges={data.privileges}
			unseen={data.unseen}
		/>
		<Sidebar.Inset>
			<header class="flex h-14 shrink-0 items-center gap-2 border-b px-4">
				<Sidebar.Trigger class="-ml-1" />
				<Separator orientation="vertical" class="mr-2 h-4!" />
				<span class="text-sm text-muted-foreground">
					{data.currentTenant?.name ?? m.app_name()}
				</span>
				<div class="ml-auto">
					<HelpButton />
				</div>
			</header>
			<div class="flex flex-1 flex-col gap-4 p-4 md:p-6">
				{#if !data.currentTenant && !data.profile.is_super_admin}
					<div class="mx-auto mt-16 max-w-md text-center">
						<h1 class="text-xl font-semibold">{m.no_tenant_title()}</h1>
						<p class="mt-2 text-muted-foreground">{m.no_tenant_text()}</p>
					</div>
				{:else}
					{@render children()}
				{/if}
			</div>
		</Sidebar.Inset>
	</Sidebar.Provider>
	<!-- App-wide: save confirmations and the version comment dialog they open. -->
	<Toaster />
	<VersionCommentDialog />
</Tooltip.Provider>
