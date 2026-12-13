<script lang="ts" module>
	import type { Component, Snippet } from 'svelte';

	export type BrowserFolder = {
		id: string;
		name: string;
		/** Small line under the name, e.g. the parent folder in search results. */
		subtitle?: string;
		/** Shown on the right, e.g. "3 items". */
		meta?: string;
	};

	export type BrowserItem = {
		id: string;
		name: string;
		href: string;
		/** Small line under the name, e.g. a description or the folder it is in. */
		subtitle?: string;
		/** Shown on the right, e.g. "9 fields · v2". */
		meta?: string;
		/** Optional badge after the name. */
		badge?: string;
	};

	export type BrowserCrumb = { label: string; href?: string };
</script>

<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import FolderIcon from '@lucide/svelte/icons/folder';
	import Search from '@lucide/svelte/icons/search';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/**
	 * A simple folder browser: breadcrumb, a toolbar (actions left, search right), then one
	 * list with the folders first and the items after them. Shared by every section that keeps
	 * things in folders (data models, templates, snippets, styles, media).
	 * Filtering and sorting are up to the page: it passes the folders and items to show.
	 */
	type Props = {
		/** Breadcrumb from the section down to the current folder. The last entry is the current page. */
		crumbs: BrowserCrumb[];
		folders: BrowserFolder[];
		items: BrowserItem[];
		folderHref: (id: string) => string;
		itemIcon: Component;
		query?: string;
		searchPlaceholder: string;
		emptyText: string;
		/** Buttons on the left of the toolbar, e.g. "New data model", "New folder". */
		actions?: Snippet;
		/** Object actions at the right of the breadcrumb row, e.g. Edit folder and a menu. */
		crumbActions?: Snippet;
	};
	let {
		crumbs,
		folders,
		items,
		folderHref,
		itemIcon: ItemIcon,
		query = $bindable(''),
		searchPlaceholder,
		emptyText,
		actions,
		crumbActions
	}: Props = $props();

	const rowClass =
		'flex min-h-14 items-center gap-3 px-4 py-2.5 outline-none hover:bg-accent focus-visible:bg-accent';
</script>

<div class="grid gap-4">
	<div class="flex flex-wrap items-center gap-2">
		<nav aria-label={m.folder_breadcrumb_label()}>
			<ol class="flex flex-wrap items-center gap-1.5 text-sm">
				{#each crumbs as crumb, i (i)}
					{#if i > 0}
						<li aria-hidden="true" class="text-muted-foreground">/</li>
					{/if}
					<li>
						{#if crumb.href && i < crumbs.length - 1}
							<a href={crumb.href} class="text-muted-foreground hover:text-foreground">
								{crumb.label}
							</a>
						{:else}
							<span
								class={i === crumbs.length - 1 ? 'font-medium' : 'text-muted-foreground'}
								aria-current={i === crumbs.length - 1 ? 'page' : undefined}
							>
								{crumb.label}
							</span>
						{/if}
					</li>
				{/each}
			</ol>
		</nav>
		{#if crumbActions}
			<!-- Object actions at the far right, as in the data model editor header. -->
			<div class="ml-auto flex items-center gap-2">{@render crumbActions()}</div>
		{/if}
	</div>

	<!-- Toolbar: same layout as the data model editor's. -->
	<div class="flex flex-wrap items-center gap-2">
		{@render actions?.()}
		<div class="relative w-full sm:ml-auto sm:w-[300px]">
			<Search
				class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
			/>
			<Input
				type="search"
				bind:value={query}
				placeholder={searchPlaceholder}
				aria-label={searchPlaceholder}
				class="h-8 pl-8"
			/>
		</div>
	</div>

	<Card.Root class="gap-0 overflow-hidden py-0">
		{#if folders.length === 0 && items.length === 0}
			<p class="p-10 text-center text-sm text-muted-foreground">{emptyText}</p>
		{:else}
			<ul class="divide-y">
				{#each folders as folder (folder.id)}
					<li>
						<a href={folderHref(folder.id)} class={rowClass}>
							<FolderIcon class="size-5 shrink-0 text-muted-foreground" />
							<span class="min-w-0 flex-1">
								<span class="block truncate text-sm font-medium">{folder.name}</span>
								{#if folder.subtitle}
									<span class="block truncate text-xs text-muted-foreground">
										{folder.subtitle}
									</span>
								{/if}
							</span>
							{#if folder.meta}
								<span class="hidden shrink-0 text-xs text-muted-foreground sm:block">
									{folder.meta}
								</span>
							{/if}
							<ChevronRight class="size-5 shrink-0 text-muted-foreground" />
						</a>
					</li>
				{/each}
				{#each items as item (item.id)}
					<li>
						<a href={item.href} class={rowClass}>
							<ItemIcon class="size-5 shrink-0 text-muted-foreground" />
							<span class="min-w-0 flex-1">
								<span class="flex items-center gap-2">
									<span class="truncate text-sm font-medium">{item.name}</span>
									{#if item.badge}<Badge variant="secondary">{item.badge}</Badge>{/if}
								</span>
								{#if item.subtitle}
									<span class="block truncate text-xs text-muted-foreground">
										{item.subtitle}
									</span>
								{/if}
							</span>
							{#if item.meta}
								<span class="hidden shrink-0 text-xs text-muted-foreground sm:block">
									{item.meta}
								</span>
							{/if}
							<ChevronRight class="size-5 shrink-0 text-muted-foreground" />
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</Card.Root>
</div>
