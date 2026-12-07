<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import Database from '@lucide/svelte/icons/database';
	import Folder from '@lucide/svelte/icons/folder';
	import FolderPlus from '@lucide/svelte/icons/folder-plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import FolderTree from '#lib/components/folder-tree.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { NativeSelect } from '#lib/components/ui/native-select/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { formatDateTime, formErrorMessage } from '#lib/data-models/messages.js';
	import { buildFolderTree, descendantIds, flattenFolderTree, folderPath } from '#lib/folders.js';
	import { m } from '#lib/paraglide/messages.js';
	import { dataModelPaths } from '#lib/paths.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const folderHref = (id: string | null) => dataModelPaths.list(id);
	const modelHref = (id: string) => dataModelPaths.editor(id);

	const tree = $derived(buildFolderTree(data.folders));
	const flatFolders = $derived(flattenFolderTree(tree));
	const path = $derived(folderPath(data.folders, data.currentFolderId));
	const currentFolder = $derived(path.at(-1) ?? null);
	const openIds = $derived(new Set(path.map((f) => f.id)));
	const subfolders = $derived(
		data.folders
			.filter((f) => f.parent_id === data.currentFolderId)
			.sort((a, b) => a.name.localeCompare(b.name))
	);

	/** Number of models in each folder including its subfolders. */
	const counts = $derived(
		Object.fromEntries(
			data.folders.map((f) => {
				const ids = descendantIds(data.folders, f.id);
				return [f.id, data.models.filter((md) => md.folderId && ids.has(md.folderId)).length];
			})
		)
	);

	let query = $state('');
	const searching = $derived(query.trim().length > 0);
	const visibleModels = $derived(
		searching
			? data.models.filter((md) =>
					`${md.name} ${md.description}`.toLowerCase().includes(query.trim().toLowerCase())
				)
			: data.models.filter((md) => md.folderId === data.currentFolderId)
	);
	const folderName = (id: string | null) =>
		id ? (data.folders.find((f) => f.id === id)?.name ?? '') : m.dm_root_folder();

	let newModelOpen = $state(false);
	let newFolderOpen = $state(false);
	let editFolderOpen = $state(false);

	// Folders the current folder may move into: not itself or anything below it.
	const moveTargets = $derived(
		currentFolder
			? flatFolders.filter((f) => !descendantIds(data.folders, currentFolder.id).has(f.id))
			: []
	);

	const errorText = $derived(formErrorMessage(form));
</script>

<svelte:head><title>{m.nav_data_models()} · Telstar1</title></svelte:head>

<div class="flex flex-wrap items-center gap-3">
	<Database class="size-6 text-muted-foreground" />
	<h1 class="text-2xl font-semibold tracking-tight">{m.nav_data_models()}</h1>
	<div class="ml-auto flex gap-2">
		<Button variant="outline" onclick={() => (newFolderOpen = true)}>
			<FolderPlus />
			{m.folder_new()}
		</Button>
		<Button onclick={() => (newModelOpen = true)}>
			<Plus />
			{m.dm_new()}
		</Button>
	</div>
</div>
<p class="max-w-3xl text-sm text-muted-foreground">{m.dm_intro()}</p>

{#if errorText}
	<div
		role="alert"
		class="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
	>
		{errorText}
	</div>
{/if}

<div class="grid gap-4 lg:grid-cols-[16rem_1fr]">
	<Card.Root class="h-fit py-3">
		<Card.Content class="px-2">
			<nav aria-label={m.folder_tree_label()}>
				<a
					href={folderHref(null)}
					class="mb-0.5 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent {data.currentFolderId ===
					null
						? 'bg-accent font-medium'
						: ''}"
				>
					<Database class="size-4 text-muted-foreground" />
					{m.dm_root_folder()}
				</a>
				<FolderTree
					nodes={tree}
					currentId={data.currentFolderId}
					{openIds}
					hrefFor={folderHref}
					{counts}
				/>
			</nav>
		</Card.Content>
	</Card.Root>

	<div class="grid min-w-0 content-start gap-3">
		<div class="flex flex-wrap items-center gap-2">
			<nav
				aria-label={m.folder_breadcrumb_label()}
				class="flex flex-wrap items-center gap-1 text-sm"
			>
				<a href={folderHref(null)} class="text-muted-foreground hover:text-foreground">
					{m.dm_root_folder()}
				</a>
				{#each path as f (f.id)}
					<span class="text-muted-foreground">/</span>
					<a
						href={folderHref(f.id)}
						class="hover:text-foreground {f.id === data.currentFolderId
							? 'font-medium'
							: 'text-muted-foreground'}"
					>
						{f.name}
					</a>
				{/each}
			</nav>
			{#if currentFolder}
				<Button variant="ghost" size="sm" onclick={() => (editFolderOpen = true)}>
					<Pencil />
					{m.folder_edit()}
				</Button>
			{/if}
			<div class="relative ml-auto w-full sm:w-64">
				<Search
					class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
				/>
				<Input
					type="search"
					bind:value={query}
					placeholder={m.dm_search_placeholder()}
					aria-label={m.dm_search_placeholder()}
					class="pl-8"
				/>
			</div>
		</div>

		<Card.Root class="py-0">
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<Table.Head class="pl-4">{m.dm_col_name()}</Table.Head>
						{#if searching}<Table.Head>{m.dm_col_folder()}</Table.Head>{/if}
						<Table.Head class="text-right">{m.dm_col_fields()}</Table.Head>
						<Table.Head>{m.dm_col_version()}</Table.Head>
						<Table.Head class="pr-4">{m.dm_col_templates()}</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#if !searching}
						{#each subfolders as f (f.id)}
							<Table.Row>
								<Table.Cell class="pl-4" colspan={4}>
									<a
										href={folderHref(f.id)}
										class="flex items-center gap-2 font-medium hover:underline"
									>
										<Folder class="size-4 text-muted-foreground" />
										{f.name}
										<span class="text-xs font-normal text-muted-foreground">
											{m.folder_item_count({ count: counts[f.id] ?? 0 })}
										</span>
									</a>
								</Table.Cell>
							</Table.Row>
						{/each}
					{/if}
					{#each visibleModels as model (model.id)}
						<Table.Row>
							<Table.Cell class="max-w-md pl-4 whitespace-normal">
								<a href={modelHref(model.id)} class="font-medium hover:underline">{model.name}</a>
								{#if model.description}
									<div class="line-clamp-1 text-xs text-muted-foreground">{model.description}</div>
								{/if}
							</Table.Cell>
							{#if searching}
								<Table.Cell class="text-muted-foreground">{folderName(model.folderId)}</Table.Cell>
							{/if}
							<Table.Cell class="text-right tabular-nums">{model.fieldCount}</Table.Cell>
							<Table.Cell>
								{#if model.versionNo}
									<Badge variant="secondary">v{model.versionNo}</Badge>
								{/if}
								<span class="ml-1 text-xs text-muted-foreground">
									{formatDateTime(model.savedAt, getLocale())}{model.savedBy
										? ` · ${model.savedBy}`
										: ''}
								</span>
							</Table.Cell>
							<Table.Cell class="pr-4 text-muted-foreground">
								{model.templateCount
									? m.dm_used_by_templates({ count: model.templateCount })
									: m.dm_not_used()}
							</Table.Cell>
						</Table.Row>
					{/each}
					{#if visibleModels.length === 0 && (searching || subfolders.length === 0)}
						<Table.Row>
							<Table.Cell colspan={5} class="py-10 text-center text-muted-foreground">
								{searching ? m.dm_search_empty() : m.dm_folder_empty()}
							</Table.Cell>
						</Table.Row>
					{/if}
				</Table.Body>
			</Table.Root>
		</Card.Root>
	</div>
</div>

<!-- New data model -->
<Dialog.Root bind:open={newModelOpen}>
	<Dialog.Content>
		<form method="POST" action="?/createModel" use:enhance class="grid gap-4">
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
					await update();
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
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (newFolderOpen = false)}>
					{m.common_cancel()}
				</Button>
				<Button type="submit">{m.common_create()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<!-- Edit folder: rename, move, delete -->
{#if currentFolder}
	<Dialog.Root bind:open={editFolderOpen}>
		<Dialog.Content>
			<Dialog.Header>
				<Dialog.Title>{m.folder_edit()}</Dialog.Title>
			</Dialog.Header>
			<form
				method="POST"
				action="?/renameFolder"
				use:enhance={() =>
					async ({ update }) => {
						await update({ reset: false });
						editFolderOpen = false;
					}}
				class="grid gap-2"
			>
				<input type="hidden" name="id" value={currentFolder.id} />
				<Label for="rename-folder">{m.folder_name()}</Label>
				<div class="flex gap-2">
					<Input
						id="rename-folder"
						name="name"
						value={currentFolder.name}
						required
						maxlength={120}
					/>
					<Button type="submit" variant="secondary">{m.common_save()}</Button>
				</div>
			</form>
			<form
				method="POST"
				action="?/moveFolder"
				use:enhance={() =>
					async ({ update }) => {
						await update({ reset: false });
						editFolderOpen = false;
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
			<form
				method="POST"
				action="?/deleteFolder"
				use:enhance={() =>
					async ({ result, update }) => {
						editFolderOpen = false;
						if (result.type === 'success') {
							const parent = currentFolder?.parent_id ?? null;
							await goto(folderHref(parent), { invalidateAll: true });
						} else await update();
					}}
				class="mt-2 flex items-center justify-between gap-4 border-t pt-4"
			>
				<input type="hidden" name="id" value={currentFolder.id} />
				<p class="text-sm text-muted-foreground">{m.folder_delete_text()}</p>
				<Button type="submit" variant="destructive">{m.common_delete()}</Button>
			</form>
		</Dialog.Content>
	</Dialog.Root>
{/if}
