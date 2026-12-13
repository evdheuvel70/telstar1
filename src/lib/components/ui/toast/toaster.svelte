<script lang="ts">
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Info from '@lucide/svelte/icons/info';
	import X from '@lucide/svelte/icons/x';
	import { m } from '#lib/paraglide/messages.js';
	import { dismissToast, pauseToast, resumeToast, toasts } from './toast-state.svelte.js';

	/** Mounted once, in the app layout. Notifications stack in the bottom-right corner. */
</script>

<section
	aria-label={m.vs_notifications()}
	class="pointer-events-none fixed right-4 bottom-4 z-[100] flex w-[calc(100%-2rem)] max-w-md flex-col gap-2"
>
	{#each toasts as t (t.id)}
		<div
			role={t.kind === 'error' ? 'alert' : 'status'}
			aria-live={t.kind === 'error' ? 'assertive' : 'polite'}
			class="pointer-events-auto flex animate-in items-center gap-3 rounded-lg border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-lg fade-in-0 slide-in-from-bottom-2"
			onmouseenter={() => pauseToast(t.id)}
			onmouseleave={() => resumeToast(t.id)}
			onfocusin={() => pauseToast(t.id)}
			onfocusout={() => resumeToast(t.id)}
		>
			{#if t.kind === 'success'}
				<CircleCheck class="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
			{:else if t.kind === 'error'}
				<CircleAlert class="size-4 shrink-0 text-destructive" aria-hidden="true" />
			{:else}
				<Info class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
			{/if}
			<p class="flex-1">{t.message}</p>
			{#if t.action}
				{@const action = t.action}
				<button
					type="button"
					class="shrink-0 rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
					onclick={() => {
						dismissToast(t.id);
						action.onClick();
					}}
				>
					{action.label}
				</button>
			{/if}
			<button
				type="button"
				class="-mr-1 shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
				aria-label={m.vs_dismiss()}
				title={m.vs_dismiss()}
				onclick={() => dismissToast(t.id)}
			>
				<X class="size-4" />
			</button>
		</div>
	{/each}
</section>
