<script lang="ts">
	import { ContentCompare } from '#lib/components/content/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<ContentCompare kind="template" {data} />
