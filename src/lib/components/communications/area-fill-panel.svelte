<!--
	The area panel of the Fill in fields step: shows the selected content area, as the one shared
	rich-text editor (editable areas) or as the choice controls. Previous and Next step through
	the areas in document order.
-->
<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import MousePointerClick from '@lucide/svelte/icons/mouse-pointer-click';
	import AreaTextEditor from '#lib/components/rich-text/area-text-editor.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		areaFormatting,
		chosenOptions,
		type AreaValue,
		type AreaValueError
	} from '#lib/communications/content-values.js';
	import type { ContentArea, OfferedOption } from '#lib/content/areas.js';
	import { translate } from '#lib/data-models/definition.js';
	import { m } from '#lib/paraglide/messages.js';
	import { cn } from '#lib/utils.js';

	type Props = {
		area: ContentArea | null;
		index: number;
		count: number;
		value: AreaValue | undefined;
		standard: string;
		offered: OfferedOption[];
		error: AreaValueError | undefined;
		fields: { expr: string; label: string }[];
		locale: string;
		defaultLocale: string;
		onchange: (value: AreaValue | undefined) => void;
		onstep: (delta: number) => void;
		onstart: () => void;
	};
	let {
		area,
		index,
		count,
		value,
		standard,
		offered,
		error,
		fields,
		locale,
		defaultLocale,
		onchange,
		onstep,
		onstart
	}: Props = $props();

	const t = (text: Record<string, string>) => translate(text, locale, defaultLocale);
	const optionLabel = (o: OfferedOption) => t(o.label) || o.name || m.fill_option_unnamed();
	/** The first words of an option's text, as plain text. */
	const excerpt = (html: string) => {
		const text = html
			.replace(/\{\{[^}]*\}\}/g, '…')
			.replace(/<[^>]*>/g, ' ')
			.replace(/&nbsp;/g, ' ')
			.replace(/\s+/g, ' ')
			.trim();
		return text.length > 220 ? `${text.slice(0, 220)}…` : text;
	};

	const chosen = $derived(area?.type === 'choice' ? chosenOptions(area, value, offered) : []);
	const chosenKeys = $derived(new Set(chosen.map((o) => o.key)));
	const max = $derived(area?.mode === 'multiple' ? area.max : 1);

	function setChosen(list: OfferedOption[]) {
		onchange({
			selected: list.map((o) =>
				o.optionId ? { optionId: o.optionId } : { itemId: o.itemId ?? undefined }
			)
		});
	}
	function toggle(o: OfferedOption, on: boolean) {
		if (!area) return;
		if (area.mode !== 'multiple') setChosen(on ? [o] : []);
		else if (on) setChosen([...chosen, o]);
		else setChosen(chosen.filter((c) => c.key !== o.key));
	}
	function move(i: number, delta: number) {
		const list = [...chosen];
		const j = i + delta;
		if (j < 0 || j >= list.length) return;
		[list[i], list[j]] = [list[j], list[i]];
		setChosen(list);
	}

	const errorText = $derived(
		!area || !error
			? ''
			: error === 'max_length'
				? m.fill_error_max_length({ max: area.maxLength ?? 0 })
				: error === 'max'
					? m.fill_error_max({ max: max ?? 0 })
					: error === 'min'
						? m.fill_error_min({ min: area.min ?? 0 })
						: area.type === 'choice'
							? m.fill_error_choose()
							: m.fill_error_required()
	);
	const modified = $derived(!!value && 'state' in value);
	const choiceHint = $derived(
		!area || area.type !== 'choice'
			? ''
			: area.mode === 'single'
				? m.fill_hint_single()
				: area.mode === 'optional'
					? m.fill_hint_optional()
					: max !== null
						? m.fill_hint_multiple_max({ max })
						: m.fill_hint_multiple()
	);
</script>

<section
	class={cn(
		'rounded-xl border bg-card p-4 shadow-xs',
		area && 'border-blue-500/70 ring-1 ring-blue-500/30'
	)}
	aria-label={m.fill_panel()}
>
	{#if !area}
		<div class="grid justify-items-center gap-3 py-6 text-center text-sm text-muted-foreground">
			<MousePointerClick class="size-6" aria-hidden="true" />
			<p>{m.fill_panel_empty()}</p>
			<Button type="button" variant="outline" size="sm" onclick={onstart} disabled={count === 0}>
				{m.fill_panel_start()}
			</Button>
		</div>
	{:else}
		<header class="flex items-center gap-2">
			<h2 class="font-medium" id="area-panel-title">
				{t(area.label) || area.name}{#if area.required}<span
						class="text-destructive"
						aria-hidden="true"
					>
						*
					</span>{/if}
			</h2>
			{#if modified}
				<Badge
					variant="outline"
					class="border-amber-500/50 bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
				>
					{m.fill_status_modified()}
				</Badge>
			{/if}
			<div class="ml-auto flex items-center gap-1 text-sm text-muted-foreground">
				<Button
					type="button"
					variant="ghost"
					size="icon"
					class="size-8"
					aria-label={m.fill_previous()}
					title={m.fill_previous()}
					disabled={index === 0}
					onclick={() => onstep(-1)}
				>
					<ChevronLeft />
				</Button>
				<span class="tabular-nums">{m.fill_position({ n: index + 1, count })}</span>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					class="size-8"
					aria-label={m.fill_next()}
					title={m.fill_next()}
					disabled={index === count - 1}
					onclick={() => onstep(1)}
				>
					<ChevronRight />
				</Button>
			</div>
		</header>
		{#if t(area.help) || choiceHint}
			<p id="area-panel-help" class="mt-1 mb-3 text-sm text-muted-foreground">
				{t(area.help) || choiceHint}
			</p>
		{:else}
			<div class="mb-3"></div>
		{/if}

		{#if area.type === 'editable'}
			<AreaTextEditor
				areaKey={area.id || area.key}
				label={t(area.label) || area.name}
				formatting={areaFormatting(area)}
				{standard}
				edited={value && 'state' in value ? value.html : null}
				fields={area.fields ? fields : []}
				maxLength={area.maxLength}
				invalid={!!error}
				describedBy={errorText ? 'area-panel-error' : undefined}
				onchange={(html: string | null) =>
					onchange(html === null ? undefined : { state: 'edited', html })}
			/>
		{:else if area.mode === 'optional'}
			{@const o = offered[0]}
			{#if o}
				<label
					class="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-checked:border-primary"
				>
					<input
						type="checkbox"
						role="switch"
						class="mt-1 size-4 accent-primary"
						checked={chosenKeys.has(o.key)}
						onchange={(e) => toggle(o, e.currentTarget.checked)}
					/>
					<span class="grid gap-1">
						<span class="font-medium">{m.fill_include({ label: optionLabel(o) })}</span>
						<span class="text-sm text-muted-foreground">{excerpt(o.html)}</span>
					</span>
				</label>
			{/if}
		{:else}
			<div
				class="grid gap-2"
				role={area.mode === 'single' ? 'radiogroup' : 'group'}
				aria-labelledby="area-panel-title"
			>
				{#each offered as o (o.key)}
					{@const isChosen = chosenKeys.has(o.key)}
					{@const full =
						area.mode === 'multiple' && max !== null && chosen.length >= max && !isChosen}
					<label
						class={cn(
							'flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-checked:border-primary has-checked:bg-accent/50',
							full && 'cursor-not-allowed opacity-60'
						)}
					>
						<input
							type={area.mode === 'single' ? 'radio' : 'checkbox'}
							name="area-choice"
							class="mt-1 size-4 accent-primary"
							checked={isChosen}
							disabled={full}
							onchange={(e) => toggle(o, e.currentTarget.checked)}
						/>
						<span class="grid gap-1">
							<span class="font-medium">{optionLabel(o)}</span>
							<span class="text-sm text-muted-foreground">{excerpt(o.html)}</span>
						</span>
					</label>
				{:else}
					<p class="text-sm text-muted-foreground">{m.fill_no_options()}</p>
				{/each}
			</div>
			{#if area.mode === 'multiple' && area.reorder && chosen.length > 1}
				<div class="mt-4 grid gap-1">
					<p class="text-sm font-medium">{m.fill_order()}</p>
					{#each chosen as o, i (o.key)}
						<div class="flex items-center gap-2 rounded-md border px-2 py-1 text-sm">
							<span class="w-5 text-muted-foreground tabular-nums">{i + 1}.</span>
							<span class="flex-1 truncate">{optionLabel(o)}</span>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								class="size-7"
								aria-label={m.common_move_up()}
								disabled={i === 0}
								onclick={() => move(i, -1)}
							>
								<ArrowUp />
							</Button>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								class="size-7"
								aria-label={m.common_move_down()}
								disabled={i === chosen.length - 1}
								onclick={() => move(i, 1)}
							>
								<ArrowDown />
							</Button>
						</div>
					{/each}
				</div>
			{/if}
		{/if}
		{#if errorText}
			<p id="area-panel-error" role="alert" class="mt-2 text-sm text-destructive">{errorText}</p>
		{/if}
	{/if}
</section>
