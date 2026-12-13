<script lang="ts">
	import { ContentHistory } from '#lib/components/content/index.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<ContentHistory kind="template" {data} {form} />
