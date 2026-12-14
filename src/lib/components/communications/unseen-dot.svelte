<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { cn } from '#lib/utils.js';

	/** Red dot for changes the user has not seen yet. */
	let { class: className }: { class?: string } = $props();
</script>

<span
	class={cn('inline-block size-2 shrink-0 rounded-full bg-red-500', className)}
	role="img"
	aria-label={m.comm_unseen()}
	title={m.comm_unseen()}
></span>
