<script lang="ts">
	import MessageSquareWarning from '@lucide/svelte/icons/message-square-warning';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	/** Why a communication was rejected: who reviewed it, when, and their notes. */
	type Props = { reviewer: string; at: string; notes: string | null };
	let { reviewer, at, notes }: Props = $props();

	const when = $derived(
		new Date(at).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' })
	);
</script>

<div
	class="flex gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm"
	role="note"
>
	<MessageSquareWarning class="mt-0.5 size-4 shrink-0 text-destructive" />
	<div class="grid gap-1">
		<p class="font-medium">{m.comm_rejected_by({ name: reviewer || '?', date: when })}</p>
		{#if notes}<p class="whitespace-pre-wrap">{notes}</p>{/if}
		<p class="text-muted-foreground">{m.comm_rejected_hint()}</p>
	</div>
</div>
