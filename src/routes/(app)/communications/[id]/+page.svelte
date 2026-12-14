<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import Archive from '@lucide/svelte/icons/archive';
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import Factory from '@lucide/svelte/icons/factory';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import X from '@lucide/svelte/icons/x';
	import { sectionCrumbs } from '#lib/breadcrumbs.js';
	import { LIST_HREF, listOf, type CommAction } from '#lib/communications/lifecycle.js';
	import {
		FieldValuesSummary,
		HistoryList,
		RecipientPreview,
		StatusBadge
	} from '#lib/components/communications/index.js';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { communicationPaths } from '#lib/paths.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// Opening it marks it seen (on the server); refresh the sidebar dots.
	onMount(() => invalidate('app:unseen'));

	const comm = $derived(data.communication);
	const listHref = $derived(
		LIST_HREF[
			!data.isCreator && comm.status === 'pending_approval' ? 'approvals' : listOf(comm.status)
		]
	);
	const crumbs = $derived([
		...sectionCrumbs({ navHref: listHref, folderHref: () => communicationPaths.list(listHref) }),
		{ label: comm.title }
	]);

	const formatDate = (iso: string) =>
		new Date(iso).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });

	/** Steps that open a dialog first (notes or a warning); the rest post straight away. */
	let dialog = $state<CommAction | null>(null);
	let busy = $state(false);

	const production = $derived(
		data.actions.filter((a) => a === 'queue' || a === 'start_production' || a === 'mark_sent')
	);
	const has = (a: CommAction) => data.actions.includes(a);

	const productionLabel: Partial<Record<CommAction, () => string>> = {
		queue: m.comm_action_queue,
		start_production: m.comm_action_start_production,
		mark_sent: m.comm_action_mark_sent
	};
	const dialogText: Partial<
		Record<CommAction, { title: () => string; text: () => string; button: () => string }>
	> = {
		approve: {
			title: m.comm_approve_title,
			text: m.comm_approve_text,
			button: m.comm_action_approve
		},
		reject: { title: m.comm_reject_title, text: m.comm_reject_text, button: m.comm_action_reject },
		withdraw: {
			title: m.comm_withdraw_title,
			text: m.comm_withdraw_text,
			button: m.comm_action_withdraw
		},
		archive: {
			title: m.comm_archive_title,
			text: m.comm_archive_text,
			button: m.comm_action_archive
		}
	};

	const errorText = $derived(
		form && 'error' in form
			? form.error === 'notes_required'
				? m.comm_reject_notes_required()
				: form.error === 'wrong_status'
					? m.comm_err_wrong_status()
					: m.comm_err_not_allowed()
			: null
	);

	let duplicateForm = $state<HTMLFormElement>();
	let stepForm = $state<HTMLFormElement>();
	let stepAction = $state<CommAction | ''>('');
	/** Posts a step that needs no dialog (production steps, for testing). */
	async function post(action: CommAction) {
		stepAction = action;
		await tick();
		stepForm?.requestSubmit();
	}

	const submit = () => {
		busy = true;
		return async ({
			update,
			result
		}: {
			update: (o?: { reset?: boolean }) => Promise<void>;
			result: { type: string };
		}) => {
			await update({ reset: result.type === 'success' });
			busy = false;
			if (result.type === 'success') dialog = null;
		};
	};
</script>

<svelte:head><title>{comm.title} · Telstar1</title></svelte:head>

<div class="grid gap-6">
	<PageHeader {crumbs} title={comm.title}>
		{#snippet badges()}
			<StatusBadge status={comm.status} />
		{/snippet}
		{#snippet actions()}
			{#if has('withdraw')}
				<Button variant="outline" onclick={() => (dialog = 'withdraw')}>
					<Undo2 />
					{m.comm_action_withdraw()}
				</Button>
			{/if}
			{#if has('reject')}
				<Button variant="outline" onclick={() => (dialog = 'reject')}>
					<X />
					{m.comm_action_reject()}
				</Button>
			{/if}
			{#if has('approve')}
				<Button onclick={() => (dialog = 'approve')}>
					<Check />
					{m.comm_action_approve()}
				</Button>
			{/if}
			{#if has('archive')}
				<Button variant="outline" onclick={() => (dialog = 'archive')}>
					<Archive />
					{m.comm_action_archive()}
				</Button>
			{/if}
			{#if production.length || data.canDuplicate}
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button
								variant="outline"
								size="icon"
								aria-label={m.common_more_actions()}
								title={m.common_more_actions()}
								{...props}
							>
								<EllipsisVertical />
							</Button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="end" class="min-w-56">
						{#if data.canDuplicate}
							<DropdownMenu.Item onSelect={() => duplicateForm?.requestSubmit()}>
								<Copy />
								{m.comm_action_duplicate()}
							</DropdownMenu.Item>
						{/if}
						{#if production.length}
							{#if data.canDuplicate}<DropdownMenu.Separator />{/if}
							<DropdownMenu.Label class="text-xs font-normal text-muted-foreground">
								{m.comm_production_test()}
							</DropdownMenu.Label>
							{#each production as action (action)}
								<DropdownMenu.Item onSelect={() => post(action)}>
									<Factory />
									{productionLabel[action]?.()}
								</DropdownMenu.Item>
							{/each}
						{/if}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			{/if}
		{/snippet}
	</PageHeader>

	{#if errorText && !dialog}
		<p class="text-sm text-destructive" role="alert">{errorText}</p>
	{/if}

	<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
		<div class="grid gap-4">
			<Card.Root>
				<Card.Header>
					<Card.Title>{m.comm_summary()}</Card.Title>
				</Card.Header>
				<Card.Content>
					<dl class="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[minmax(8rem,auto)_1fr]">
						<dt class="text-muted-foreground">{m.comm_col_template()}</dt>
						<dd>{data.template.name}</dd>
						<dt class="text-muted-foreground">{m.comm_col_created_by()}</dt>
						<dd>{data.createdByName}</dd>
						{#if comm.submittedAt}
							<dt class="text-muted-foreground">{m.comm_submitted_at()}</dt>
							<dd>{formatDate(comm.submittedAt)}</dd>
						{/if}
						<dt class="text-muted-foreground">{m.comm_col_recipients()}</dt>
						<dd>
							{comm.recipientCount ?? data.dataFile?.rowCount ?? '–'}
							{#if comm.status === 'archived'}
								<span class="text-muted-foreground">· {m.comm_data_deleted_archive()}</span>
							{/if}
						</dd>
						<dt class="text-muted-foreground">{m.comm_content_versions()}</dt>
						<dd>
							{#if comm.lockedVersions}
								{m.comm_versions_locked({ date: formatDate(comm.lockedVersions.resolvedAt) })}
							{:else}
								{m.comm_versions_latest()}
							{/if}
						</dd>
					</dl>
				</Card.Content>
			</Card.Root>

			<Card.Root>
				<Card.Header>
					<Card.Title>{m.comm_fields_card()}</Card.Title>
				</Card.Header>
				<Card.Content>
					<FieldValuesSummary
						definition={data.definition}
						values={data.fieldValues}
						defaultLocale={data.defaultLocale}
					/>
				</Card.Content>
			</Card.Root>

			{#if data.fields.length && data.preview.length}
				<Card.Root>
					<Card.Header>
						<Card.Title>{m.comm_overview_recipients()}</Card.Title>
						<Card.Description>
							{m.comm_recipient_preview_text({
								shown: data.preview.length,
								count: data.dataFile?.rowCount ?? 0
							})}
						</Card.Description>
					</Card.Header>
					<Card.Content>
						<RecipientPreview
							fields={data.fields}
							rows={data.preview}
							defaultLocale={data.defaultLocale}
						/>
					</Card.Content>
				</Card.Root>
			{/if}
		</div>

		<Card.Root>
			<Card.Header>
				<Card.Title>{m.comm_history()}</Card.Title>
			</Card.Header>
			<Card.Content>
				<HistoryList events={data.history} />
			</Card.Content>
		</Card.Root>
	</div>
</div>

<form method="POST" action="?/duplicate" bind:this={duplicateForm} use:enhance hidden></form>
<form method="POST" action="?/transition" bind:this={stepForm} use:enhance hidden>
	<input type="hidden" name="action" value={stepAction} />
</form>

<Dialog.Root open={dialog !== null} onOpenChange={(open) => !open && (dialog = null)}>
	<Dialog.Content>
		{#if dialog && dialogText[dialog]}
			{@const text = dialogText[dialog]}
			<form method="POST" action="?/transition" class="grid gap-4" use:enhance={submit}>
				<input type="hidden" name="action" value={dialog} />
				<Dialog.Header>
					<Dialog.Title>{text?.title()}</Dialog.Title>
					<Dialog.Description>{text?.text()}</Dialog.Description>
				</Dialog.Header>
				{#if dialog === 'approve' || dialog === 'reject'}
					<div class="grid gap-2">
						<Label for="review-notes">
							{dialog === 'reject' ? m.comm_review_notes_required() : m.comm_review_notes()}
						</Label>
						<Textarea
							id="review-notes"
							name="notes"
							rows={5}
							maxlength={4000}
							required={dialog === 'reject'}
						/>
					</div>
				{/if}
				{#if errorText}
					<p class="text-sm text-destructive" role="alert">{errorText}</p>
				{/if}
				<Dialog.Footer>
					<Button variant="outline" onclick={() => (dialog = null)}>{m.common_cancel()}</Button>
					<Button
						type="submit"
						variant={dialog === 'reject' ? 'destructive' : 'default'}
						disabled={busy}
					>
						{text?.button()}
					</Button>
				</Dialog.Footer>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
