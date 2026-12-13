<script lang="ts">
	import { VersionHistory } from '#lib/components/versioning/index.js';
	import { dataModelCrumbs } from '#lib/data-models/crumbs.js';
	import { formErrorMessage } from '#lib/data-models/messages.js';
	import { m } from '#lib/paraglide/messages.js';
	import { dataModelPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// [Database] Data models / …folders / model (links back to the editor) / Version history.
	const crumbs = $derived([
		...dataModelCrumbs(data.folders, data.model.folderId),
		{ label: data.model.name, href: dataModelPaths.editor(data.model.id) },
		{ label: m.dm_history() }
	]);
</script>

<svelte:head><title>{m.dm_history()} · {data.model.name} · Telstar1</title></svelte:head>

<VersionHistory
	resourceType="data_model"
	resourceId={data.model.id}
	{crumbs}
	versions={data.versions}
	countLabel={m.dm_col_fields()}
	compareHref={(from: number, to: number) => dataModelPaths.compare(data.model.id, from, to)}
	errorText={formErrorMessage(form)}
/>
