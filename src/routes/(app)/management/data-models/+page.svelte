<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import Database from '@lucide/svelte/icons/database';
	import FolderPlus from '@lucide/svelte/icons/folder-plus';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import FolderInput from '@lucide/svelte/icons/folder-input';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Plus from '@lucide/svelte/icons/plus';
	import {
		FolderBrowser,
		type BrowserFolder,
		type BrowserItem
	} from '#lib/components/folder-browser/index.js';
	import { PageHeader, type Crumb } from '#lib/components/page-header/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { NativeSelect } from '#lib/components/ui/native-select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { formatDateTime, formErrorMessage } from '#lib/data-models/messages.js';
	import { buildFolderTree, descendantIds, flattenFolderTree, folderPath } from '#lib/folders.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { dataModelPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const folderHref = (id: string | null) => dataModelPaths.list(id);

	const flatFolders = $derived(flattenFolderTree(buildFolderTree(data.folders)));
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

	// Parent levels only; the current level is the page title.
	const crumbs: Crumb[] = $derived(
		currentFolder
			? [
					{ label: m.nav_section_management() },
					{ label: m.nav_data_models(), href: folderHref(null) },
					...path.slice(0, -1).map((f) => ({ label: f.name, href: folderHref(f.id) }))
				]
			: [{ label: m.nav_section_management() }]
	);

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
	let editFolderOpen = $state(false);
	let moveFolderOpen = $state(false);
	let deleteFolderOpen = $state(false);

	// Folders the current folder may move into: not itself or anything below it.
	const moveTargets = $derived(
		currentFolder
			? flatFolders.filter((f) => !descendantIds(data.folders, currentFolder.id).has(f.id))
			: []
	);

	const errorText = $derived(formErrorMessage(form));

	// The forms post to "?/action", which drops "?folder=…" from the URL. SvelteKit 3's enhance
	// navigates to the action URL after a submit by default, which would jump to the root, so
	// every form here passes navigate: false to stay in the current folder.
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
			<Tooltip.Root>
				<Tooltip.Trigger onclick={() => (editFolderOpen = true)}>
					{#snippet child({ props })}
						<Button variant="outline" size="icon" aria-label={m.folder_edit()} {...props}>
							<Pencil />
						</Button>
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content>{m.folder_edit()}</Tooltip.Content>
			</Tooltip.Root>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button
							variant="outline"
							size="icon"
							aria-label={m.common_more_actions()}
							title={m.common_more_actions()}
							{...props}
						>
							<EllipsisVertical />
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" class="min-w-48">
					<DropdownMenu.Item onSelect={() => (moveFolderOpen = true)}>
						<FolderInput />
						{m.folder_move_menu()}
					</DropdownMenu.Item>
					<DropdownMenu.Separator />
					<DropdownMenu.Item variant="destructive" onSelect={() => (deleteFolderOpen = true)}>
						<Trash2 />
						{m.folder_delete_menu()}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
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
				<NativeSelect id="model-folder" name="folderId" value={data.currentFolderId ?? ''}>
					<option value="">{m.dm_root_folder()}</option>
					{#each flatFolders as f (f.id)}
						<option value={f.id}>{'  '.repeat(f.depth)}{f.name}</option>
					{/each}
				</NativeSelect>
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

<!-- New folder -->
<Dialog.Root bind:open={newFolderOpen}>
	<Dialog.Content>
		<form
			method="POST"
			action="?/createFolder"
			use:enhance={() =>
				async ({ update }) => {
					await update({ navigate: false });
					newFolderOpen = false;
				}}
			class="grid gap-4"
		>
			<Dialog.Header>
				<Dialog.Title>{m.folder_new()}</Dialog.Title>
				<Dialog.Description>
					{m.folder_new_text({ parent: currentFolder?.name ?? m.dm_root_folder() })}
				</Dialog.Description>
			</Dialog.Header>
			<input type="hidden" name="parentId" value={data.currentFolderId ?? ''} />
			<div class="grid gap-2">
				<Label for="folder-name">{m.folder_name()}</Label>
				<Input id="folder-name" name="name" required maxlength={120} autocomplete="off" />
			</div>
			<div class="grid gap-2">
				<Label for="folder-description">{m.dm_field_description()}</Label>
				<Textarea id="folder-description" name="description" rows={2} maxlength={2000} />
			</div>
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (newFolderOpen = false)}>
					{m.common_cancel()}
				</Button>
				<Button type="submit">{m.common_create()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<!-- Folder actions: Edit (pencil), Move and Delete (menu). Not shown at the root. -->
{#if currentFolder}
	<Dialog.Root bind:open={editFolderOpen}>
		<Dialog.Content>
			<form
				method="POST"
				action="?/renameFolder"
				use:enhance={() =>
					async ({ result, update }) => {
						await update({ reset: false, navigate: false });
						if (result.type === 'success') editFolderOpen = false;
					}}
				class="grid gap-4"
			>
				<Dialog.Header>
					<Dialog.Title>{m.folder_edit()}</Dialog.Title>
					<Dialog.Description>{m.folder_edit_text()}</Dialog.Description>
				</Dialog.Header>
				<input type="hidden" name="id" value={currentFolder.id} />
				<div class="grid gap-2">
					<Label for="rename-folder">{m.folder_name()}</Label>
					<Input
						id="rename-folder"
						name="name"
						value={currentFolder.name}
						required
						maxlength={120}
						autocomplete="off"
					/>
				</div>
				<div class="grid gap-2">
					<Label for="folder-edit-description">{m.dm_field_description()}</Label>
					<Textarea
						id="folder-edit-description"
						name="description"
						value={currentFolder.description}
						rows={2}
						maxlength={2000}
					/>
				</div>
				<Dialog.Footer>
					<Button variant="outline" onclick={() => (editFolderOpen = false)}>
						{m.common_cancel()}
					</Button>
					<Button type="submit">{m.common_save()}</Button>
				</Dialog.Footer>
			</form>
		</Dialog.Content>
	</Dialog.Root>

	<Dialog.Root bind:open={moveFolderOpen}>
		<Dialog.Content>
			<Dialog.Header>
				<Dialog.Title>{m.folder_move_title({ name: currentFolder.name })}</Dialog.Title>
			</Dialog.Header>
			<form
				method="POST"
				action="?/moveFolder"
				use:enhance={() =>
					async ({ update }) => {
						await update({ reset: false, navigate: false });
						moveFolderOpen = false;
					}}
				class="grid gap-2"
			>
				<input type="hidden" name="id" value={currentFolder.id} />
				<Label for="move-folder">{m.folder_parent()}</Label>
				<div class="flex gap-2">
					<NativeSelect id="move-folder" name="parentId" value={currentFolder.parent_id ?? ''}>
						<option value="">{m.dm_root_folder()}</option>
						{#each moveTargets as f (f.id)}
							<option value={f.id}>{'  '.repeat(f.depth)}{f.name}</option>
						{/each}
					</NativeSelect>
					<Button type="submit" variant="secondary">{m.folder_move()}</Button>
				</div>
			</form>
		</Dialog.Content>
	</Dialog.Root>

	<Dialog.Root bind:open={deleteFolderOpen}>
		<Dialog.Content>
			<Dialog.Header>
				<Dialog.Title>{m.folder_delete_title({ name: currentFolder.name })}</Dialog.Title>
				<Dialog.Description>{m.folder_delete_text()}</Dialog.Description>
			</Dialog.Header>
			<form
				method="POST"
				action="?/deleteFolder"
				use:enhance={() =>
					async ({ result, update }) => {
						deleteFolderOpen = false;
						if (result.type === 'success') {
							const parent = currentFolder?.parent_id ?? null;
							await goto(folderHref(parent), { invalidateAll: true });
						} else await update({ navigate: false });
					}}
				class="grid gap-4"
			>
				<input type="hidden" name="id" value={currentFolder.id} />
				<Dialog.Footer>
					<Button variant="outline" onclick={() => (deleteFolderOpen = false)}>
						{m.common_cancel()}
					</Button>
					<Button type="submit" variant="destructive">{m.common_delete()}</Button>
				</Dialog.Footer>
			</form>
		</Dialog.Content>
	</Dialog.Root>
{/if}
