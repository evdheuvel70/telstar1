<script lang="ts">
	import { enhance } from '$app/forms';
	import FileText from '@lucide/svelte/icons/file-text';
	import Search from '@lucide/svelte/icons/search';
	import { sectionCrumbs } from '#lib/breadcrumbs.js';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { appPath, communicationPaths } from '#lib/paths.js';
	import { cn } from '#lib/utils.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// svelte-ignore state_referenced_locally
	let selected = $state<string | null>(form?.templateId ?? data.selected);
	let query = $state('');
	let starting = $state(false);
	let formEl = $state<HTMLFormElement>();

	const crumbs = sectionCrumbs({
		navHref: '/communications/new',
		folderHref: () => communicationPaths.new()
	});

	const visible = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return data.templates;
		return data.templates.filter(
			(t) => t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
		);
	});
</script>

<svelte:head><title>{m.nav_new_communication()} · Telstar1</title></svelte:head>

<PageHeader {crumbs} title={m.nav_new_communication()} description={m.comm_new_description()} />

{#if data.templates.length === 0}
	<div class="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
		{m.comm_new_none()}
	</div>
{:else}
	<form
		bind:this={formEl}
		method="POST"
		action="?/start"
		class="grid gap-6"
		use:enhance={() => {
			starting = true;
			return async ({ update }) => {
				await update({ navigate: false });
				starting = false;
			};
		}}
	>
		{#if data.templates.length > 8}
			<div class="relative max-w-sm">
				<Search
					class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
				/>
				<Input
					type="search"
					bind:value={query}
					placeholder={m.comm_new_search()}
					aria-label={m.comm_new_search()}
					class="pl-8"
				/>
			</div>
		{/if}

		<div
			role="radiogroup"
			aria-label={m.comm_templates_label()}
			class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5"
		>
			{#each visible as template (template.id)}
				{@const isSelected = selected === template.id}
				<label
					class={cn(
						'flex min-h-44 cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 p-4 text-center transition-colors',
						'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
						isSelected
							? 'border-primary bg-background'
							: 'border-transparent bg-muted hover:border-border'
					)}
					ondblclick={() => formEl?.requestSubmit()}
				>
					<input
						type="radio"
						name="templateId"
						value={template.id}
						bind:group={selected}
						class="sr-only"
					/>
					<FileText
						class={cn('size-9', isSelected ? 'text-primary' : 'text-muted-foreground')}
						strokeWidth={1.5}
					/>
					<span class={cn('text-base leading-snug', isSelected && 'font-semibold')}>
						{template.name}
					</span>
					{#if template.description}
						<span class="line-clamp-2 text-xs text-muted-foreground">{template.description}</span>
					{/if}
				</label>
			{:else}
				<p class="col-span-full text-sm text-muted-foreground">{m.comm_new_no_match()}</p>
			{/each}
		</div>

		{#if form?.error === 'template'}
			<p class="text-sm text-destructive">{m.comm_error_template()}</p>
		{/if}

		<div class="flex justify-end gap-3">
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- appPath resolves -->
			<Button variant="ghost" href={appPath('/')}>{m.common_cancel()}</Button>
			<Button type="submit" class="min-w-28" disabled={!selected || starting}>
				{m.comm_start()}
			</Button>
		</div>
	</form>
{/if}
