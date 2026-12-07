<script lang="ts" module>
	import type { Component, Snippet } from 'svelte';

	export type BrowserFolder = { id: string; name: string; subtitle?: string };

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
	import { Input } from '#lib/components/ui/input/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/**
	 * A simple folder browser: breadcrumb, search, action buttons, then one list with the
	 * folders of the current folder first and the items after them. Shared by every section
	 * that keeps things in folders (data models, templates, snippets, styles, media).
	 * Filtering is up to the page: it passes the folders and items to show.
	 */
	type Props = {
		/** Breadcrumb from the section down to the current folder. The last entry is the current page. */
		crumbs: BrowserCrumb[];
		folders: BrowserFolder[];
		items: BrowserItem[];
		folderHref: (id: string) => string;
		itemIcon: Component;
		/** Heading above the items, e.g. "Data models". */
		itemsLabel: string;
		query?: string;
		searchPlaceholder: string;
		emptyText: string;
		/** Buttons on the right of the search box. */
		actions?: Snippet;
		/** Extra controls next to the breadcrumb, e.g. "Edit folder". */
		crumbActions?: Snippet;
	};
	let {
		crumbs,
		folders,
		items,
		folderHref,
		itemIcon: ItemIcon,
		itemsLabel,
		query = $bindable(''),
		searchPlaceholder,
		emptyText,
		actions,
		crumbActions
	}: Props = $props();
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
		{@render crumbActions?.()}
	</div>

	<div class="flex flex-wrap items-center gap-2">
		<div class="relative min-w-48 flex-1">
			<Search
				class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
			/>
			<Input
				type="search"
				bind:value={query}
				placeholder={searchPlaceholder}
				aria-label={searchPlaceholder}
				class="pl-8"
			/>
		</div>
		{@render actions?.()}
	</div>

	{#if folders.length === 0 && items.length === 0}
		<p class="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
			{emptyText}
		</p>
	{/if}

	{#if folders.length}
		<section class="grid gap-1" aria-labelledby="browser-folders">
			<h2 id="browser-folders" class="text-xs font-medium text-muted-foreground">
				{m.folder_tree_label()}
			</h2>
			<ul class="divide-y">
				{#each folders as folder (folder.id)}
					<li>
						<a
							href={folderHref(folder.id)}
							class="flex items-center gap-3 rounded-md px-2 py-3 hover:bg-accent"
						>
							<FolderIcon class="size-5 shrink-0 text-muted-foreground" />
							<span class="min-w-0 flex-1">
								<span class="block truncate text-sm font-medium">{folder.name}</span>
								{#if folder.subtitle}
									<span class="block truncate text-xs text-muted-foreground">
										{folder.subtitle}
									</span>
								{/if}
							</span>
							<ChevronRight class="size-5 shrink-0 text-muted-foreground" />
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if items.length}
		<section class="grid gap-1" aria-labelledby="browser-items">
			<h2 id="browser-items" class="text-xs font-medium text-muted-foreground">{itemsLabel}</h2>
			<ul class="divide-y">
				{#each items as item (item.id)}
					<li>
						<a
							href={item.href}
							class="flex items-center gap-3 rounded-md px-2 py-3 hover:bg-accent"
						>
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
		</section>
	{/if}
</div>
