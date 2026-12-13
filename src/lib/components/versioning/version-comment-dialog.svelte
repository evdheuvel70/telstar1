<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { toast } from '#lib/components/ui/toast/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { MAX_COMMENT_LENGTH } from '#lib/versioning/types.js';
	import { commentDialog } from './comment-dialog-state.svelte.js';

	/**
	 * Add or edit the comment of one saved version. Mounted once in the app layout and opened
	 * with openVersionComment(). Saving a comment never creates a version; Cancel changes nothing.
	 */
	let text = $state('');
	let saving = $state(false);
	let errorText = $state('');
	let editing = $state(false);

	// Fresh text each time the dialog opens.
	let wasOpen = false;
	$effect.pre(() => {
		if (commentDialog.open && !wasOpen) {
			text = commentDialog.comment;
			editing = commentDialog.comment.trim() !== '';
			errorText = '';
		}
		wasOpen = commentDialog.open;
	});

	async function save(event: SubmitEvent) {
		event.preventDefault();
		const target = commentDialog.target;
		if (!target || saving) return;
		saving = true;
		errorText = '';
		try {
			const res = await fetch('/api/version-comment', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ...target, comment: text })
			});
			if (!res.ok) {
				errorText = res.status === 403 ? m.vs_comment_forbidden() : m.vs_comment_error();
				return;
			}
			commentDialog.open = false;
			toast.success(m.vs_comment_saved({ version: target.versionNo }), { duration: 4000 });
			// Refresh whatever shows the comment (e.g. the version history).
			await invalidateAll();
		} catch {
			errorText = m.vs_comment_error();
		} finally {
			saving = false;
		}
	}
</script>

<Dialog.Root bind:open={commentDialog.open}>
	<Dialog.Content>
		<form class="grid gap-4" onsubmit={save}>
			<Dialog.Header>
				<Dialog.Title>{editing ? m.vs_comment_edit_title() : m.vs_comment_title()}</Dialog.Title>
				<Dialog.Description>
					{m.vs_comment_text({ version: commentDialog.target?.versionNo ?? 0 })}
				</Dialog.Description>
			</Dialog.Header>
			<div class="grid gap-2">
				<Label for="version-comment" class="sr-only">{m.vs_comment_label()}</Label>
				<Textarea
					id="version-comment"
					bind:value={text}
					rows={4}
					maxlength={MAX_COMMENT_LENGTH}
					placeholder={m.vs_comment_placeholder()}
				/>
			</div>
			{#if errorText}<p role="alert" class="text-sm text-destructive">{errorText}</p>{/if}
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (commentDialog.open = false)}>
					{m.common_cancel()}
				</Button>
				<Button type="submit" disabled={saving}>{m.vs_save_comment()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
