<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import FolderInput from '@lucide/svelte/icons/folder-input';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import type { FolderRow } from '#lib/folders.js';
	import { m } from '#lib/paraglide/messages.js';
	import FolderSelect from './folder-select.svelte';

	/**
	 * Header actions for the folder being viewed: a pencil (edit name and description) and a
	 * three-dot menu with Move folder... and Delete folder.... Posts to the page's renameFolder,
	 * moveFolder and deleteFolder actions (see server/folders.ts). Not used at the section root.
	 */
	type Props = {
		folder: FolderRow & { description: string };
		/** All folders of the section, for the Move dialog. */
		folders: FolderRow[];
		rootLabel: string;
		folderHref: (id: string | null) => string;
	};
	let { folder, folders, rootLabel, folderHref }: Props = $props();

	let editOpen = $state(false);
	let moveOpen = $state(false);
	let deleteOpen = $state(false);
</script>

<Tooltip.Root>
	<Tooltip.Trigger onclick={() => (editOpen = true)}>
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
		<DropdownMenu.Item onSelect={() => (moveOpen = true)}>
			<FolderInput />
			{m.folder_move_menu()}
		</DropdownMenu.Item>
		<DropdownMenu.Separator />
		<DropdownMenu.Item variant="destructive" onSelect={() => (deleteOpen = true)}>
			<Trash2 />
			{m.folder_delete_menu()}
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>

<!-- The forms post to "?/action", which drops "?folder=…" from the URL; navigate: false keeps it. -->
<Dialog.Root bind:open={editOpen}>
	<Dialog.Content>
		<form
			method="POST"
			action="?/renameFolder"
			use:enhance={() =>
				async ({ result, update }) => {
					await update({ reset: false, navigate: false });
					if (result.type === 'success') editOpen = false;
				}}
			class="grid gap-4"
		>
			<Dialog.Header>
				<Dialog.Title>{m.folder_edit()}</Dialog.Title>
				<Dialog.Description>{m.folder_edit_text()}</Dialog.Description>
			</Dialog.Header>
			<input type="hidden" name="id" value={folder.id} />
			<div class="grid gap-2">
				<Label for="rename-folder">{m.folder_name()}</Label>
				<Input
					id="rename-folder"
					name="name"
					value={folder.name}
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
					value={folder.description}
					rows={2}
					maxlength={2000}
				/>
			</div>
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (editOpen = false)}>{m.common_cancel()}</Button>
				<Button type="submit">{m.common_save()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={moveOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{m.folder_move_title({ name: folder.name })}</Dialog.Title>
		</Dialog.Header>
		<form
			method="POST"
			action="?/moveFolder"
			use:enhance={() =>
				async ({ update }) => {
					await update({ reset: false, navigate: false });
					moveOpen = false;
				}}
			class="grid gap-2"
		>
			<input type="hidden" name="id" value={folder.id} />
			<Label for="move-folder">{m.folder_parent()}</Label>
			<div class="flex gap-2">
				<FolderSelect
					id="move-folder"
					name="parentId"
					{folders}
					value={folder.parent_id}
					{rootLabel}
					excludeId={folder.id}
				/>
				<Button type="submit" variant="secondary">{m.folder_move()}</Button>
			</div>
		</form>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={deleteOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{m.folder_delete_title({ name: folder.name })}</Dialog.Title>
			<Dialog.Description>{m.folder_delete_text()}</Dialog.Description>
		</Dialog.Header>
		<form
			method="POST"
			action="?/deleteFolder"
			use:enhance={() =>
				async ({ result, update }) => {
					deleteOpen = false;
					if (result.type === 'success') {
						await goto(folderHref(folder.parent_id), { invalidateAll: true });
					} else await update({ navigate: false });
				}}
			class="grid gap-4"
		>
			<input type="hidden" name="id" value={folder.id} />
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (deleteOpen = false)}>{m.common_cancel()}</Button>
				<Button type="submit" variant="destructive">{m.common_delete()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
