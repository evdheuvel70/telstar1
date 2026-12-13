<script lang="ts">
	import { enhance } from '$app/forms';
	import { beforeNavigate, invalidateAll } from '$app/navigation';
	import Code from '@lucide/svelte/icons/code';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import Eye from '@lucide/svelte/icons/eye';
	import Link from '@lucide/svelte/icons/link';
	import Paintbrush from '@lucide/svelte/icons/paintbrush';
	import Ruler from '@lucide/svelte/icons/ruler';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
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
	import { NativeSelect } from '#lib/components/ui/native-select/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import {
		contentKinds,
		contentNav,
		contentPaths,
		styleCssPath,
		type ContentKind
	} from '#lib/content/kinds.js';
	import {
		MAX_MARGIN,
		marginSides,
		pageSizeList,
		previewDocument,
		type TemplateMeta
	} from '#lib/content/template-meta.js';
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
			/** Template properties and picker options; null for styles and snippets. */
			template: {
				meta: TemplateMeta;
				styles: { id: string; label: string }[];
				dataModels: { id: string; label: string }[];
			} | null;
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
	const cloneMeta = (): TemplateMeta | null =>
		data.template ? (JSON.parse(JSON.stringify(data.template.meta)) as TemplateMeta) : null;
	const initial = () => ({
		body: data.version.body,
		no: data.version.versionNo,
		meta: cloneMeta()
	});
	let body = $state(initial().body);
	let meta = $state(initial().meta);
	let loadedVersion = $state(initial().no);
	function resetToSaved() {
		body = data.version.body;
		meta = cloneMeta();
		sameMargins = allSidesEqual();
		loadedVersion = data.version.versionNo;
	}
	$effect.pre(() => {
		if (data.version.versionNo !== loadedVersion) resetToSaved();
	});
	const dirty = $derived(
		body !== data.version.body ||
			(data.template !== null && JSON.stringify(meta) !== JSON.stringify(data.template.meta))
	);

	// ------------------------------------------------------------- template tabs

	let tab = $state<'design' | 'properties'>('design');

	// Sections of the Properties tab; more will follow as templates get more options.
	const propertySections = [
		{ id: 'layout', label: m.tpl_section_layout, Icon: Ruler },
		{ id: 'resources', label: m.tpl_section_resources, Icon: Link }
	] as const;
	let propertySection = $state<(typeof propertySections)[number]['id']>('layout');
	let previewing = $state(false);

	const allSidesEqual = () => {
		const mg = data.template?.meta.page.margins;
		return !!mg && mg.top === mg.right && mg.top === mg.bottom && mg.top === mg.left;
	};
	let sameMargins = $state(allSidesEqual());
	function setMargin(side: (typeof marginSides)[number], value: string) {
		if (!meta) return;
		const n = Math.min(MAX_MARGIN, Math.max(0, Number(value) || 0));
		if (sameMargins) {
			meta.page.margins = { top: n, right: n, bottom: n, left: n };
		} else meta.page.margins[side] = n;
	}
	function toggleSameMargins(checked: boolean) {
		sameMargins = checked;
		if (checked && meta) setMargin('top', String(meta.page.margins.top));
	}
	const marginLabel: Record<(typeof marginSides)[number], () => string> = {
		top: m.tpl_margin_top,
		right: m.tpl_margin_right,
		bottom: m.tpl_margin_bottom,
		left: m.tpl_margin_left
	};

	// The preview uses the latest CSS of the selected stylesheet, fetched when needed.
	let styleCss = $state<{ id: string; css: string } | null>(null);
	let styleError = $state(false);
	$effect(() => {
		const id = meta?.styleId;
		if (!previewing || !id || styleCss?.id === id) return;
		styleError = false;
		fetch(styleCssPath(id))
			.then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
			.then((css) => (styleCss = { id, css }))
			.catch(() => (styleError = true));
	});
	const previewHtml = $derived(
		meta && previewing
			? previewDocument(
					body,
					meta.styleId && styleCss?.id === meta.styleId ? styleCss.css : '',
					meta
				)
			: ''
	);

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

	{#if meta && data.template}
		<!-- Line tabs: Design (source or preview) and Properties. -->
		<div class="border-b">
			<Tabs.Root
				value={tab}
				onValueChange={(v) => (tab = v === 'properties' ? 'properties' : 'design')}
			>
				<Tabs.List variant="line" class="-mb-px" aria-label={m.tpl_tabs_label()}>
					<Tabs.Trigger value="design">
						<Paintbrush />
						{m.tpl_tab_design()}
					</Tabs.Trigger>
					<Tabs.Trigger value="properties">
						<SlidersHorizontal />
						{m.tpl_tab_properties()}
					</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>
		</div>

		{#if tab === 'design'}
			<div class="flex flex-wrap items-center gap-2">
				{#if previewing}
					<p class="text-sm text-muted-foreground">
						{#if !meta.styleId}
							{m.tpl_preview_no_style()}
						{:else if styleError}
							<span class="text-destructive">{m.tpl_preview_style_error()}</span>
						{:else}
							{m.tpl_preview_hint({ size: meta.page.size, example: '{{firstName}}' })}
						{/if}
					</p>
				{/if}
				<Tabs.Root
					class="ml-auto"
					value={previewing ? 'preview' : 'source'}
					onValueChange={(v) => (previewing = v === 'preview')}
				>
					<Tabs.List aria-label={m.dm_view_switch()}>
						{#each [{ value: 'source', label: m.tpl_view_source(), Icon: Code }, { value: 'preview', label: m.tpl_view_preview(), Icon: Eye }] as view (view.value)}
							<Tooltip.Root>
								<Tooltip.Trigger>
									{#snippet child({ props })}
										<!-- Hover target for the tooltip only; the tab itself takes focus. -->
										<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
										<span {...props} tabindex={-1} class="inline-flex h-full">
											<Tabs.Trigger
												value={view.value}
												aria-label={view.label}
												class="px-2.5 text-muted-foreground data-[state=active]:text-foreground"
											>
												<view.Icon />
											</Tabs.Trigger>
										</span>
									{/snippet}
								</Tooltip.Trigger>
								<Tooltip.Content>{view.label}</Tooltip.Content>
							</Tooltip.Root>
						{/each}
					</Tabs.List>
				</Tabs.Root>
			</div>
			{#if previewing}
				<Card.Root class="overflow-hidden py-0">
					<!-- No scripts, no access to the app: the template is only displayed. -->
					<iframe
						title={m.tpl_view_preview()}
						sandbox=""
						srcdoc={previewHtml}
						class="h-[70vh] w-full bg-neutral-200"
					></iframe>
				</Card.Root>
			{:else}
				{@render sourceEditor()}
			{/if}
		{:else}
			<!-- Section menu on the left (stacked on small screens), the section's fields on the right. -->
			<!-- Settings-dialog layout: plain nav, one divider line, content without a box. -->
			<div class="grid gap-4 md:min-h-96 md:grid-cols-[13rem_1fr] md:gap-0">
				<nav
					aria-label={m.tpl_prop_sections()}
					class="border-b pb-3 md:border-r md:border-b-0 md:pr-4 md:pb-0"
				>
					<ul class="flex gap-1 md:flex-col">
						{#each propertySections as section (section.id)}
							<li>
								<button
									type="button"
									aria-current={propertySection === section.id ? 'true' : undefined}
									onclick={() => (propertySection = section.id)}
									class="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground aria-[current]:bg-muted aria-[current]:font-medium aria-[current]:text-foreground"
								>
									<section.Icon class="size-4 shrink-0" />
									{section.label()}
								</button>
							</li>
						{/each}
					</ul>
				</nav>
				<div class="grid max-w-2xl content-start gap-6 md:pl-8">
					<h2 class="font-semibold">
						{propertySections.find((x) => x.id === propertySection)?.label()}
					</h2>
					{#if propertySection === 'layout'}
						<div class="grid gap-2">
							<Label for="tpl-size">{m.tpl_prop_page_size()}</Label>
							<NativeSelect id="tpl-size" bind:value={meta.page.size} class="w-48">
								{#each pageSizeList as size (size)}
									<option value={size}>{size}</option>
								{/each}
							</NativeSelect>
						</div>
						<fieldset class="grid gap-3">
							<legend class="mb-2 text-sm font-medium">{m.tpl_prop_margins()}</legend>
							<label class="flex items-center gap-2 text-sm">
								<input
									type="checkbox"
									checked={sameMargins}
									onchange={(e) => toggleSameMargins(e.currentTarget.checked)}
									class="accent-primary"
								/>
								{m.tpl_prop_margins_same()}
							</label>
							<div class="grid max-w-md grid-cols-2 gap-3 xl:max-w-none xl:grid-cols-4">
								{#each sameMargins ? (['top'] as const) : marginSides as side (side)}
									<div class="grid gap-1.5">
										<Label for="tpl-margin-{side}" class="text-xs text-muted-foreground">
											{sameMargins ? m.tpl_margin_all() : marginLabel[side]()}
										</Label>
										<div class="flex items-center gap-2">
											<Input
												id="tpl-margin-{side}"
												type="number"
												min={0}
												max={MAX_MARGIN}
												step={0.5}
												value={meta.page.margins[side]}
												oninput={(e: Event) =>
													setMargin(side, (e.currentTarget as HTMLInputElement).value)}
												class="w-24 min-w-0"
											/>
											<span class="shrink-0 text-sm text-muted-foreground">mm</span>
										</div>
									</div>
								{/each}
							</div>
						</fieldset>
					{:else}
						<div class="grid gap-2">
							<Label for="tpl-style">{m.tpl_prop_style()}</Label>
							<NativeSelect id="tpl-style" bind:value={meta.styleId}>
								<option value={null}>{m.tpl_prop_none()}</option>
								{#each data.template.styles as o (o.id)}
									<option value={o.id}>{o.label}</option>
								{/each}
							</NativeSelect>
							<p class="text-xs text-muted-foreground">{m.tpl_prop_style_hint()}</p>
						</div>
						<div class="grid gap-2">
							<Label for="tpl-model">{m.tpl_prop_data_model()}</Label>
							<NativeSelect id="tpl-model" bind:value={meta.dataModelId}>
								<option value={null}>{m.tpl_prop_none()}</option>
								{#each data.template.dataModels as o (o.id)}
									<option value={o.id}>{o.label}</option>
								{/each}
							</NativeSelect>
							<p class="text-xs text-muted-foreground">{m.tpl_prop_data_model_hint()}</p>
						</div>
					{/if}
					<p class="text-xs text-muted-foreground">{m.tpl_prop_versioned_hint()}</p>
				</div>
			</div>
		{/if}
	{:else}
		{@render sourceEditor()}
	{/if}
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
						resetToSaved();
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
			{#if meta}<input type="hidden" name="meta" value={JSON.stringify(meta)} />{/if}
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

{#snippet sourceEditor()}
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
{/snippet}
