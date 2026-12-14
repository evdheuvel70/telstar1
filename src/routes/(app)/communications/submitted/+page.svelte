<script lang="ts">
	import { CommunicationListPage } from '#lib/components/communications/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<CommunicationListPage
	list="submitted"
	description={m.comm_list_submitted_description()}
	emptyText={m.comm_list_submitted_empty()}
	result={data.result}
/>
