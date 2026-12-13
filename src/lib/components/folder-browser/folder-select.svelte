<script lang="ts">
	import { NativeSelect } from '#lib/components/ui/native-select/index.js';
	import {
		buildFolderTree,
		descendantIds,
		flattenFolderTree,
		type FolderRow
	} from '#lib/folders.js';

	/**
	 * Folder picker for forms: the section root, then every folder indented by depth.
	 * `excludeId` leaves out a folder and everything below it (moving a folder into itself).
	 */
	type Props = {
		id: string;
		name: string;
		folders: FolderRow[];
		value: string | null;
		rootLabel: string;
		excludeId?: string;
	};
	let { id, name, folders, value, rootLabel, excludeId }: Props = $props();

	const options = $derived.by(() => {
		const flat = flattenFolderTree(buildFolderTree(folders));
		if (!excludeId) return flat;
		const excluded = descendantIds(folders, excludeId);
		return flat.filter((f) => !excluded.has(f.id));
	});
</script>

<NativeSelect {id} {name} value={value ?? ''}>
	<option value="">{rootLabel}</option>
	{#each options as f (f.id)}
		<option value={f.id}>{'  '.repeat(f.depth)}{f.name}</option>
	{/each}
</NativeSelect>
