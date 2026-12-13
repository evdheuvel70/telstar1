<script lang="ts">
	import { enhance } from '$app/forms';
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
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { contentKinds, contentNav, contentPaths, type ContentKind } from '#lib/content/kinds.js';
	import { contentErrorMessage } from '#lib/content/messages.js';
	import { formatDateTime } from '#lib/data-models/messages.js';
	import { descendantIds, folderPath } from '#lib/folders.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { contentCrumbs } from './crumbs.js';

	/** Folder and item overview of a content section (templates, styles, snippets). */
	type Props = {
		kind: ContentKind;
		data: {
			folders: { id: string; parent_id: string | null; name: string; description: string }[];
			items: {
				id: string;
				name: string;
				description: string;
				folderId: string | null;
				versionNo: number | null;
				savedAt: string;
				savedBy: string | null;
			}[];
			currentFolderId: string | null;
		};
		form: unknown;
	};
	let { kind, data, form }: Props = $props();

	const text = $derived(contentKinds[kind].text);
	const nav = $derived(contentNav(kind));
	const paths = $derived(contentPaths(kind));
	const folderHref = (id: string | null) => paths.list(id);

	const currentFolder = $derived(folderPath(data.folders, data.currentFolderId).at(-1) ?? null);
	const crumbs = $derived(contentCrumbs(kind, data.folders, currentFolder?.id ?? null));

	/** Number of items in each folder including its subfolders. */
	const counts = $derived(
		Object.fromEntries(
			data.folders.map((f) => {
				const ids = descendantIds(data.folders, f.id);
				return [f.id, data.items.filter((i) => i.folderId && ids.has(i.folderId)).length];
			})
		)
	);
	const folderName = (id: string | null) =>
		id ? (data.folders.find((f) => f.id === id)?.name ?? '') : text.root();

	let query = $state('');
	const needle = $derived(query.trim().toLowerCase());
	const searching = $derived(needle.length > 0);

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
		data.items
			.filter((i) =>
				searching
					? `${i.name} ${i.description}`.toLowerCase().includes(needle)
					: i.folderId === data.currentFolderId
			)
			.sort((a, b) => a.name.localeCompare(b.name))
			.map((i) => ({
				id: i.id,
				name: i.name,
				href: paths.editor(i.id),
				badge: i.versionNo ? `v${i.versionNo}` : undefined,
				subtitle:
					(searching
						? [folderName(i.folderId), i.description].filter(Boolean).join(' · ')
						: i.description) || undefined,
				meta: [i.savedBy, formatDateTime(i.savedAt, getLocale())].filter(Boolean).join(' · ')
			}))
	);

	let newItemOpen = $state(false);
	let newFolderOpen = $state(false);

	const errorText = $derived(contentErrorMessage(kind, form));
</script>

<svelte:head><title>{nav.label} · Telstar1</title></svelte:head>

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
	title={currentFolder?.name ?? nav.label}
	description={currentFolder?.description}
>
	{#snippet actions()}
		{#if currentFolder}
			<FolderActions
				folder={currentFolder}
				folders={data.folders}
				rootLabel={text.root()}
				{folderHref}
			/>
		{/if}
	{/snippet}
</PageHeader>

<FolderBrowser
	{folders}
	{items}
	folderHref={(id: string) => folderHref(id)}
	itemIcon={nav.icon}
	bind:query
	searchPlaceholder={text.searchPlaceholder()}
	emptyText={searching ? text.searchEmpty() : m.dm_folder_empty()}
>
	{#snippet actions()}
		<Button size="sm" onclick={() => (newItemOpen = true)}>
			<Plus />
			{text.newItem()}
		</Button>
		<Button size="sm" variant="outline" onclick={() => (newFolderOpen = true)}>
			<FolderPlus />
			{m.folder_new()}
		</Button>
	{/snippet}
</FolderBrowser>

<Dialog.Root bind:open={newItemOpen}>
	<Dialog.Content>
		<form
			method="POST"
			action="?/createItem"
			use:enhance={() =>
				async ({ update }) =>
					await update({ navigate: false })}
			class="grid gap-4"
		>
			<Dialog.Header>
				<Dialog.Title>{text.newItem()}</Dialog.Title>
				<Dialog.Description>{text.newItemText()}</Dialog.Description>
			</Dialog.Header>
			<div class="grid gap-2">
				<Label for="item-name">{m.dm_field_model_name()}</Label>
				<Input id="item-name" name="name" required maxlength={120} autocomplete="off" />
			</div>
			<div class="grid gap-2">
				<Label for="item-description">{m.dm_field_description()}</Label>
				<Textarea id="item-description" name="description" rows={2} maxlength={2000} />
			</div>
			<div class="grid gap-2">
				<Label for="item-folder">{m.folder_label()}</Label>
				<FolderSelect
					id="item-folder"
					name="folderId"
					folders={data.folders}
					value={data.currentFolderId}
					rootLabel={text.root()}
				/>
			</div>
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (newItemOpen = false)}>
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
	parentName={currentFolder?.name ?? text.root()}
/>
