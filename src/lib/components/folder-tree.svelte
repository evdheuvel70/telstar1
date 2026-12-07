<script lang="ts">
	import Folder from '@lucide/svelte/icons/folder';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import type { FolderNode } from '#lib/folders.js';
	import { cn } from '#lib/utils.js';
	import Self from './folder-tree.svelte';

	type Props = {
		nodes: FolderNode[];
		currentId: string | null;
		/** The current folder and its ancestors (shown with an open folder icon). */
		openIds: Set<string>;
		hrefFor: (id: string) => string;
		counts?: Record<string, number>;
	};
	let { nodes, currentId, openIds, hrefFor, counts = {} }: Props = $props();
</script>

<ul class="grid gap-0.5">
	{#each nodes as node (node.id)}
		{@const active = node.id === currentId}
		{@const open = openIds.has(node.id)}
		<li>
			<a
				href={hrefFor(node.id)}
				class={cn(
					'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent',
					active && 'bg-accent font-medium'
				)}
				style:padding-left="{0.5 + node.depth * 1}rem"
				aria-current={active ? 'page' : undefined}
			>
				{#if open}
					<FolderOpen class="size-4 shrink-0 text-muted-foreground" />
				{:else}
					<Folder class="size-4 shrink-0 text-muted-foreground" />
				{/if}
				<span class="truncate">{node.name}</span>
				{#if counts[node.id]}
					<span class="ml-auto text-xs text-muted-foreground">{counts[node.id]}</span>
				{/if}
			</a>
			{#if node.children.length}
				<Self nodes={node.children} {currentId} {openIds} {hrefFor} {counts} />
			{/if}
		</li>
	{/each}
</ul>
