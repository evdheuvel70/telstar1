<script lang="ts">
	import { ContentList } from '#lib/components/content/index.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<ContentList kind="style" {data} {form} />
