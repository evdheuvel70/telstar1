<script lang="ts">
	import { enhance } from '$app/forms';
	import Download from '@lucide/svelte/icons/download';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import FolderInput from '@lucide/svelte/icons/folder-input';
	import Pencil from '@lucide/svelte/icons/pencil';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { sectionCrumbs } from '#lib/breadcrumbs.js';
	import { FolderSelect } from '#lib/components/folder-browser/index.js';
	import FileDrop from '#lib/components/media/file-drop.svelte';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { formatDateTime } from '#lib/data-models/messages.js';
	import {
		formatDimensions,
		formatFileSize,
		isPdf,
		mediaPaths,
		mediaTypeLabel,
		pdfMeta
	} from '#lib/media/files.js';
	import { mediaErrorMessage } from '#lib/media/messages.js';
	import { findNavItem } from '#lib/navigation.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { PageProps } from './$types';

	/** One media file: preview, file details, replace, move and delete. */
	let { data, form }: PageProps = $props();

	const nav = findNavItem('/management/media')!;
	const crumbs = $derived([
		...sectionCrumbs({
			navHref: '/management/media',
			folderHref: mediaPaths.list,
			folders: data.folders,
			folderId: data.item.folderId
		}),
		{ label: data.item.name }
	]);

	const fileUrl = $derived(mediaPaths.file(data.item.id, data.version.versionNo));
	const dimensions = $derived(formatDimensions(data.version.meta));
	const pdf = $derived(isPdf(data.version.mimeType));
	const pdfInfo = $derived(pdf ? pdfMeta(data.version.meta) : null);
	const mm = (n: number) => n.toLocaleString(getLocale(), { maximumFractionDigits: 1 });
	const info = $derived(
		[
			[m.med_info_file_name(), data.version.fileName],
			[m.med_info_type(), mediaTypeLabel(data.version.mimeType)],
			dimensions ? [m.med_info_dimensions(), m.med_info_dimensions_value({ dimensions })] : null,
			pdfInfo ? [m.med_info_pages(), String(pdfInfo.pages)] : null,
			pdfInfo
				? [
						m.med_info_page_size(),
						m.med_pdf_size({ width: mm(pdfInfo.widthMm), height: mm(pdfInfo.heightMm) })
					]
				: null,
			pdfInfo?.trimWidthMm && pdfInfo.trimHeightMm
				? [
						m.med_info_trim_size(),
						m.med_pdf_size({ width: mm(pdfInfo.trimWidthMm), height: mm(pdfInfo.trimHeightMm) })
					]
				: null,
			[m.med_info_size(), formatFileSize(data.version.fileSize, getLocale())],
			[m.med_info_version(), `v${data.version.versionNo}`],
			[
				m.med_info_uploaded(),
				[data.version.createdBy, formatDateTime(data.version.createdAt, getLocale())]
					.filter(Boolean)
					.join(' · ')
			]
		].filter((row): row is string[] => row !== null)
	);

	let replaceOpen = $state(false);
	let detailsOpen = $state(false);
	let moveOpen = $state(false);
	let deleteOpen = $state(false);
	let busy = $state(false);

	const replaceError = $derived(mediaErrorMessage(form, 'replace'));
	const detailsError = $derived(mediaErrorMessage(form, 'details'));
	const moveError = $derived(mediaErrorMessage(form, 'move'));
	const deleteError = $derived(mediaErrorMessage(form, 'delete'));

	/** Shared enhance for the dialogs: keep the page, close on success. */
	const closeOnSuccess = (close: () => void) => () => {
		busy = true;
		return async ({
			result,
			update
		}: {
			result: { type: string };
			update: (o?: { reset?: boolean; navigate?: boolean }) => Promise<void>;
		}) => {
			await update({ reset: false, navigate: false });
			busy = false;
			if (result.type === 'success') close();
		};
	};
</script>

<svelte:head><title>{data.item.name} · {nav.label()} · Telstar1</title></svelte:head>

<div class="flex flex-col gap-6">
	<PageHeader {crumbs} title={data.item.name} description={data.item.description}>
		{#snippet badges()}
			<Badge variant="secondary">v{data.version.versionNo}</Badge>
		{/snippet}
		{#snippet actions()}
			<Button onclick={() => (replaceOpen = true)}>
				<RefreshCw />
				{m.med_replace()}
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
							<a href={`${fileUrl}&download`} download={data.version.fileName} {...props}>
								<Download />
								{m.med_download()}
							</a>
						{/snippet}
					</DropdownMenu.Item>
					<DropdownMenu.Item onSelect={() => (moveOpen = true)}>
						<FolderInput />
						{m.med_move_menu()}
					</DropdownMenu.Item>
					<DropdownMenu.Separator />
					<DropdownMenu.Item variant="destructive" onSelect={() => (deleteOpen = true)}>
						<Trash2 />
						{m.med_delete_menu()}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		{/snippet}
	</PageHeader>

	<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
		{#if pdf}
			<div class="grid gap-2">
				<Card.Root class="overflow-hidden py-0">
					<!-- The browser's own PDF viewer. -->
					<iframe
						src={fileUrl}
						title={m.med_preview_alt({ name: data.item.name })}
						class="h-[70vh] w-full"
					></iframe>
				</Card.Root>
				{#if pdfInfo?.trimWidthMm}
					<p class="text-xs text-muted-foreground">{m.med_pdf_trim_note()}</p>
				{/if}
				<p class="text-xs text-muted-foreground">
					{m.med_pdf_background_hint({
						example: `--page-background: media("${data.item.name}");`
					})}
				</p>
			</div>
		{:else}
			<Card.Root class="py-0">
				<!-- Checkerboard so transparent areas of logos are visible. -->
				<div
					class="flex min-h-80 items-center justify-center rounded-xl bg-[length:20px_20px] bg-[position:0_0,10px_10px] p-8"
					style="background-image: linear-gradient(45deg, var(--muted) 25%, transparent 25%, transparent 75%, var(--muted) 75%), linear-gradient(45deg, var(--muted) 25%, transparent 25%, transparent 75%, var(--muted) 75%);"
				>
					<img
						src={fileUrl}
						alt={m.med_preview_alt({ name: data.item.name })}
						class="max-h-[60vh] max-w-full object-contain"
					/>
				</div>
			</Card.Root>
		{/if}

		<Card.Root class="gap-0 py-0">
			<Card.Header class="border-b px-4 py-3 [.border-b]:pb-3">
				<Card.Title class="text-sm">{m.med_details_heading()}</Card.Title>
			</Card.Header>
			<dl class="divide-y text-sm">
				{#each info as [label, value] (label)}
					<div class="grid grid-cols-[110px_minmax(0,1fr)] gap-3 px-4 py-2.5">
						<dt class="text-muted-foreground">{label}</dt>
						<dd class="break-words">{value}</dd>
					</div>
				{/each}
			</dl>
		</Card.Root>
	</div>
</div>

<!-- Replace file: uploads a new version -->
<Dialog.Root bind:open={replaceOpen}>
	<Dialog.Content>
		<form
			method="POST"
			action="?/replace"
			enctype="multipart/form-data"
			class="grid gap-4"
			use:enhance={closeOnSuccess(() => (replaceOpen = false))}
		>
			<Dialog.Header>
				<Dialog.Title>{m.med_replace()}</Dialog.Title>
				<Dialog.Description>
					{m.med_replace_text({ version: data.version.versionNo + 1 })}
				</Dialog.Description>
			</Dialog.Header>
			<FileDrop id="replace-file" />
			<input type="hidden" name="baseVersionNo" value={data.version.versionNo} />
			{#if replaceError}<p role="alert" class="text-sm text-destructive">{replaceError}</p>{/if}
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (replaceOpen = false)}>
					{m.common_cancel()}
				</Button>
				<Button type="submit" disabled={busy}>{m.med_replace()}</Button>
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
			use:enhance={closeOnSuccess(() => (detailsOpen = false))}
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
					rootLabel={m.med_root_folder()}
				/>
			</div>
			{#if detailsError}<p role="alert" class="text-sm text-destructive">{detailsError}</p>{/if}
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (detailsOpen = false)}>
					{m.common_cancel()}
				</Button>
				<Button type="submit" disabled={busy}>{m.common_save()}</Button>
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
			use:enhance={closeOnSuccess(() => (moveOpen = false))}
		>
			<Dialog.Header>
				<Dialog.Title>{m.dm_move_title({ name: data.item.name })}</Dialog.Title>
				<Dialog.Description>{m.med_move_text()}</Dialog.Description>
			</Dialog.Header>
			<div class="grid gap-2">
				<Label for="move-folder">{m.folder_label()}</Label>
				<FolderSelect
					id="move-folder"
					name="folderId"
					folders={data.folders}
					value={data.item.folderId}
					rootLabel={m.med_root_folder()}
				/>
			</div>
			{#if moveError}<p role="alert" class="text-sm text-destructive">{moveError}</p>{/if}
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (moveOpen = false)}>{m.common_cancel()}</Button>
				<Button type="submit" disabled={busy}>{m.folder_move()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={deleteOpen}>
	<Dialog.Content>
		<form method="POST" action="?/delete" class="grid gap-4" use:enhance>
			<Dialog.Header>
				<Dialog.Title>{m.dm_delete_title({ name: data.item.name })}</Dialog.Title>
				<Dialog.Description>{m.med_delete_text()}</Dialog.Description>
			</Dialog.Header>
			{#if deleteError}<p role="alert" class="text-sm text-destructive">{deleteError}</p>{/if}
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (deleteOpen = false)}>{m.common_cancel()}</Button>
				<Button type="submit" variant="destructive">{m.common_delete()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
