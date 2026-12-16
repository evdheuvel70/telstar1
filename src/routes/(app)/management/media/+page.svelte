<script lang="ts">
	import { enhance } from '$app/forms';
	import FileText from '@lucide/svelte/icons/file-text';
	import FolderPlus from '@lucide/svelte/icons/folder-plus';
	import Upload from '@lucide/svelte/icons/upload';
	import { sectionCrumbs } from '#lib/breadcrumbs.js';
	import {
		FolderActions,
		FolderBrowser,
		FolderSelect,
		NewFolderDialog,
		type BrowserFolder,
		type BrowserItem
	} from '#lib/components/folder-browser/index.js';
	import FileDrop from '#lib/components/media/file-drop.svelte';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { formatDateTime } from '#lib/data-models/messages.js';
	import { descendantIds, folderPath } from '#lib/folders.js';
	import {
		formatDimensions,
		formatFileSize,
		isPdf,
		mediaPaths,
		mediaTypeLabel,
		nameFromFileName
	} from '#lib/media/files.js';
	import { formatPdfPages, mediaErrorMessage } from '#lib/media/messages.js';
	import { findNavItem } from '#lib/navigation.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { PageProps } from './$types';

	/** Media library: folders and files (logos, signatures, letterhead images). */
	let { data, form }: PageProps = $props();

	const nav = findNavItem('/management/media')!;
	const folderHref = (id: string | null) => mediaPaths.list(id);

	const currentFolder = $derived(folderPath(data.folders, data.currentFolderId).at(-1) ?? null);
	const crumbs = $derived(
		sectionCrumbs({
			navHref: '/management/media',
			folderHref,
			folders: data.folders,
			folderId: currentFolder?.id ?? null
		})
	);

	/** Number of files in each folder including its subfolders. */
	const counts = $derived(
		Object.fromEntries(
			data.folders.map((f) => {
				const ids = descendantIds(data.folders, f.id);
				return [f.id, data.items.filter((i) => i.folderId && ids.has(i.folderId)).length];
			})
		)
	);
	const folderName = (id: string | null) =>
		id ? (data.folders.find((f) => f.id === id)?.name ?? '') : m.med_root_folder();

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
			.map((i) => {
				// "PNG · 1200 × 400 · 45 KB", "PDF · 2 pages · 210 × 297 mm · 45 KB"
				const pdf = isPdf(i.mimeType);
				const file = [
					mediaTypeLabel(i.mimeType),
					pdf ? formatPdfPages(i.meta) : formatDimensions(i.meta),
					formatFileSize(i.fileSize, getLocale())
				]
					.filter(Boolean)
					.join(' · ');
				return {
					id: i.id,
					name: i.name,
					href: mediaPaths.detail(i.id),
					badge: i.versionNo ? `v${i.versionNo}` : undefined,
					thumbnail: i.versionNo && !pdf ? mediaPaths.file(i.id, i.versionNo) : undefined,
					icon: pdf ? FileText : undefined,
					subtitle: [searching ? folderName(i.folderId) : '', i.description, file]
						.filter(Boolean)
						.join(' · '),
					meta: [i.savedBy, formatDateTime(i.savedAt, getLocale())].filter(Boolean).join(' · ')
				};
			})
	);

	let uploadOpen = $state(false);
	let newFolderOpen = $state(false);
	let uploadName = $state('');
	let uploading = $state(false);

	function openUpload() {
		uploadName = '';
		uploadOpen = true;
	}

	const pageError = $derived(form?.action === 'upload' ? '' : mediaErrorMessage(form));
	const uploadError = $derived(mediaErrorMessage(form, 'upload'));
</script>

<svelte:head><title>{nav.label()} · Telstar1</title></svelte:head>

{#if pageError}
	<div
		role="alert"
		class="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
	>
		{pageError}
	</div>
{/if}

<PageHeader
	{crumbs}
	title={currentFolder?.name ?? nav.label()}
	description={currentFolder?.description}
>
	{#snippet actions()}
		{#if currentFolder}
			<FolderActions
				folder={currentFolder}
				folders={data.folders}
				rootLabel={m.med_root_folder()}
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
	searchPlaceholder={m.med_search_placeholder()}
	emptyText={searching ? m.med_search_empty() : m.med_folder_empty()}
>
	{#snippet actions()}
		<Button size="sm" onclick={openUpload}>
			<Upload />
			{m.med_upload()}
		</Button>
		<Button size="sm" variant="outline" onclick={() => (newFolderOpen = true)}>
			<FolderPlus />
			{m.folder_new()}
		</Button>
	{/snippet}
</FolderBrowser>

<Dialog.Root bind:open={uploadOpen}>
	<Dialog.Content>
		<form
			method="POST"
			action="?/upload"
			enctype="multipart/form-data"
			use:enhance={() => {
				uploading = true;
				return async ({ result, update }) => {
					await update({ navigate: false, reset: false });
					uploading = false;
					if (result.type === 'success') uploadOpen = false;
				};
			}}
			class="grid gap-4"
		>
			<Dialog.Header>
				<Dialog.Title>{m.med_upload_title()}</Dialog.Title>
			</Dialog.Header>
			<div class="grid gap-2">
				<Label for="upload-file">{m.med_file()}</Label>
				<FileDrop
					id="upload-file"
					onchoose={(file: File) => {
						if (!uploadName.trim()) uploadName = nameFromFileName(file.name);
					}}
				/>
			</div>
			<div class="grid gap-2">
				<Label for="upload-name">{m.dm_field_model_name()}</Label>
				<Input
					id="upload-name"
					name="name"
					bind:value={uploadName}
					required
					maxlength={120}
					autocomplete="off"
				/>
			</div>
			<div class="grid gap-2">
				<Label for="upload-description">{m.dm_field_description()}</Label>
				<Textarea id="upload-description" name="description" rows={2} maxlength={2000} />
			</div>
			<div class="grid gap-2">
				<Label for="upload-folder">{m.folder_label()}</Label>
				<FolderSelect
					id="upload-folder"
					name="folderId"
					folders={data.folders}
					value={data.currentFolderId}
					rootLabel={m.med_root_folder()}
				/>
			</div>
			{#if uploadError}<p role="alert" class="text-sm text-destructive">{uploadError}</p>{/if}
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (uploadOpen = false)}>
					{m.common_cancel()}
				</Button>
				<Button type="submit" disabled={uploading}>
					<Upload />
					{m.med_upload()}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<NewFolderDialog
	bind:open={newFolderOpen}
	parentId={data.currentFolderId}
	parentName={currentFolder?.name ?? m.med_root_folder()}
/>
