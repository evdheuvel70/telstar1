<script lang="ts">
	import { enhance } from '$app/forms';
	import Database from '@lucide/svelte/icons/database';
	import FolderPlus from '@lucide/svelte/icons/folder-plus';
	import Plus from '@lucide/svelte/icons/plus';
	import {
		FolderActions,
		FolderBrowser,
		FolderSelect,
		NewFolderDialog,
		type BrowserFolder,
		type BrowserItem
	} from '#lib/components/folder-browser/index.js';
	import { PageHeader, type Crumb } from '#lib/components/page-header/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { dataModelCrumbs } from '#lib/data-models/crumbs.js';
	import { formatDateTime, formErrorMessage } from '#lib/data-models/messages.js';
	import { descendantIds, folderPath } from '#lib/folders.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { dataModelPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const folderHref = (id: string | null) => dataModelPaths.list(id);

	const path = $derived(folderPath(data.folders, data.currentFolderId));
	const currentFolder = $derived(path.at(-1) ?? null);

	/** Number of models in each folder including its subfolders. */
	const counts = $derived(
		Object.fromEntries(
			data.folders.map((f) => {
				const ids = descendantIds(data.folders, f.id);
				return [f.id, data.models.filter((md) => md.folderId && ids.has(md.folderId)).length];
			})
		)
	);
	const folderName = (id: string | null) =>
		id ? (data.folders.find((f) => f.id === id)?.name ?? '') : m.dm_root_folder();

	let query = $state('');
	const needle = $derived(query.trim().toLowerCase());
	const searching = $derived(needle.length > 0);

	// [Database] Data models / …folders; the last item is the current folder (or the root).
	const crumbs: Crumb[] = $derived(dataModelCrumbs(data.folders, currentFolder?.id ?? null));

	// Searching looks through all folders; otherwise show the current folder's contents.
	const folders: BrowserFolder[] = $derived(
		data.folders
			.filter((f) =>
				searching
					? `${f.name} ${f.description}`.toLowerCase().includes(needle)
					: f.parent_id === data.currentFolderId
			)
			.sort((a, b) => a.name.localeCompare(b.name))
			.map((f) => ({
				id: f.id,
				name: f.name,
				subtitle:
					(searching
						? [folderName(f.parent_id), f.description].filter(Boolean).join(' · ')
						: f.description) || undefined,
				meta: m.folder_item_count({ count: counts[f.id] ?? 0 })
			}))
	);

	const items: BrowserItem[] = $derived(
		data.models
			.filter((md) =>
				searching
					? `${md.name} ${md.description}`.toLowerCase().includes(needle)
					: md.folderId === data.currentFolderId
			)
			.sort((a, b) => a.name.localeCompare(b.name))
			.map((md) => ({
				id: md.id,
				name: md.name,
				href: dataModelPaths.editor(md.id),
				badge: md.versionNo ? `v${md.versionNo}` : undefined,
				subtitle:
					(searching
						? [folderName(md.folderId), md.description].filter(Boolean).join(' · ')
						: md.description) || undefined,
				meta: [
					m.dm_field_count({ count: md.fieldCount }),
					md.templateCount ? m.dm_used_by_templates({ count: md.templateCount }) : null,
					formatDateTime(md.savedAt, getLocale())
				]
					.filter(Boolean)
					.join(' · ')
			}))
	);

	let newModelOpen = $state(false);
	let newFolderOpen = $state(false);
	const errorText = $derived(formErrorMessage(form));
</script>

<svelte:head><title>{m.nav_data_models()} · Telstar1</title></svelte:head>

{#if errorText}
	<div
		role="alert"
		class="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
	>
		{errorText}
	</div>
{/if}

<PageHeader
	{crumbs}
	title={currentFolder?.name ?? m.nav_data_models()}
	description={currentFolder?.description}
>
	{#snippet actions()}
		{#if currentFolder}
			<FolderActions
				folder={currentFolder}
				folders={data.folders}
				rootLabel={m.dm_root_folder()}
				{folderHref}
			/>
		{/if}
	{/snippet}
</PageHeader>

<FolderBrowser
	{folders}
	{items}
	folderHref={(id: string) => folderHref(id)}
	itemIcon={Database}
	bind:query
	searchPlaceholder={m.dm_search_placeholder()}
	emptyText={searching ? m.dm_search_empty() : m.dm_folder_empty()}
>
	{#snippet actions()}
		<Button size="sm" onclick={() => (newModelOpen = true)}>
			<Plus />
			{m.dm_new()}
		</Button>
		<Button size="sm" variant="outline" onclick={() => (newFolderOpen = true)}>
			<FolderPlus />
			{m.folder_new()}
		</Button>
	{/snippet}
</FolderBrowser>

<!-- New data model -->
<Dialog.Root bind:open={newModelOpen}>
	<Dialog.Content>
		<form
			method="POST"
			action="?/createModel"
			use:enhance={() =>
				async ({ update }) =>
					await update({ navigate: false })}
			class="grid gap-4"
		>
			<Dialog.Header>
				<Dialog.Title>{m.dm_new()}</Dialog.Title>
				<Dialog.Description>{m.dm_new_text()}</Dialog.Description>
			</Dialog.Header>
			<div class="grid gap-2">
				<Label for="model-name">{m.dm_field_model_name()}</Label>
				<Input id="model-name" name="name" required maxlength={120} autocomplete="off" />
			</div>
			<div class="grid gap-2">
				<Label for="model-description">{m.dm_field_description()}</Label>
				<Textarea id="model-description" name="description" rows={2} />
			</div>
			<div class="grid gap-2">
				<Label for="model-folder">{m.folder_label()}</Label>
				<FolderSelect
					id="model-folder"
					name="folderId"
					folders={data.folders}
					value={data.currentFolderId}
					rootLabel={m.dm_root_folder()}
				/>
			</div>
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (newModelOpen = false)}>
					{m.common_cancel()}
				</Button>
				<Button type="submit">{m.common_create()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<NewFolderDialog
	bind:open={newFolderOpen}
	parentId={data.currentFolderId}
	parentName={currentFolder?.name ?? m.dm_root_folder()}
/>
