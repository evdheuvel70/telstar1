<script lang="ts">
	import { ContentEditor } from '#lib/components/content/index.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<ContentEditor kind="template" {data} {form} />
