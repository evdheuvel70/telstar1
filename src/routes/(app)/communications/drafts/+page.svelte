<script lang="ts">
	import { CommunicationListPage } from '#lib/components/communications/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { communicationPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<CommunicationListPage
	list="drafts"
	description={m.comm_drafts_description()}
	emptyText={m.comm_drafts_empty()}
	result={data.result}
	showStatus={false}
>
	{#snippet actions()}
		<Button href={communicationPaths.new()}>{m.nav_new_communication()}</Button>
	{/snippet}
</CommunicationListPage>
