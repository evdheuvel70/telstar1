<script lang="ts">
	import ImageUp from '@lucide/svelte/icons/image-up';
	import { formatFileSize, MEDIA_ACCEPT } from '#lib/media/files.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	/**
	 * File picker for media uploads: a drop zone around a regular file input (name "file"), so it
	 * submits with its form. Shows a preview of the chosen image.
	 */
	type Props = {
		id: string;
		/** Called with the chosen file, e.g. to suggest a name. */
		onchoose?: (file: File) => void;
	};
	let { id, onchoose }: Props = $props();

	let input: HTMLInputElement | null = $state(null);
	let file: File | null = $state(null);
	let dragging = $state(false);

	const previewUrl = $derived(file ? URL.createObjectURL(file) : null);
	$effect(() => {
		const url = previewUrl;
		return () => {
			if (url) URL.revokeObjectURL(url);
		};
	});

	function choose(files: FileList | null | undefined) {
		const chosen = files?.[0];
		if (!chosen) return;
		file = chosen;
		onchoose?.(chosen);
	}

	function onDrop(event: DragEvent) {
		event.preventDefault();
		dragging = false;
		const files = event.dataTransfer?.files;
		if (!files?.length || !input) return;
		// Put the dropped file in the input so it is submitted with the form.
		const transfer = new DataTransfer();
		transfer.items.add(files[0]);
		input.files = transfer.files;
		choose(input.files);
	}
</script>

<label
	for={id}
	ondragover={(e) => {
		e.preventDefault();
		dragging = true;
	}}
	ondragleave={() => (dragging = false)}
	ondrop={onDrop}
	class={[
		'flex cursor-pointer items-center gap-4 rounded-lg border border-dashed p-4 transition-colors hover:bg-accent/50 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50',
		dragging && 'border-primary bg-accent/50'
	]}
>
	{#if file && previewUrl}
		<span
			class="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/50"
		>
			<img src={previewUrl} alt="" class="max-h-full max-w-full object-contain" />
		</span>
		<span class="min-w-0 flex-1">
			<span class="block truncate text-sm font-medium">{file.name}</span>
			<span class="block text-xs text-muted-foreground">
				{formatFileSize(file.size, getLocale())} · {m.med_choose_other()}
			</span>
		</span>
	{:else}
		<span
			class="flex size-16 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
		>
			<ImageUp class="size-6" />
		</span>
		<span class="min-w-0 flex-1">
			<span class="block text-sm font-medium">{m.med_drop_hint()}</span>
			<span class="block text-xs text-muted-foreground">{m.med_upload_text()}</span>
		</span>
	{/if}
	<input
		bind:this={input}
		{id}
		type="file"
		name="file"
		accept={MEDIA_ACCEPT}
		required
		class="sr-only"
		onchange={(e) => choose(e.currentTarget.files)}
	/>
</label>
