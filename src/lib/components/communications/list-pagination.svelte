<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { page as pageState } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/** "1–25 of 120" with a page browser (previous, page numbers, next); hidden when everything fits on one page. */
	type Props = { page: number; pageSize: number; total: number };
	let { page, pageSize, total }: Props = $props();

	const pages = $derived(Math.max(1, Math.ceil(total / pageSize)));
	const first = $derived(total === 0 ? 0 : (page - 1) * pageSize + 1);
	const last = $derived(Math.min(total, page * pageSize));

	/** Page numbers to show: first, last, and two either side of the current page. */
	const numbers = $derived.by(() => {
		const out: (number | null)[] = [];
		for (let n = 1; n <= pages; n++) {
			if (n === 1 || n === pages || Math.abs(n - page) <= 2) out.push(n);
			else if (out[out.length - 1] !== null) out.push(null);
		}
		return out;
	});

	function href(n: number) {
		const url = new URL(pageState.url.href);
		if (n <= 1) url.searchParams.delete('page');
		else url.searchParams.set('page', String(n));
		return url.pathname + url.search;
	}
</script>

{#if pages > 1}
	<nav
		class="flex flex-wrap items-center justify-end gap-1 text-sm"
		aria-label={m.comm_pagination()}
	>
		<span class="mr-3 text-muted-foreground tabular-nums">
			{m.comm_pagination_range({ first, last, total })}
		</span>
		<Button
			variant="outline"
			size="icon"
			href={page > 1 ? href(page - 1) : undefined}
			disabled={page <= 1}
			aria-label={m.comm_pagination_previous()}
			title={m.comm_pagination_previous()}
		>
			<ChevronLeft />
		</Button>
		{#each numbers as n, i (n ?? `gap-${i}`)}
			{#if n === null}
				<span class="px-1 text-muted-foreground" aria-hidden="true">…</span>
			{:else}
				<Button
					variant={n === page ? 'default' : 'ghost'}
					size="icon"
					href={n === page ? undefined : href(n)}
					aria-current={n === page ? 'page' : undefined}
					aria-label={m.comm_pagination_page({ page: n, pages })}
					class="tabular-nums"
				>
					{n}
				</Button>
			{/if}
		{/each}
		<Button
			variant="outline"
			size="icon"
			href={page < pages ? href(page + 1) : undefined}
			disabled={page >= pages}
			aria-label={m.comm_pagination_next()}
			title={m.comm_pagination_next()}
		>
			<ChevronRight />
		</Button>
	</nav>
{/if}
