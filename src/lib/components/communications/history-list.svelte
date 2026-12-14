<script lang="ts">
	import { eventLabel } from '#lib/communications/lifecycle.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { HistoryEvent } from '#lib/server/communications/lists.js';

	/** A communication's history, newest first: what happened, who did it, and notes. */
	let { events }: { events: HistoryEvent[] } = $props();

	const ordered = $derived([...events].reverse());
	const formatDate = (iso: string) =>
		new Date(iso).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });
	const deleted = (e: HistoryEvent) =>
		typeof e.details.deletedRecords === 'number' ? e.details.deletedRecords : null;
	const locked = (e: HistoryEvent) => !!e.details.lockedVersions;
</script>

<ol class="grid gap-4">
	{#each ordered as e (e.id)}
		<li class="grid grid-cols-[auto_1fr] gap-3 text-sm">
			<span
				class="mt-1.5 size-2 rounded-full {e.action === 'rejected'
					? 'bg-destructive'
					: 'bg-muted-foreground/50'}"
				aria-hidden="true"
			></span>
			<div class="grid gap-0.5">
				<p>
					<span class="font-medium">{eventLabel[e.action]?.() ?? e.action}</span>
					{#if e.actorName}<span class="text-muted-foreground">· {e.actorName}</span>{/if}
				</p>
				<p class="text-xs text-muted-foreground">{formatDate(e.createdAt)}</p>
				{#if e.notes}
					<p class="mt-1 rounded-md bg-muted px-3 py-2 whitespace-pre-wrap">{e.notes}</p>
				{/if}
				{#if locked(e)}
					<p class="text-xs text-muted-foreground">{m.comm_event_locked()}</p>
				{/if}
				{#if deleted(e) !== null}
					<p class="text-xs text-muted-foreground">
						{m.comm_event_data_deleted({ count: deleted(e) ?? 0 })}
					</p>
				{/if}
			</div>
		</li>
	{/each}
</ol>
