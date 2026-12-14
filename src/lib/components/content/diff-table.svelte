<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import type { DiffLine } from '#lib/content/diff.js';
	import { m } from '#lib/paraglide/messages.js';
	import { cn } from '#lib/utils.js';

	/** Line diff of two versions of a text (HTML or CSS), with unchanged runs folded. */
	let { diff }: { diff: DiffLine[] } = $props();

	const added = $derived(diff.filter((l) => l.kind === 'added').length);
	const removed = $derived(diff.filter((l) => l.kind === 'removed').length);

	/** Unchanged lines shown around each change; longer unchanged runs are folded. */
	const CONTEXT = 3;
	let showAll = $state(false);

	type Row = { type: 'line'; line: DiffLine } | { type: 'fold'; count: number };
	const rows: Row[] = $derived.by(() => {
		const lines = diff;
		if (showAll) return lines.map((line) => ({ type: 'line' as const, line }));
		const keep = lines.map(() => false);
		lines.forEach((l, i) => {
			if (l.kind === 'same') return;
			for (let j = Math.max(0, i - CONTEXT); j <= Math.min(lines.length - 1, i + CONTEXT); j++) {
				keep[j] = true;
			}
		});
		// Folding a single line saves no space, so show it.
		keep.forEach((k, i) => {
			if (!k && (i === 0 || keep[i - 1]) && (i === keep.length - 1 || keep[i + 1])) keep[i] = true;
		});
		const out: Row[] = [];
		let folded = 0;
		lines.forEach((line, i) => {
			if (keep[i]) {
				if (folded) out.push({ type: 'fold', count: folded });
				folded = 0;
				out.push({ type: 'line', line });
			} else folded++;
		});
		if (folded) out.push({ type: 'fold', count: folded });
		return out;
	});
</script>

<div class="flex flex-wrap items-center justify-between gap-2">
	<p class="text-sm">
		<span class="text-emerald-700 dark:text-emerald-400">
			{m.content_compare_added({ count: added })}
		</span>
		·
		<span class="text-destructive">{m.content_compare_removed({ count: removed })}</span>
	</p>
	<Button variant="outline" size="sm" onclick={() => (showAll = !showAll)}>
		{showAll ? m.content_compare_changes_only() : m.content_compare_show_all()}
	</Button>
</div>
<Card.Root class="overflow-hidden py-0">
	<div class="overflow-x-auto">
		<table class="w-full border-collapse font-mono text-xs leading-5">
			<tbody>
				{#each rows as row, i (i)}
					{#if row.type === 'fold'}
						<tr class="bg-muted/50 text-muted-foreground">
							<td colspan="4" class="px-4 py-1 font-sans">
								{m.content_compare_folded({ count: row.count })}
							</td>
						</tr>
					{:else}
						{@const l = row.line}
						<tr
							class={cn(
								l.kind === 'added' && 'bg-emerald-600/10',
								l.kind === 'removed' && 'bg-destructive/10'
							)}
						>
							<td class="w-12 px-2 text-right text-muted-foreground select-none">
								{l.kind === 'added' ? '' : l.from}
							</td>
							<td class="w-12 px-2 text-right text-muted-foreground select-none">
								{l.kind === 'removed' ? '' : l.to}
							</td>
							<td
								class={cn(
									'w-5 text-center select-none',
									l.kind === 'added' && 'text-emerald-700 dark:text-emerald-400',
									l.kind === 'removed' && 'text-destructive'
								)}
							>
								{l.kind === 'added' ? '+' : l.kind === 'removed' ? '-' : ''}
							</td>
							<td class="pr-4 whitespace-pre [tab-size:2]">{l.text}</td>
						</tr>
					{/if}
				{/each}
			</tbody>
		</table>
	</div>
</Card.Root>
