<!--
	The Content areas tab of the template editor: the editable and choice areas marked in the
	template HTML (docs/interactive-content.md), in document order, with a side panel per area.
	The HTML stays the single source of truth: saving the panel writes the data-* attributes back
	into `body`, so changes are unsaved until the user saves a new version.
-->
<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import SquareDashedMousePointer from '@lucide/svelte/icons/square-dashed-mouse-pointer';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import {
		applyArea,
		checkAreas,
		DEFAULT_FORMATTING,
		parseAreas,
		removeArea,
		type AreaIssue,
		type ContentArea
	} from '#lib/content/areas.js';
	import { areaIcon, areaIssueMessage, areaTypeLabel } from '#lib/content/area-messages.js';
	import type { SnippetLibrary } from '#lib/content/snippet-library.js';
	import { translate } from '#lib/data-models/definition.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { cn } from '#lib/utils.js';
	import AreaPanel from './area-panel.svelte';

	type Props = {
		body: string;
		library: SnippetLibrary;
		defaultLocale: string;
		/** Field names of the linked data model; null when the template has none. */
		fieldNames: string[] | null;
	};
	let { body = $bindable(), library, defaultLocale, fieldNames }: Props = $props();

	const areas = $derived(parseAreas(body, defaultLocale));
	const checkContext = $derived({
		fieldNames,
		snippets: new Map(library.snippets.map((s) => [s.id, { versionNo: s.versionNo }])),
		folderIds: new Set(library.folders.map((f) => f.id))
	});
	const issues = $derived(checkAreas(areas, checkContext));
	const issuesFor = (key: string) => issues.filter((i) => i.key === key);
	const t = (text: ContentArea['label']) => translate(text, getLocale(), defaultLocale);
	const snippetName = (id: string | null) =>
		id ? (library.snippets.find((s) => s.id === id)?.label ?? id) : '';

	/** A one-line description of what the area offers, for the list. */
	function summary(a: ContentArea): string {
		if (a.type === 'editable') {
			return a.snippetId !== null
				? m.ca_summary_snippet({ snippet: snippetName(a.snippetId) })
				: a.html.trim()
					? m.ca_summary_inline()
					: m.ca_summary_empty();
		}
		if (a.type === 'choice') {
			const count = a.options.length;
			return a.folderId
				? m.ca_summary_options_folder({
						count,
						folder: library.folders.find((f) => f.id === a.folderId)?.label ?? a.folderId
					})
				: m.ca_summary_options({ count });
		}
		return '';
	}

	// --------------------------------------------------------------- side panel
	// Same convention as the data model editor: the panel edits a draft; Save writes it into the
	// HTML, Cancel discards it without asking, other ways of closing ask when there are changes.

	let draft: ContentArea | null = $state(null);
	let draftIsNew = $state(false);
	let discardPrompt = $state(false);

	const draftChanged = $derived(
		draft !== null &&
			(draftIsNew ||
				JSON.stringify(draft) !== JSON.stringify(areas.find((a) => a.key === draft?.key)))
	);
	/** Issues for the draft, checked as if it were already in the template. */
	const draftIssues = $derived.by((): AreaIssue[] => {
		const d = draft;
		if (!d) return [];
		const list = draftIsNew ? [...areas, d] : areas.map((a) => (a.key === d.key ? d : a));
		return checkAreas(list, checkContext).filter(
			(i) =>
				i.key === d.key &&
				// Problems with the area's place in the HTML are fixed on the Design tab, not here.
				!['inside_each', 'nested', 'no_end_tag'].includes(i.code)
		);
	});

	function openArea(key: string) {
		const a = areas.find((x) => x.key === key);
		if (a) {
			draft = JSON.parse(JSON.stringify(a)) as ContentArea;
			draftIsNew = false;
		}
	}

	function addArea() {
		let n = areas.length + 1;
		while (areas.some((a) => a.name.toLowerCase() === `area${n}`)) n++;
		draft = {
			id: '',
			key: `new:${crypto.randomUUID()}`,
			name: `area${n}`,
			type: 'editable',
			label: {},
			help: {},
			required: false,
			snippetId: null,
			version: null,
			formatting: DEFAULT_FORMATTING,
			maxLength: null,
			fields: true,
			html: '',
			mode: 'single',
			min: null,
			max: null,
			folderId: null,
			reorder: false,
			editable: false,
			options: [],
			tagName: 'div',
			insideEach: false,
			nested: false,
			hasEndTag: true
		};
		draftIsNew = true;
	}

	function update(patch: Partial<ContentArea>) {
		if (draft) draft = { ...draft, ...patch };
	}

	function saveDraft() {
		if (!draft || draftIssues.length) return;
		body = applyArea(body, $state.snapshot(draft), defaultLocale);
		draft = null;
	}

	function closePanel(force = false) {
		if (!force && draftChanged) {
			discardPrompt = true;
			return;
		}
		draft = null;
		discardPrompt = false;
	}

	function deleteArea(key: string) {
		body = removeArea(body, key, defaultLocale);
		if (draft?.key === key) draft = null;
	}

	const stop = (e: Event) => e.stopPropagation();
	const revealOnRowHover =
		'opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100 data-[state=open]:opacity-100';
</script>

<div class="flex flex-wrap items-center gap-2">
	<Button size="sm" onclick={addArea}>
		<Plus />
		{m.ca_add()}
	</Button>
	<p class="ml-auto text-sm text-muted-foreground">{m.ca_tab_hint()}</p>
</div>

<Card.Root class="gap-0 py-0">
	<Table.Root class="table-fixed">
		<Table.Header>
			<Table.Row class="hover:bg-transparent">
				<Table.Head class="w-[30%] pl-4">{m.ca_col_name()}</Table.Head>
				<Table.Head>{m.ca_col_label()}</Table.Head>
				<Table.Head class="w-[30%]">{m.ca_col_content()}</Table.Head>
				<Table.Head class="w-24 text-center">{m.dm_col_required()}</Table.Head>
				<Table.Head class="w-14 pr-3"><span class="sr-only">{m.common_actions()}</span></Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#if areas.length === 0}
				<Table.Row class="hover:bg-transparent">
					<Table.Cell colspan={5} class="py-10 text-center whitespace-normal text-muted-foreground">
						<SquareDashedMousePointer class="mx-auto mb-2 size-6" aria-hidden="true" />
						<p class="font-medium text-foreground">{m.ca_empty_title()}</p>
						<p class="mx-auto mt-1 max-w-lg text-sm">{m.ca_empty_text()}</p>
					</Table.Cell>
				</Table.Row>
			{/if}
			{#each areas as area (area.key)}
				{@const Icon = areaIcon(area)}
				{@const rowIssues = issuesFor(area.key)}
				<Table.Row
					class={cn('group/row cursor-pointer', draft?.key === area.key && 'bg-muted/60')}
					onclick={() => openArea(area.key)}
				>
					<Table.Cell class="pl-4">
						<div class="flex min-w-0 items-center gap-2">
							<Tooltip.Root>
								<Tooltip.Trigger>
									{#snippet child({ props })}
										<span {...props} class="inline-flex">
											<Icon class="size-4 text-muted-foreground" aria-hidden="true" />
											<span class="sr-only">{areaTypeLabel(area)}</span>
										</span>
									{/snippet}
								</Tooltip.Trigger>
								<Tooltip.Content>{areaTypeLabel(area)}</Tooltip.Content>
							</Tooltip.Root>
							<button
								type="button"
								class="truncate text-left font-mono text-[13px] outline-none hover:underline focus-visible:underline"
								onclick={(e) => {
									stop(e);
									openArea(area.key);
								}}
							>
								{area.name || m.ca_unnamed()}
							</button>
							{#if rowIssues.length}
								<Tooltip.Root>
									<Tooltip.Trigger>
										{#snippet child({ props })}
											<span {...props} class="inline-flex">
												<CircleAlert class="size-4 text-destructive" aria-hidden="true" />
												<span class="sr-only">{rowIssues.map(areaIssueMessage).join(' ')}</span>
											</span>
										{/snippet}
									</Tooltip.Trigger>
									<Tooltip.Content>
										{#each rowIssues as issue, i (i)}<p>{areaIssueMessage(issue)}</p>{/each}
									</Tooltip.Content>
								</Tooltip.Root>
							{/if}
						</div>
					</Table.Cell>
					<Table.Cell class="truncate">{t(area.label)}</Table.Cell>
					<Table.Cell class="truncate text-muted-foreground">{summary(area)}</Table.Cell>
					<Table.Cell class="text-center">
						{#if area.required}
							<Check class="mx-auto size-4" aria-hidden="true" />
							<span class="sr-only">{m.dm_col_required()}</span>
						{/if}
					</Table.Cell>
					<Table.Cell class="pr-3" onclick={stop}>
						<div class="flex justify-end">
							<DropdownMenu.Root>
								<DropdownMenu.Trigger>
									{#snippet child({ props })}
										<Button
											variant="ghost"
											size="icon"
											class={cn('size-7', revealOnRowHover)}
											aria-label={m.common_more_actions()}
											{...props}
										>
											<Ellipsis />
										</Button>
									{/snippet}
								</DropdownMenu.Trigger>
								<DropdownMenu.Content align="end" class="min-w-44">
									<DropdownMenu.Item onSelect={() => openArea(area.key)}>
										<Pencil />
										{m.common_edit()}
									</DropdownMenu.Item>
									<DropdownMenu.Separator />
									<DropdownMenu.Item variant="destructive" onSelect={() => deleteArea(area.key)}>
										<Trash2 />
										{m.ca_delete()}
									</DropdownMenu.Item>
								</DropdownMenu.Content>
							</DropdownMenu.Root>
						</div>
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</Card.Root>
<p class="text-xs text-muted-foreground">{m.ca_footer_hint()}</p>

<Sheet.Root
	bind:open={
		() => draft !== null,
		(open) => {
			if (!open) closePanel();
		}
	}
>
	<Sheet.Content class="w-full gap-0 sm:max-w-xl">
		{#if draft}
			{@const area = draft}
			<Sheet.Header class="border-b">
				<Sheet.Title class="font-mono">
					{draftIsNew ? m.ca_new() : area.name || m.ca_unnamed()}
				</Sheet.Title>
				<Sheet.Description>
					{draftIsNew ? m.ca_panel_text_new() : m.ca_panel_text()}
				</Sheet.Description>
			</Sheet.Header>
			<form
				class="flex min-h-0 flex-1 flex-col"
				onsubmit={(e) => {
					e.preventDefault();
					saveDraft();
				}}
			>
				<div class="flex-1 overflow-y-auto pt-4">
					<AreaPanel
						{area}
						{library}
						{defaultLocale}
						issues={draftIssues}
						{update}
						ondelete={draftIsNew ? undefined : () => deleteArea(area.key)}
					/>
				</div>
				<Sheet.Footer class="flex-row justify-end border-t bg-background">
					<Button variant="outline" onclick={() => closePanel(true)}>{m.common_cancel()}</Button>
					<Button type="submit" disabled={!draftChanged || draftIssues.length > 0}>
						{draftIsNew ? m.ca_add_button() : m.common_save()}
					</Button>
				</Sheet.Footer>
			</form>
		{/if}
	</Sheet.Content>
</Sheet.Root>

<Dialog.Root
	open={discardPrompt}
	onOpenChange={(open) => {
		if (!open) discardPrompt = false;
	}}
>
	<Dialog.Content showCloseButton={false}>
		<Dialog.Header>
			<Dialog.Title>{m.dm_discard_title()}</Dialog.Title>
			<Dialog.Description>{m.dm_discard_text()}</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (discardPrompt = false)}>
				{m.dm_keep_editing()}
			</Button>
			<Button variant="destructive" onclick={() => closePanel(true)}>{m.dm_discard()}</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
