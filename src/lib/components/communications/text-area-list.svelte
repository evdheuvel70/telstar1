<!--
	"Text areas" on the Fill in fields step: every content area in document order with its status
	(Standard, Modified, Chosen 2 of 3, Required). Clicking a row selects the area, as clicking
	it in the preview does. It is also the route through the document for keyboard and screen
	reader users.
-->
<script lang="ts">
	import { areaIcon } from '#lib/content/area-messages.js';
	import { m } from '#lib/paraglide/messages.js';
	import { cn } from '#lib/utils.js';
	import type { AreaRow } from './fill-types.js';

	type Props = {
		rows: AreaRow[];
		selected: string | null;
		onselect: (key: string) => void;
		/** The caller shows its own heading (e.g. a tab). */
		hideTitle?: boolean;
	};
	let { rows, selected, onselect, hideTitle = false }: Props = $props();

	const iconOf = (type: AreaRow['type']) =>
		areaIcon(
			type === 'editable'
				? { type: 'editable', mode: '' }
				: { type: 'choice', mode: type.slice('choice-'.length) }
		);
</script>

<section class="grid gap-2" aria-labelledby="text-areas-title">
	<h2 id="text-areas-title" class={hideTitle ? 'sr-only' : 'text-sm font-medium'}>
		{m.fill_text_areas()}
	</h2>
	<ul class="overflow-hidden rounded-lg border">
		{#each rows as row (row.key)}
			{@const Icon = iconOf(row.type)}
			{@const isSelected = row.key === selected}
			<li class="border-b last:border-b-0">
				<button
					type="button"
					class={cn(
						'flex w-full items-center gap-3 border-l-2 border-transparent px-3 py-2 text-left text-sm outline-none hover:bg-muted/50 focus-visible:bg-muted/60',
						isSelected && 'border-l-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
					)}
					aria-current={isSelected ? 'true' : undefined}
					onclick={() => onselect(row.key)}
				>
					<Icon class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
					<span class="truncate font-medium">{row.label}</span>
					<span class="truncate text-xs text-muted-foreground">{row.hint}</span>
					<span
						class={cn(
							'ml-auto shrink-0 rounded-md px-2 py-0.5 text-xs font-medium',
							row.status.tone === 'neutral' && 'bg-muted text-foreground',
							row.status.tone === 'modified' &&
								'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
							row.status.tone === 'problem' &&
								'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
						)}
					>
						{row.status.text}
					</span>
				</button>
			</li>
		{/each}
	</ul>
</section>
