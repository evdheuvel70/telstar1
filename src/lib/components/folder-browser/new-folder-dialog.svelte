<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { m } from '#lib/paraglide/messages.js';

	/** "New folder" dialog. Posts to the page's `createFolder` action (see server/folders.ts). */
	type Props = {
		open: boolean;
		/** Folder the new folder goes in; null is the section root. */
		parentId: string | null;
		/** Name of that folder, or the section's root label. */
		parentName: string;
	};
	let { open = $bindable(false), parentId, parentName }: Props = $props();
</script>

<Dialog.Root bind:open>
	<Dialog.Content>
		<!-- navigate: false keeps "?folder=…" in the URL (SvelteKit 3 enhance would go to the action URL). -->
		<form
			method="POST"
			action="?/createFolder"
			use:enhance={() =>
				async ({ update }) => {
					await update({ navigate: false });
					open = false;
				}}
			class="grid gap-4"
		>
			<Dialog.Header>
				<Dialog.Title>{m.folder_new()}</Dialog.Title>
				<Dialog.Description>{m.folder_new_text({ parent: parentName })}</Dialog.Description>
			</Dialog.Header>
			<input type="hidden" name="parentId" value={parentId ?? ''} />
			<div class="grid gap-2">
				<Label for="folder-name">{m.folder_name()}</Label>
				<Input id="folder-name" name="name" required maxlength={120} autocomplete="off" />
			</div>
			<div class="grid gap-2">
				<Label for="folder-description">{m.dm_field_description()}</Label>
				<Textarea id="folder-description" name="description" rows={2} maxlength={2000} />
			</div>
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (open = false)}>{m.common_cancel()}</Button>
				<Button type="submit">{m.common_create()}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
