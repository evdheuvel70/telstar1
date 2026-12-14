<script lang="ts" module>
	export type FlowStep = 'template' | 'data' | 'mapping' | 'fields' | 'submit';
</script>

<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { m } from '#lib/paraglide/messages.js';
	import { communicationPaths } from '#lib/paths.js';
	import { cn } from '#lib/utils.js';

	/**
	 * Steps of the new-communication flow. The data file and mapping steps only appear when the
	 * template's data model has database fields. Steps that can't be opened yet are shown, unlinked.
	 */

	type Props = {
		current: FlowStep;
		/** Draft id; without it (the template picker) no step links anywhere. */
		draftId?: string;
		needsData: boolean;
		hasFile?: boolean;
		mappingDone?: boolean;
		fieldsDone?: boolean;
	};
	let {
		current,
		draftId,
		needsData,
		hasFile = false,
		mappingDone = false,
		fieldsDone = false
	}: Props = $props();

	const steps = $derived.by(() => {
		const all: { id: FlowStep; label: string; done: boolean; href?: string }[] = [
			{ id: 'template', label: m.comm_step_template(), done: !!draftId },
			...(needsData
				? [
						{
							id: 'data' as const,
							label: m.comm_step_data(),
							done: hasFile,
							href: draftId && communicationPaths.data(draftId)
						},
						{
							id: 'mapping' as const,
							label: m.comm_step_mapping(),
							done: mappingDone,
							href: draftId && hasFile ? communicationPaths.mapping(draftId) : undefined
						}
					]
				: []),
			{
				id: 'fields',
				label: m.comm_step_fields(),
				done: fieldsDone,
				href: draftId && communicationPaths.fields(draftId)
			},
			{
				id: 'submit',
				label: m.comm_step_submit(),
				done: false,
				href:
					draftId && fieldsDone && (!needsData || mappingDone)
						? communicationPaths.submit(draftId)
						: undefined
			}
		];
		return all;
	});
</script>

<nav aria-label={m.comm_steps_label()}>
	<ol class="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
		{#each steps as step, i (step.id)}
			{@const isCurrent = step.id === current}
			<li class="flex items-center gap-2">
				{#if i > 0}<span class="h-px w-6 bg-border" aria-hidden="true"></span>{/if}
				<svelte:element
					this={step.href && !isCurrent ? 'a' : 'span'}
					href={step.href && !isCurrent ? step.href : undefined}
					aria-current={isCurrent ? 'step' : undefined}
					class={cn(
						'flex items-center gap-2 rounded-md px-1 py-0.5',
						isCurrent ? 'font-medium text-foreground' : 'text-muted-foreground',
						step.href && !isCurrent && 'hover:text-foreground'
					)}
				>
					<span
						class={cn(
							'flex size-6 items-center justify-center rounded-full border text-xs',
							isCurrent && 'border-primary bg-primary text-primary-foreground',
							!isCurrent && step.done && 'border-primary text-primary'
						)}
					>
						{#if step.done && !isCurrent}<Check class="size-3.5" />{:else}{i + 1}{/if}
					</span>
					{step.label}
				</svelte:element>
			</li>
		{/each}
	</ol>
</nav>
