<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/**
	 * Steps through records one at a time: Prev, the record number (type to jump), Next, and the
	 * number of records. `index` counts from 0; the number shown counts from 1.
	 */
	let {
		index = $bindable(0),
		total,
		countLabel
	}: {
		index?: number;
		total: number;
		/** Text beside the buttons, e.g. "Recipients: 5". */
		countLabel: string;
	} = $props();

	/** Jump to the typed number, then show the number actually used. */
	function jump(input: HTMLInputElement) {
		go(Number(input.value) - 1);
		input.value = String(index + 1);
	}

	function go(n: number) {
		if (!Number.isFinite(n)) return;
		index = Math.min(Math.max(Math.round(n), 0), Math.max(total - 1, 0));
	}
</script>

<div class="flex items-center gap-2">
	<Button
		type="button"
		size="sm"
		variant="outline"
		disabled={index <= 0}
		onclick={() => go(index - 1)}
	>
		{m.record_prev()}
	</Button>
	<input
		type="number"
		min="1"
		max={total}
		value={index + 1}
		aria-label={m.record_number()}
		class="h-8 w-14 rounded-md border bg-transparent px-2 text-center text-sm shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-inner-spin-button]:appearance-none"
		onkeydown={(e) => {
			// Jump on Enter, without submitting a surrounding form.
			if (e.key === 'Enter') {
				e.preventDefault();
				jump(e.currentTarget);
			}
		}}
		onchange={(e) => jump(e.currentTarget)}
	/>
	<Button
		type="button"
		size="sm"
		variant="outline"
		disabled={index >= total - 1}
		onclick={() => go(index + 1)}
	>
		{m.record_next()}
	</Button>
	<span class="text-sm whitespace-nowrap text-muted-foreground" aria-live="polite">
		{countLabel}
	</span>
</div>
