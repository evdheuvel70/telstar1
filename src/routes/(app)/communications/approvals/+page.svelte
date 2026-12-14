<script lang="ts">
	import { CommunicationListPage } from '#lib/components/communications/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<CommunicationListPage
	list="approvals"
	description={m.comm_list_approvals_description()}
	emptyText={m.comm_list_approvals_empty()}
	result={data.result}
	showCreator
	showStatus={false}
/>
