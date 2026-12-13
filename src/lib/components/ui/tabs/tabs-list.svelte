<script lang="ts">
	import { Tabs as TabsPrimitive } from 'bits-ui';
	import { cn } from '#lib/utils.js';

	let {
		ref = $bindable(null),
		class: className,
		variant = 'default',
		...restProps
	}: TabsPrimitive.ListProps & { variant?: 'default' | 'line' } = $props();
</script>

<TabsPrimitive.List
	bind:ref
	data-slot="tabs-list"
	data-variant={variant}
	class={cn(
		'group/tabs-list inline-flex w-fit items-center justify-center text-muted-foreground',
		variant === 'line'
			? 'h-auto gap-4 rounded-none bg-transparent p-0'
			: 'h-9 rounded-lg bg-muted p-[3px]',
		className
	)}
	{...restProps}
/>
