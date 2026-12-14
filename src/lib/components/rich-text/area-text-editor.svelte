<!--
	The one rich-text editor of the Fill in fields step. It shows the text of the selected area;
	each area keeps its own TipTap instance (created on first visit), so switching areas never
	loses text and undo history stays per area. The toolbar follows the area's formatting profile.
-->
<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import type { Editor } from '@tiptap/core';
	import Bold from '@lucide/svelte/icons/bold';
	import Braces from '@lucide/svelte/icons/braces';
	import Heading3 from '@lucide/svelte/icons/heading-3';
	import Heading4 from '@lucide/svelte/icons/heading-4';
	import Italic from '@lucide/svelte/icons/italic';
	import Link from '@lucide/svelte/icons/link';
	import List from '@lucide/svelte/icons/list';
	import ListOrdered from '@lucide/svelte/icons/list-ordered';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Table from '@lucide/svelte/icons/table';
	import Underline from '@lucide/svelte/icons/underline';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import type { Formatting } from '#lib/content/areas.js';
	import { sameText, textLength } from '#lib/content/rich-text.js';
	import { m } from '#lib/paraglide/messages.js';
	import { cn } from '#lib/utils.js';
	import { createAreaEditor } from './area-editor.js';

	type Props = {
		/** Identifies the area; a new key loads (or creates) that area's editor. */
		areaKey: string;
		label: string;
		formatting: Formatting;
		/** Standard text (stored form): shown when the area has no edit, and for Reset. */
		standard: string;
		/** The user's edit, if any. */
		edited: string | null;
		/** Fields offered by Insert field; empty hides the button. */
		fields: { expr: string; label: string }[];
		maxLength: number | null;
		invalid?: boolean;
		describedBy?: string;
		/** The new text, or null when it is the standard text again. */
		onchange: (html: string | null) => void;
	};
	let {
		areaKey,
		label,
		formatting,
		standard,
		edited,
		fields,
		maxLength,
		invalid = false,
		describedBy,
		onchange
	}: Props = $props();

	let host: HTMLDivElement | undefined = $state();
	// Not reactive on purpose: the editors live outside Svelte's state.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const editors = new Map<string, { editor: Editor; element: HTMLDivElement }>();
	let editor: Editor | null = $state(null);
	/** Bumped on every transaction, so toolbar states and the counter update. */
	let tick = $state(0);
	let html = $state('');

	const labelFor = (expr: string) => fields.find((f) => f.expr === expr)?.label ?? expr;

	$effect(() => {
		const key = areaKey;
		const target = host;
		if (target) untrack(() => show(key, target));
	});

	function show(key: string, target: HTMLDivElement) {
		let entry = editors.get(key);
		if (!entry) {
			const element = document.createElement('div');
			const created = createAreaEditor({
				element,
				formatting,
				content: edited ?? standard,
				label: labelFor,
				ariaLabel: label,
				onUpdate: (next) => {
					if (editors.get(areaKey)?.editor !== created) return;
					html = next;
					onchange(sameText(next, standard, formatting) ? null : next);
				},
				onTransaction: () => tick++
			});
			entry = { editor: created, element };
			editors.set(key, entry);
		}
		if (target.firstChild !== entry.element) target.replaceChildren(entry.element);
		editor = entry.editor;
		html = entry.editor.getHTML();
	}

	onDestroy(() => {
		for (const { editor: e } of editors.values()) e.destroy();
	});

	const basic = $derived(formatting !== 'plain');
	const extended = $derived(formatting === 'extended');
	const length = $derived(textLength(html));
	const active = (name: string, attrs?: Record<string, unknown>) => {
		void tick;
		return editor?.isActive(name, attrs) ?? false;
	};

	function reset() {
		editor?.chain().focus().setContent(standard).run();
		html = editor?.getHTML() ?? '';
		onchange(null);
	}
	function setLink() {
		if (!editor) return;
		const current = (editor.getAttributes('link').href as string | undefined) ?? 'https://';
		const url = window.prompt(m.fill_link_prompt(), current);
		if (url === null) return;
		if (!url.trim()) editor.chain().focus().unsetLink().run();
		else editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
	}
</script>

{#snippet tool(Icon: typeof Bold, name: string, isActive: boolean, run: () => void)}
	<Button
		type="button"
		variant="ghost"
		size="icon"
		class={cn('size-8', isActive && 'bg-accent text-accent-foreground')}
		aria-label={name}
		aria-pressed={isActive}
		title={name}
		onmousedown={(e: MouseEvent) => e.preventDefault()}
		onclick={run}
	>
		<Icon />
	</Button>
{/snippet}

<div
	class={cn(
		'rounded-md border bg-background shadow-xs focus-within:ring-[3px] focus-within:ring-ring/50',
		invalid && 'border-destructive'
	)}
>
	<div
		class="flex flex-wrap items-center gap-0.5 border-b px-1.5 py-1"
		role="toolbar"
		aria-label={m.fill_toolbar()}
	>
		{#if basic}
			{@render tool(Bold, m.fill_bold(), active('bold'), () =>
				editor?.chain().focus().toggleBold().run()
			)}
			{@render tool(Italic, m.fill_italic(), active('italic'), () =>
				editor?.chain().focus().toggleItalic().run()
			)}
			{@render tool(Underline, m.fill_underline(), active('underline'), () =>
				editor?.chain().focus().toggleUnderline().run()
			)}
			<span class="mx-1 h-5 w-px bg-border" aria-hidden="true"></span>
			{@render tool(List, m.fill_bullets(), active('bulletList'), () =>
				editor?.chain().focus().toggleBulletList().run()
			)}
			{@render tool(ListOrdered, m.fill_numbers(), active('orderedList'), () =>
				editor?.chain().focus().toggleOrderedList().run()
			)}
		{/if}
		{#if extended}
			<span class="mx-1 h-5 w-px bg-border" aria-hidden="true"></span>
			{@render tool(Heading3, m.fill_heading3(), active('heading', { level: 3 }), () =>
				editor?.chain().focus().toggleHeading({ level: 3 }).run()
			)}
			{@render tool(Heading4, m.fill_heading4(), active('heading', { level: 4 }), () =>
				editor?.chain().focus().toggleHeading({ level: 4 }).run()
			)}
			{@render tool(Link, m.fill_link(), active('link'), setLink)}
			{@render tool(Table, m.fill_table(), active('table'), () =>
				editor?.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: false }).run()
			)}
		{/if}
		{#if fields.length}
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button
							type="button"
							variant="ghost"
							size="sm"
							class="ml-auto h-8"
							onmousedown={(e: MouseEvent) => e.preventDefault()}
							{...props}
						>
							<Braces />
							{m.fill_insert_field()}
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" class="max-h-72 min-w-48 overflow-y-auto">
					{#each fields as f (f.expr)}
						<DropdownMenu.Item onSelect={() => editor?.chain().focus().insertField(f.expr).run()}>
							{f.label}
							<span class="ml-auto font-mono text-xs text-muted-foreground">{f.expr}</span>
						</DropdownMenu.Item>
					{/each}
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		{/if}
	</div>
	<div
		bind:this={host}
		class="area-editor max-h-[45vh] min-h-32 overflow-y-auto px-3 py-2 text-sm"
		aria-describedby={describedBy}
	></div>
</div>
<div class="mt-2 flex items-center justify-between gap-3 text-sm">
	<Button
		type="button"
		variant="ghost"
		size="sm"
		class="-ml-2 text-muted-foreground"
		disabled={edited === null}
		onclick={reset}
	>
		<RotateCcw />
		{m.fill_reset()}
	</Button>
	<span
		class={cn(
			'text-xs text-muted-foreground tabular-nums',
			maxLength !== null && length > maxLength && 'font-medium text-destructive'
		)}
	>
		{maxLength !== null
			? m.fill_count_max({ count: length, max: maxLength })
			: m.fill_count({ count: length })}
	</span>
</div>

<style>
	.area-editor :global(.area-editor-content) {
		outline: none;
		min-height: 7rem;
	}
	.area-editor :global(.area-editor-content p) {
		margin: 0 0 0.5em;
	}
	.area-editor :global(.area-editor-content ul) {
		list-style: disc;
		padding-left: 1.5em;
	}
	.area-editor :global(.area-editor-content ol) {
		list-style: decimal;
		padding-left: 1.5em;
	}
	.area-editor :global(.area-editor-content h3) {
		font-size: 1.05em;
		font-weight: 600;
		margin: 0.5em 0 0.25em;
	}
	.area-editor :global(.area-editor-content h4) {
		font-weight: 600;
		margin: 0.5em 0 0.25em;
	}
	.area-editor :global(.area-editor-content a) {
		color: var(--color-primary);
		text-decoration: underline;
	}
	.area-editor :global(.area-editor-content table) {
		border-collapse: collapse;
		margin: 0.5em 0;
	}
	.area-editor :global(.area-editor-content td),
	.area-editor :global(.area-editor-content th) {
		border: 1px solid var(--color-border);
		padding: 0.25em 0.5em;
		min-width: 4em;
	}
	.area-editor :global(.field-chip) {
		display: inline-block;
		border-radius: 0.25rem;
		background: rgb(37 99 235 / 0.1);
		color: rgb(29 78 216);
		padding: 0 0.35em;
		font-size: 0.85em;
		line-height: 1.5;
		margin: 0 0.1em;
		user-select: none;
	}
	.area-editor :global(.ProseMirror-selectednode.field-chip) {
		outline: 2px solid rgb(37 99 235);
	}
</style>
