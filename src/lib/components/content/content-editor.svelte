<script lang="ts">
	import { enhance } from '$app/forms';
	import { beforeNavigate, invalidateAll } from '$app/navigation';
	import Braces from '@lucide/svelte/icons/braces';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Code from '@lucide/svelte/icons/code';
	import Download from '@lucide/svelte/icons/download';
	import FileDown from '@lucide/svelte/icons/file-down';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import Eye from '@lucide/svelte/icons/eye';
	import Link from '@lucide/svelte/icons/link';
	import Paintbrush from '@lucide/svelte/icons/paintbrush';
	import Palette from '@lucide/svelte/icons/palette';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import WandSparkles from '@lucide/svelte/icons/wand-sparkles';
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
	import { notifyVersionSaved } from '#lib/components/versioning/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import {
		contentKinds,
		contentNav,
		contentPaths,
		styleCssPath,
		type ContentKind
	} from '#lib/content/kinds.js';
	import {
		combineCss,
		outputDocument,
		pageFromCss,
		previewDocument,
		type TemplateMeta
	} from '#lib/content/template-meta.js';
	import {
		checkSampleData,
		formatSampleData,
		generateSampleData,
		parseSampleText,
		type SampleField,
		type SampleIssue
	} from '#lib/content/sample-data.js';
	import { contentErrorMessage } from '#lib/content/messages.js';
	import {
		checkPageBackgrounds,
		type BackgroundWarning,
		type MediaPdfInfo
	} from '#lib/content/page-backgrounds.js';
	import { fieldTypeLabel, formatDateTime } from '#lib/data-models/messages.js';
	import { recipientContext, renderTemplate } from '#lib/content/render.js';
	import { checkAreas, expandAreas, parseAreas, PREVIEW_AREA_CSS } from '#lib/content/areas.js';
	import { libraryResolver, type SnippetLibrary } from '#lib/content/snippet-library.js';
	import SquareDashedMousePointer from '@lucide/svelte/icons/square-dashed-mouse-pointer';
	import ContentAreas from './content-areas.svelte';
	import type { FolderRow } from '#lib/folders.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { contentCrumbs } from './crumbs.js';

	/**
	 * Editor for one template, style or snippet. The content is HTML or CSS in a plain text area
	 * for now; a source editor replaces it later. Save version creates a new version straight
	 * away (with a generated change summary); a comment can be added from the confirmation.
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
				/** Fields per data model id, for the Sample data tab. */
				modelFields: Record<string, SampleField[]>;
				/** Snippets and snippet folders for the content areas. */
				snippets: SnippetLibrary;
				/** Media library PDFs, for checking page backgrounds (--page-background). */
				mediaPdfs: MediaPdfInfo[];
				/** Tenant default language: the language of data-label in content areas. */
				defaultLocale: string;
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
	// Sample data is edited as JSON text; it is parsed when saving (see submittedMeta).
	const savedSampleText = $derived(formatSampleData(data.template?.meta.sampleData ?? null));
	let sampleText = $state(formatSampleData(initial().meta?.sampleData ?? null));
	function resetToSaved() {
		body = data.version.body;
		meta = cloneMeta();
		sampleText = formatSampleData(meta?.sampleData ?? null);
		clientError = '';
		loadedVersion = data.version.versionNo;
	}
	$effect.pre(() => {
		if (data.version.versionNo !== loadedVersion) resetToSaved();
	});
	const dirty = $derived(
		body !== data.version.body ||
			(data.template !== null &&
				(JSON.stringify(meta) !== JSON.stringify(data.template.meta) ||
					sampleText !== savedSampleText))
	);

	// ------------------------------------------------------------- template tabs

	let tab = $state<'design' | 'areas' | 'styles' | 'links' | 'sample'>('design');

	// ---------------------------------------------------------------- sample data

	const sampleParse = $derived(parseSampleText(sampleText));
	const modelFields = $derived(
		meta?.dataModelId ? (data.template?.modelFields[meta.dataModelId] ?? null) : null
	);
	const sampleIssues = $derived(
		sampleParse.ok && sampleParse.value && modelFields
			? checkSampleData(sampleParse.value, modelFields)
			: []
	);
	/** Meta as it is saved: the sample data comes from the text. */
	const submittedMeta = $derived(
		meta ? { ...meta, sampleData: sampleParse.ok ? sampleParse.value : meta.sampleData } : null
	);
	let clientError = $state('');

	// ------------------------------------------------------------ content areas

	const areaLibrary = $derived(data.template?.snippets ?? { snippets: [], folders: [] });
	const defaultLocale = $derived(data.template?.defaultLocale ?? 'en');
	const snippetResolver = $derived(libraryResolver(areaLibrary));
	/** Problems in the content areas; they block saving (the server checks the same). */
	const areaIssueCount = $derived(
		data.template
			? checkAreas(parseAreas(body, defaultLocale), {
					fieldNames: modelFields?.map((f) => f.name) ?? null,
					snippets: new Map(areaLibrary.snippets.map((s) => [s.id, { versionNo: s.versionNo }])),
					folderIds: new Set(areaLibrary.folders.map((f) => f.id))
				}).length
			: 0
	);

	function generateSample() {
		if (!modelFields) return;
		if (sampleText.trim() && !confirm(m.tpl_sample_generate_confirm())) return;
		sampleText = formatSampleData(generateSampleData(modelFields));
	}
	function formatSample() {
		if (sampleParse.ok) sampleText = formatSampleData(sampleParse.value);
	}
	function sampleIssueText(issue: SampleIssue): string {
		const p = { name: issue.name, where: issue.where };
		switch (issue.code) {
			case 'unknown':
				return m.tpl_sample_issue_unknown(p);
			case 'wrong_place':
				return m.tpl_sample_issue_wrong_place(p);
			case 'missing':
				return m.tpl_sample_issue_missing(p);
			case 'option':
				return m.tpl_sample_issue_option(p);
			case 'type':
				return m.tpl_sample_issue_type({ ...p, type: fieldTypeLabel[issue.type]() });
		}
	}
	const sampleErrorText = $derived(
		sampleParse.ok
			? ''
			: sampleParse.error === 'syntax'
				? m.tpl_sample_error_syntax({ detail: sampleParse.detail ?? '' })
				: sampleParse.error === 'shape'
					? m.tpl_sample_error_shape()
					: m.tpl_sample_error_too_large()
	);
	/** Page backgrounds in the template styles that can't be used (see page-backgrounds.ts). */
	const backgroundWarnings = $derived.by(() => {
		if (!meta || !data.template) return [];
		// The size check needs the page size; only when these styles set it (it may come from
		// the linked stylesheet otherwise, which is only loaded for the preview).
		const setsSize = /@page[^{]*\{[^}]*\bsize\s*:/i.test(meta.css);
		const page = setsSize ? pageFromCss(meta.css) : undefined;
		return checkPageBackgrounds(meta.css, data.template.mediaPdfs, page);
	});
	function backgroundWarningText(w: BackgroundWarning): string {
		switch (w.code) {
			case 'syntax':
				return m.tpl_bg_issue_syntax({ property: w.property, value: w.value });
			case 'not_found':
				return m.tpl_bg_issue_not_found({ name: w.name });
			case 'page':
				return m.tpl_bg_issue_page({ name: w.name, page: w.page, count: w.pages });
			case 'size':
				return m.tpl_bg_issue_size({ name: w.name, size: w.size, pageSize: w.pageSize });
		}
	}
	let previewing = $state(false);

	// The linked stylesheet's latest CSS, fetched when the preview or a download needs it.
	let styleCss = $state<{ id: string; css: string } | null>(null);
	let styleError = $state(false);
	async function fetchStyleCss(id: string): Promise<string> {
		if (styleCss?.id === id) return styleCss.css;
		const r = await fetch(styleCssPath(id));
		if (!r.ok) throw new Error(String(r.status));
		const css = await r.text();
		styleCss = { id, css };
		return css;
	}
	$effect(() => {
		const id = meta?.styleId;
		if (!previewing || !id || styleCss?.id === id) return;
		styleError = false;
		fetchStyleCss(id).catch(() => (styleError = true));
	});

	// ------------------------------------------------------------- download HTML

	/** Why Download HTML is not available, or '' when it is. */
	const downloadBlocked = $derived(
		!sampleParse.ok
			? m.tpl_download_blocked_invalid()
			: !sampleParse.value
				? m.tpl_download_blocked_no_sample()
				: sampleParse.value.recipients.length === 0
					? m.tpl_download_blocked_no_recipients()
					: ''
	);
	let downloadError = $state<{ title: string; detail?: string } | null>(null);
	let downloading = $state<'html' | 'pdf' | null>(null);

	/**
	 * The output document: the HTML as it is in the editor (unsaved changes included),
	 * personalized for the first recipient of the sample data, with the linked stylesheet and
	 * the template styles inlined. Null (and downloadError set) when that fails.
	 */
	async function buildOutput(): Promise<string | null> {
		if (!meta || downloadBlocked || !sampleParse.ok || !sampleParse.value) return null;
		const context = recipientContext(sampleParse.value, 0);
		if (!context) return null;
		const result = renderTemplate(body, context, { defaultLocale, snippets: snippetResolver });
		if (!result.ok) {
			downloadError = { title: m.tpl_download_failed(), detail: result.error };
			return null;
		}
		let linked = '';
		if (meta.styleId) {
			try {
				linked = await fetchStyleCss(meta.styleId);
			} catch {
				downloadError = { title: m.tpl_preview_style_error() };
				return null;
			}
		}
		return outputDocument(result.html, combineCss({ linked, template: meta.css }));
	}

	function saveFile(file: Blob, extension: string) {
		const url = URL.createObjectURL(file);
		const link = document.createElement('a');
		link.href = url;
		link.download = `${fileSlug(data.item.name)}.${extension}`;
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	async function downloadHtml() {
		downloadError = null;
		downloading = 'html';
		try {
			const html = await buildOutput();
			if (html) saveFile(new Blob([html], { type: 'text/html;charset=utf-8' }), 'html');
		} finally {
			downloading = null;
		}
	}

	/** Why a page background could not be used, from the PDF route's answer. */
	function backgroundProblemText(p: {
		code?: string;
		name?: string;
		page?: number;
		pages?: number;
	}): string | undefined {
		const name = p.name ?? '';
		switch (p.code) {
			case 'background_not_found':
				return m.tpl_bg_issue_not_found({ name });
			case 'background_not_pdf':
				return m.tpl_bg_issue_not_pdf({ name });
			case 'background_page':
				return m.tpl_bg_issue_page({ name, page: p.page ?? 1, count: p.pages ?? 0 });
		}
	}

	/** The same document, printed to PDF by Gotenberg (Chromium) on the server. */
	async function downloadPdf() {
		downloadError = null;
		downloading = 'pdf';
		try {
			const html = await buildOutput();
			if (!html) return;
			let response: Response;
			try {
				response = await fetch(paths.editor(data.item.id) + '/pdf', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ html })
				});
			} catch {
				downloadError = { title: m.tpl_pdf_failed(), detail: m.common_error_unexpected() };
				return;
			}
			if (!response.ok) {
				const problem = (await response.json().catch(() => ({}))) as {
					code?: string;
					detail?: string;
					name?: string;
					page?: number;
					pages?: number;
				};
				downloadError = {
					title:
						problem.code === 'gotenberg_unreachable'
							? m.tpl_pdf_unreachable()
							: problem.code === 'too_large'
								? m.tpl_pdf_too_large()
								: m.tpl_pdf_failed(),
					detail: backgroundProblemText(problem) ?? problem.detail
				};
				return;
			}
			saveFile(await response.blob(), 'pdf');
		} finally {
			downloading = null;
		}
	}
	const fileSlug = (name: string) =>
		name
			.normalize('NFKD')
			.replace(/[\u0300-\u036f]/g, '')
			.replace(/[^A-Za-z0-9]+/g, '-')
			.replace(/^-|-$/g, '')
			.toLowerCase() || 'template';
	const previewHtml = $derived(
		meta && previewing
			? previewDocument(
					// Content areas show their standard content, outlined with their label.
					expandAreas(body, defaultLocale, snippetResolver, { preview: true }),
					combineCss({
						linked: meta.styleId && styleCss?.id === meta.styleId ? styleCss.css : '',
						template: meta.css
					}) + PREVIEW_AREA_CSS
				)
			: ''
	);

	let saveForm: HTMLFormElement | null = $state(null);
	let detailsOpen = $state(false);
	let moveOpen = $state(false);
	let deleteOpen = $state(false);
	let saving = $state(false);

	/** One click, no dialog. Ignored while a save is running or when nothing changed. */
	function saveVersion() {
		if (!dirty || saving) return;
		if (data.template && !sampleParse.ok) {
			clientError = m.tpl_sample_error_cannot_save();
			tab = 'sample';
			return;
		}
		if (areaIssueCount) {
			clientError = m.content_error_areas_invalid({ count: areaIssueCount });
			tab = 'areas';
			return;
		}
		clientError = '';
		saveForm?.requestSubmit();
	}

	// The client-side sample data error goes away as soon as the JSON is fixed.
	const saveError = $derived(
		(clientError && (!sampleParse.ok || areaIssueCount) ? clientError : '') ||
			contentErrorMessage(kind, form, 'save')
	);
	const moveError = $derived(contentErrorMessage(kind, form, 'move'));
	const detailsError = $derived(contentErrorMessage(kind, form, 'details'));
	const deleteError = $derived(contentErrorMessage(kind, form, 'delete'));

	/** Tab inserts a tab instead of leaving the text area; Ctrl/Cmd+S saves a version. */
	function onKeydown(event: KeyboardEvent) {
		const area = event.currentTarget as HTMLTextAreaElement;
		if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
			event.preventDefault();
			area.setRangeText('\t', area.selectionStart, area.selectionEnd, 'end');
			area.dispatchEvent(new Event('input', { bubbles: true })); // Updates the binding.
		} else if (event.key === 's' && (event.ctrlKey || event.metaKey)) {
			event.preventDefault();
			saveVersion();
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
			<Button onclick={saveVersion} disabled={!dirty || saving}>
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

	{#if saveError}
		<div
			role="alert"
			class="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
		>
			<span class="font-medium">{m.vs_save_failed()}:</span>
			{saveError}
		</div>
	{/if}

	{#if meta && data.template}
		<!-- Line tabs: Design (source or preview), Styles, Links and Sample data. -->
		<div class="border-b">
			<Tabs.Root
				value={tab}
				onValueChange={(v: string) =>
					(tab = v === 'areas' || v === 'styles' || v === 'links' || v === 'sample' ? v : 'design')}
			>
				<Tabs.List variant="line" class="-mb-px" aria-label={m.tpl_tabs_label()}>
					<Tabs.Trigger value="design">
						<Paintbrush />
						{m.tpl_tab_design()}
					</Tabs.Trigger>
					<Tabs.Trigger value="areas">
						<SquareDashedMousePointer />
						{m.tpl_tab_areas()}
						{#if areaIssueCount}
							<CircleAlert class="text-destructive" aria-label={m.tpl_areas_invalid()} />
						{/if}
					</Tabs.Trigger>
					<Tabs.Trigger value="styles">
						<Palette />
						{m.tpl_tab_styles()}
						{#if backgroundWarnings.length}
							<TriangleAlert class="text-amber-600" aria-label={m.tpl_bg_issues_tab()} />
						{/if}
					</Tabs.Trigger>
					<Tabs.Trigger value="links">
						<Link />
						{m.tpl_section_resources()}
					</Tabs.Trigger>
					<Tabs.Trigger value="sample">
						<Braces />
						{m.tpl_tab_sample()}
						{#if !sampleParse.ok}
							<CircleAlert class="text-destructive" aria-label={m.tpl_sample_invalid()} />
						{/if}
					</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>
		</div>

		{#if tab === 'design'}
			<div class="flex flex-wrap items-center gap-2">
				{#if previewing}
					<p class="text-sm text-muted-foreground">
						{#if meta.styleId && styleError}
							<span class="text-destructive">{m.tpl_preview_style_error()}</span>
						{:else}
							{m.tpl_preview_hint({ example: '{{firstName}}' })}
						{/if}
					</p>
				{/if}
				<div class="ml-auto">
					<Tooltip.Root>
						<Tooltip.Trigger>
							{#snippet child({ props })}
								<!-- A disabled button gets no hover, so the wrapper shows why. -->
								<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
								<span {...props} tabindex={downloadBlocked ? 0 : -1} class="inline-flex">
									<Button
										size="sm"
										variant="outline"
										onclick={downloadHtml}
										disabled={!!downloadBlocked || downloading !== null}
									>
										<Download />
										{m.tpl_download_html()}
									</Button>
									<Button
										size="sm"
										variant="outline"
										class="ml-2"
										onclick={downloadPdf}
										disabled={!!downloadBlocked || downloading !== null}
									>
										{#if downloading === 'pdf'}<LoaderCircle class="animate-spin" />{:else}<FileDown
											/>{/if}
										{m.tpl_download_pdf()}
									</Button>
								</span>
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Content>{downloadBlocked || m.tpl_download_html_hint()}</Tooltip.Content>
					</Tooltip.Root>
				</div>
				<Tabs.Root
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
			{#if downloadError}
				<div
					role="alert"
					class="grid gap-1 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
				>
					<p class="font-medium">{downloadError.title}</p>
					{#if downloadError.detail}
						<pre
							class="overflow-x-auto font-mono text-xs whitespace-pre-wrap">{downloadError.detail}</pre>
					{/if}
				</div>
			{/if}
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
		{:else if tab === 'areas'}
			<ContentAreas
				bind:body
				library={areaLibrary}
				{defaultLocale}
				fieldNames={modelFields?.map((f) => f.name) ?? null}
			/>
		{:else if tab === 'styles'}
			<Card.Root class="gap-0 py-0">
				<div class="border-b px-4 py-2">
					<Label for="template-css" class="text-sm font-medium">{m.tpl_styles_label()}</Label>
				</div>
				<textarea
					id="template-css"
					bind:value={meta.css}
					onkeydown={onKeydown}
					spellcheck="false"
					autocapitalize="off"
					autocomplete="off"
					wrap="off"
					placeholder={'@page {\n\tsize: A4;\n\tmargin: 20mm;\n}'}
					class="min-h-[60vh] w-full resize-y bg-transparent px-4 py-3 font-mono text-sm leading-relaxed [tab-size:2] outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
				></textarea>
			</Card.Root>
			{#if backgroundWarnings.length}
				<div
					class="grid gap-1 rounded-md border border-amber-500/50 bg-amber-500/5 px-4 py-3 text-sm"
				>
					<p class="flex items-center gap-2 font-medium">
						<TriangleAlert class="size-4 shrink-0 text-amber-600" />
						{m.tpl_bg_issues_title({ count: backgroundWarnings.length })}
					</p>
					<ul class="grid gap-0.5 pl-6">
						{#each backgroundWarnings as warning, i (i)}
							<li>{backgroundWarningText(warning)}</li>
						{/each}
					</ul>
				</div>
			{/if}
			<p class="text-xs text-muted-foreground">
				{m.tpl_styles_hint({ example: '@page { size: A4; margin: 20mm; }' })}
			</p>
			<p class="text-xs text-muted-foreground">
				{m.tpl_styles_background_hint({ example: '--page-background: media("Letterhead");' })}
			</p>
			<p class="text-xs text-muted-foreground">
				{m.tpl_styles_background_options_hint()}
			</p>
		{:else if tab === 'links'}
			<div class="grid max-w-2xl content-start gap-6">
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
				<p class="text-xs text-muted-foreground">{m.tpl_prop_versioned_hint()}</p>
			</div>
		{:else}
			<div class="flex flex-wrap items-center gap-2">
				<Button size="sm" onclick={generateSample} disabled={!modelFields}>
					<WandSparkles />
					{m.tpl_sample_generate()}
				</Button>
				<Button
					size="sm"
					variant="outline"
					onclick={formatSample}
					disabled={!sampleParse.ok || !sampleText.trim()}
				>
					<Braces />
					{m.tpl_sample_format()}
				</Button>
				<span class="ml-auto text-sm">
					{#if !sampleParse.ok}
						<span class="flex items-center gap-1 text-destructive">
							<CircleAlert class="size-4 shrink-0" />
							{sampleErrorText}
						</span>
					{:else if sampleParse.value}
						<span class="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
							<CircleCheck class="size-4 shrink-0" />
							{m.tpl_sample_valid({ count: sampleParse.value.recipients.length })}
						</span>
					{/if}
				</span>
			</div>
			{#if !meta.dataModelId}
				<p class="text-sm text-muted-foreground">{m.tpl_sample_no_model()}</p>
			{/if}
			<Card.Root class="gap-0 py-0">
				<textarea
					bind:value={sampleText}
					aria-label={m.tpl_tab_sample()}
					aria-invalid={!sampleParse.ok}
					spellcheck="false"
					autocapitalize="off"
					autocomplete="off"
					placeholder={'{ "userInput": {}, "recipients": [{}, {}] }'}
					class="min-h-[50vh] w-full resize-y bg-transparent px-4 py-3 font-mono text-sm leading-relaxed [tab-size:2] outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
				></textarea>
			</Card.Root>
			{#if sampleIssues.length}
				<div
					class="grid gap-1 rounded-md border border-amber-500/50 bg-amber-500/5 px-4 py-3 text-sm"
				>
					<p class="flex items-center gap-2 font-medium">
						<TriangleAlert class="size-4 shrink-0 text-amber-600" />
						{m.tpl_sample_issues_title({ count: sampleIssues.length })}
					</p>
					<ul class="grid gap-0.5 pl-6">
						{#each sampleIssues.slice(0, 20) as issue, i (i)}
							<li>{sampleIssueText(issue)}</li>
						{/each}
					</ul>
					{#if sampleIssues.length > 20}
						<p class="pl-6 text-muted-foreground">
							{m.tpl_sample_more({ count: sampleIssues.length - 20 })}
						</p>
					{/if}
				</div>
			{/if}
			<p class="text-xs text-muted-foreground">{m.tpl_sample_hint()}</p>
		{/if}
	{:else}
		{@render sourceEditor()}
	{/if}
</div>

<!-- Save version: submitted by the Save version button (no dialog). -->
<form
	bind:this={saveForm}
	method="POST"
	action="?/save"
	hidden
	use:enhance={() => {
		saving = true;
		return async ({ result, update }) => {
			await update({ reset: false, invalidateAll: false });
			if (result.type === 'success') {
				await invalidateAll();
				resetToSaved();
				const no = result.data?.savedVersionNo;
				if (typeof no === 'number') {
					notifyVersionSaved({ resourceType: kind, resourceId: data.item.id, versionNo: no });
				}
			}
			saving = false;
		};
	}}
>
	<input type="hidden" name="body" value={body} />
	{#if submittedMeta}
		<input type="hidden" name="meta" value={JSON.stringify(submittedMeta)} />
	{/if}
	<input type="hidden" name="baseVersionNo" value={data.version.versionNo} />
</form>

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
