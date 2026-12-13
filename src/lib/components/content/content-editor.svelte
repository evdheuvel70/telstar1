<script lang="ts">
	import { enhance } from '$app/forms';
	import { beforeNavigate, invalidateAll } from '$app/navigation';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import FolderInput from '@lucide/svelte/icons/folder-input';
	import History from '@lucide/svelte/icons/history';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Save from '@lucide/svelte/icons/save';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { FolderSelect } from '#lib/components/folder-browser/index.js';
	import { PageHeader, VersionBadge } from '#lib/components/page-header/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { contentKinds, contentNav, contentPaths, type ContentKind } from '#lib/content/kinds.js';
	import { contentErrorMessage } from '#lib/content/messages.js';
	import { formatDateTime } from '#lib/data-models/messages.js';
	import type { FolderRow } from '#lib/folders.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { contentCrumbs } from './crumbs.js';

	/**
	 * Editor for one template, style or snippet. The content is HTML or CSS in a plain text area
	 * for now; a source editor replaces it later. Saving creates a new version with a note.
	 */
	type Props = {
		kind: ContentKind;
		data: {
			item: { id: string; name: string; description: string; folderId: string | null };
			version: { versionNo: number; body: string; createdAt: string };
			folders: FolderRow[];
		};
		form: unknown;
	};
	let { kind, data, form }: Props = $props();

	const config = $derived(contentKinds[kind]);
	const text = $derived(config.text);
	const nav = $derived(contentNav(kind));
	const paths = $derived(contentPaths(kind));
	const historyHref = $derived(paths.history(data.item.id));

	// [icon] Section / …folders / item name.
	const crumbs = $derived([
		...contentCrumbs(kind, data.folders, data.item.folderId),
		{ label: data.item.name }
	]);

	// The content being edited. Reset whenever a (new) saved version is loaded.
	const initial = () => ({ body: data.version.body, no: data.version.versionNo });
	let body = $state(initial().body);
	let loadedVersion = $state(initial().no);
	$effect.pre(() => {
		if (data.version.versionNo !== loadedVersion) {
			body = data.version.body;
			loadedVersion = data.version.versionNo;
		}
	});
	const dirty = $derived(body !== data.version.body);

	let saveOpen = $state(false);
	let saveNote = $state('');
	let detailsOpen = $state(false);
	let moveOpen = $state(false);
	let deleteOpen = $state(false);
	let saving = $state(false);

	const f = $derived(form as { action?: string; savedVersionNo?: number } | null);
	const savedVersionNo = $derived(
		f?.action === 'save' && typeof f.savedVersionNo === 'number' ? f.savedVersionNo : null
	);
	const saveError = $derived(contentErrorMessage(kind, form, 'save'));
	const moveError = $derived(contentErrorMessage(kind, form, 'move'));
	const detailsError = $derived(contentErrorMessage(kind, form, 'details'));
	const deleteError = $derived(contentErrorMessage(kind, form, 'delete'));

	/** Tab inserts a tab instead of leaving the text area; Ctrl/Cmd+S opens Save version. */
	function onKeydown(event: KeyboardEvent) {
		const area = event.currentTarget as HTMLTextAreaElement;
		if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
			event.preventDefault();
			area.setRangeText('\t', area.selectionStart, area.selectionEnd, 'end');
			body = area.value;
		} else if (event.key === 's' && (event.ctrlKey || event.metaKey)) {
			event.preventDefault();
			if (dirty) saveOpen = true;
		}
	}

	beforeNavigate(({ cancel, willUnload, type }) => {
		if (!dirty || saving) return;
		if (willUnload || type === 'leave') {
			cancel(); // Browser shows its own "leave site?" prompt.
			return;
		}
		if (!confirm(m.dm_unsaved_confirm())) cancel();
	});
</script>

<svelte:head><title>{data.item.name} · {nav.label} · Telstar1</title></svelte:head>

<div class="flex flex-col gap-4">
	<PageHeader {crumbs} title={data.item.name} description={data.item.description}>
		{#snippet badges()}
			<VersionBadge version={data.version.versionNo} href={historyHref} />
			{#if dirty}
				<Badge variant="outline" class="border-amber-500 text-amber-700 dark:text-amber-400">
					{m.dm_unsaved()}
				</Badge>
			{/if}
		{/snippet}
		{#snippet actions()}
			<Button onclick={() => (saveOpen = true)} disabled={!dirty}>
				<Save />
				{m.dm_save_version()}
			</Button>
			<Button
				variant="outline"
				size="icon"
				onclick={() => (detailsOpen = true)}
				aria-label={m.dm_edit_details()}
				title={m.dm_edit_details()}
			>
				<Pencil />
			</Button>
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
					<DropdownMenu.Item>
						{#snippet child({ props })}
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
							<a href={historyHref} {...props}>
								<History />
								{m.dm_view_history()}
							</a>
						{/snippet}
					</DropdownMenu.Item>
					<DropdownMenu.Item onSelect={() => (moveOpen = true)}>
						<FolderInput />
						{text.moveMenu()}
					</DropdownMenu.Item>
					<DropdownMenu.Separator />
					<DropdownMenu.Item variant="destructive" onSelect={() => (deleteOpen = true)}>
						<Trash2 />
						{text.deleteMenu()}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		{/snippet}
	</PageHeader>

	{#if savedVersionNo !== null && !dirty}
		<div
			role="status"
			class="rounded-md border border-emerald-600/30 bg-emerald-600/5 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300"
		>
			{m.dm_saved_message({ version: savedVersionNo })}
		</div>
	{/if}

	<Card.Root class="gap-0 py-0">
		<div class="flex items-center justify-between gap-3 border-b px-4 py-2">
			<Label for="content-body" class="text-sm font-medium">
				{config.language === 'css' ? m.content_body_css() : m.content_body_html()}
			</Label>
			<span class="text-xs text-muted-foreground">
				{m.content_version_saved({
					version: data.version.versionNo,
					date: formatDateTime(data.version.createdAt, getLocale())
				})}
			</span>
		</div>
		<textarea
			id="content-body"
			bind:value={body}
			onkeydown={onKeydown}
			spellcheck="false"
			autocapitalize="off"
			autocomplete="off"
			wrap="off"
			placeholder={config.language === 'css'
				? m.content_body_placeholder_css()
				: m.content_body_placeholder_html()}
			class="min-h-[60vh] w-full resize-y bg-transparent px-4 py-3 font-mono text-sm leading-relaxed [tab-size:2] outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
		></textarea>
	</Card.Root>
	<p class="text-xs text-muted-foreground">{m.content_editor_hint()}</p>
</div>

<!-- Save as new version -->
<Dialog.Root bind:open={saveOpen}>
	<Dialog.Content class="sm:max-w-xl">
		<form
			method="POST"
			action="?/save"
			class="grid gap-4"
			use:enhance={() => {
				saving = true;
				return async ({ result, update }) => {
					await update({ reset: false, invalidateAll: false });
					if (result.type === 'success') {
						await invalidateAll();
						body = data.version.body;
						loadedVersion = data.version.versionNo;
						saveNote = '';
						saveOpen = false;
					}
					saving = false;
				};
			}}
		>
			<Dialog.Header>
				<Dialog.Title>{m.dm_save_title({ version: data.version.versionNo + 1 })}</Dialog.Title>
				<Dialog.Description>{m.dm_save_text()}</Dialog.Description>
			</Dialog.Header>
			<div class="grid gap-2">
				<Label for="save-note">{m.dm_change_note()}</Label>
				<Textarea
					id="save-note"
					name="note"
					bind:value={saveNote}
					rows={3}
					maxlength={500}
					placeholder={m.dm_change_note_placeholder()}
				/>
			</div>
			<input type="hidden" name="body" value={body} />
			<input type="hidden" name="baseVersionNo" value={data.version.versionNo} />
			{#if saveError}
				<p role="alert" class="text-sm text-destructive">{saveError}</p>
			{/if}
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (saveOpen = false)}>{m.common_cancel()}</Button>
				<Button type="submit" disabled={saving}>{m.dm_save_version()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<!-- Move to another folder -->
<Dialog.Root bind:open={moveOpen}>
	<Dialog.Content>
		<form
			method="POST"
			action="?/move"
			class="grid gap-4"
			use:enhance={() =>
				async ({ result, update }) => {
					await update({ reset: false, navigate: false });
					if (result.type === 'success') moveOpen = false;
				}}
		>
			<Dialog.Header>
				<Dialog.Title>{m.dm_move_title({ name: data.item.name })}</Dialog.Title>
				<Dialog.Description>{text.moveText()}</Dialog.Description>
			</Dialog.Header>
			<div class="grid gap-2">
				<Label for="move-item-folder">{m.folder_label()}</Label>
				<FolderSelect
					id="move-item-folder"
					name="folderId"
					folders={data.folders}
					value={data.item.folderId}
					rootLabel={text.root()}
				/>
			</div>
			{#if moveError}<p role="alert" class="text-sm text-destructive">{moveError}</p>{/if}
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (moveOpen = false)}>{m.common_cancel()}</Button>
				<Button type="submit">{m.folder_move()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<!-- Details: name, description, folder -->
<Dialog.Root bind:open={detailsOpen}>
	<Dialog.Content>
		<form
			method="POST"
			action="?/details"
			class="grid gap-4"
			use:enhance={() =>
				async ({ result, update }) => {
					await update({ reset: false, navigate: false });
					if (result.type === 'success') detailsOpen = false;
				}}
		>
			<Dialog.Header>
				<Dialog.Title>{m.dm_details()}</Dialog.Title>
				<Dialog.Description>{m.dm_details_text()}</Dialog.Description>
			</Dialog.Header>
			<div class="grid gap-2">
				<Label for="details-name">{m.dm_field_model_name()}</Label>
				<Input id="details-name" name="name" value={data.item.name} required maxlength={120} />
			</div>
			<div class="grid gap-2">
				<Label for="details-description">{m.dm_field_description()}</Label>
				<Textarea
					id="details-description"
					name="description"
					value={data.item.description}
					rows={2}
					maxlength={2000}
				/>
			</div>
			<div class="grid gap-2">
				<Label for="details-folder">{m.folder_label()}</Label>
				<FolderSelect
					id="details-folder"
					name="folderId"
					folders={data.folders}
					value={data.item.folderId}
					rootLabel={text.root()}
				/>
			</div>
			{#if detailsError}<p role="alert" class="text-sm text-destructive">{detailsError}</p>{/if}
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (detailsOpen = false)}>
					{m.common_cancel()}
				</Button>
				<Button type="submit">{m.common_save()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={deleteOpen}>
	<Dialog.Content>
		<form
			method="POST"
			action="?/delete"
			class="grid gap-4"
			use:enhance={() => {
				saving = true; // Skip the unsaved-changes prompt when leaving after delete.
				return async ({ update }) => {
					await update();
					saving = false;
				};
			}}
		>
			<Dialog.Header>
				<Dialog.Title>{m.dm_delete_title({ name: data.item.name })}</Dialog.Title>
				<Dialog.Description>{text.deleteText()}</Dialog.Description>
			</Dialog.Header>
			{#if deleteError}<p role="alert" class="text-sm text-destructive">{deleteError}</p>{/if}
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (deleteOpen = false)}>{m.common_cancel()}</Button>
				<Button type="submit" variant="destructive">{m.common_delete()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
