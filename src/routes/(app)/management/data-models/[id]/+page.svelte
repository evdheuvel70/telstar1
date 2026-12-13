<script lang="ts">
	import { enhance } from '$app/forms';
	import { beforeNavigate, invalidateAll } from '$app/navigation';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Download from '@lucide/svelte/icons/download';
	import Eye from '@lucide/svelte/icons/eye';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import FileDown from '@lucide/svelte/icons/file-down';
	import FileUp from '@lucide/svelte/icons/file-up';
	import FolderPlus from '@lucide/svelte/icons/group';
	import History from '@lucide/svelte/icons/history';
	import List from '@lucide/svelte/icons/list';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import Save from '@lucide/svelte/icons/save';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import FieldPanel from '#lib/components/data-models/field-panel.svelte';
	import FormPreview from '#lib/components/data-models/form-preview.svelte';
	import TranslatableInput from '#lib/components/data-models/translatable-input.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { NativeSelect } from '#lib/components/ui/native-select/index.js';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { compareDefinitions, droppedFieldNames } from '#lib/data-models/compare.js';
	import { parseDataModelExport } from '#lib/data-models/export.js';
	import {
		fieldsByGroup,
		newField,
		newId,
		normaliseField,
		sortFields,
		translate,
		validateDefinition,
		type DataModelDefinition,
		type FieldDefinition,
		type GroupDefinition,
		type Translatable,
		type ValidationIssue
	} from '#lib/data-models/definition.js';
	import {
		fieldSourceLabel,
		fieldTypeLabel,
		formatDateTime,
		formErrorMessage,
		issueMessage
	} from '#lib/data-models/messages.js';
	import { buildFolderTree, flattenFolderTree } from '#lib/folders.js';
	import { m } from '#lib/paraglide/messages.js';
	import { dataModelPaths } from '#lib/paths.js';
	import { getLocale, locales } from '#lib/paraglide/runtime.js';
	import { cn } from '#lib/utils.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const clone = (d: DataModelDefinition) => JSON.parse(JSON.stringify(d)) as DataModelDefinition;

	// The definition being edited. Reset whenever a (new) saved version is loaded.
	// Fields are kept in display order (ungrouped first, then per group) so that comparing with
	// the saved version only reports real changes.
	const initial = () => ({
		def: clone(sortFields(data.version.definition)),
		no: data.version.versionNo
	});
	let def = $state(initial().def);
	let loadedVersion = $state(initial().no);
	$effect.pre(() => {
		if (data.version.versionNo !== loadedVersion) {
			def = clone(sortFields(data.version.definition));
			loadedVersion = data.version.versionNo;
		}
	});

	const saved = $derived(sortFields(data.version.definition));
	const dirty = $derived(JSON.stringify(sortFields(def)) !== JSON.stringify(saved));
	const sections = $derived(fieldsByGroup(def));
	const issues = $derived(validateDefinition(def, data.defaultLocale));
	const issuesFor = (id: string): ValidationIssue[] => issues.filter((i) => i.targetId === id);
	const uiLocale = $derived(getLocale());
	const t = (text: Record<string, string> | undefined) =>
		translate(text, uiLocale, data.defaultLocale);

	const savedNames = $derived(new Map(saved.fields.map((f) => [f.id, f.name])));
	const usedNames = $derived(
		new Set(data.usage.flatMap((u) => u.fieldNames.map((n) => n.toLowerCase())))
	);
	const isUsed = (f: FieldDefinition) => {
		const name = savedNames.get(f.id);
		return name !== undefined && usedNames.has(name.toLowerCase());
	};

	const historyHref = $derived(dataModelPaths.history(data.model.id));
	const csvHref = (delimiter: 'comma' | 'semicolon') =>
		dataModelPaths.sampleCsv(data.model.id, delimiter);
	const folders = $derived(flattenFolderTree(buildFolderTree(data.folders)));
	const backHref = $derived(dataModelPaths.list(data.model.folder_id));
	const exportHref = $derived(dataModelPaths.exportJson(data.model.id));

	// ------------------------------------------------------------------- import

	// Import JSON puts the file's fields into the editor as unsaved changes. Nothing is stored
	// until "Save version", which runs the usual checks (validation, fields in use).
	let importInput: HTMLInputElement | null = $state(null);
	let importOpen = $state(false);
	let importFileName = $state('');
	let importError = $state('');
	let importResult: {
		definition: DataModelDefinition;
		name: string | null;
		versionNo: number | null;
	} | null = $state(null);
	const importCounts = $derived.by(() => {
		if (!importResult) return null;
		const diff = compareDefinitions(def, sortFields(importResult.definition));
		return {
			fields: importResult.definition.fields.length,
			groups: importResult.definition.groups.length,
			added: diff.fields.filter((c) => c.kind === 'added').length,
			removed: diff.fields.filter((c) => c.kind === 'removed').length,
			changed: diff.fields.filter((c) => c.kind === 'changed').length
		};
	});

	async function onImportFile(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = ''; // Allow picking the same file again.
		if (!file) return;
		importFileName = file.name;
		importResult = null;
		importError = '';
		if (file.size > 2_000_000) {
			importError = m.dm_import_error_format();
		} else {
			const result = parseDataModelExport(await file.text());
			if (result.ok) importResult = result;
			else
				importError =
					result.reason === 'json'
						? m.dm_import_error_json()
						: result.reason === 'version'
							? m.dm_import_error_version()
							: m.dm_import_error_format();
		}
		importOpen = true;
	}

	function applyImport() {
		if (!importResult) return;
		def = clone(sortFields(importResult.definition));
		fieldDraft = null;
		groupDraft = null;
		saveNote = m.dm_import_note({ file: importFileName });
		importOpen = false;
		importResult = null;
	}

	// ------------------------------------------------------------------- fields

	// The side panels edit a copy (draft). Save puts it into the editor, Cancel throws it away.
	// Nothing is stored until "Save version".
	let fieldDraft: FieldDefinition | null = $state(null);
	let fieldDraftIsNew = $state(false);
	let groupDraft: GroupDefinition | null = $state(null);
	let groupDraftIsNew = $state(false);
	/** Set when the user tries to close a panel that has unsaved changes. */
	let discardPrompt: 'field' | 'group' | null = $state(null);

	const draftJson = (x: unknown) => JSON.stringify(x);
	const fieldDraftChanged = $derived(
		fieldDraft !== null &&
			(fieldDraftIsNew ||
				draftJson(fieldDraft) !== draftJson(def.fields.find((f) => f.id === fieldDraft?.id)))
	);
	const groupDraftChanged = $derived(
		groupDraft !== null &&
			(groupDraftIsNew ||
				draftJson(groupDraft) !== draftJson(def.groups.find((g) => g.id === groupDraft?.id)))
	);
	/** Issues for the draft, checked as if it were already part of the model. */
	const fieldDraftIssues = $derived.by(() => {
		const draft = fieldDraft;
		if (!draft) return [];
		const fields = fieldDraftIsNew
			? [...def.fields, draft]
			: def.fields.map((f) => (f.id === draft.id ? draft : f));
		return validateDefinition({ ...def, fields }, data.defaultLocale).filter(
			(i) => i.targetId === draft.id
		);
	});
	const groupDraftIssues = $derived(
		groupDraft ? validateDefinition({ groups: [groupDraft], fields: [] }, data.defaultLocale) : []
	);

	/** camelCase field name from a label, e.g. "Date of birth" -> "dateOfBirth". */
	function nameFromLabel(label: string): string {
		const words = label
			.normalize('NFD')
			.replace(/[̀-ͯ]/g, '')
			.split(/[^A-Za-z0-9]+/)
			.filter(Boolean);
		const name = words
			.map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
			.join('')
			.replace(/^[0-9]+/, '');
		return name.slice(0, 64);
	}

	function openField(id: string) {
		const f = def.fields.find((x) => x.id === id);
		if (!f) return;
		fieldDraft = clone({ groups: [], fields: [f] }).fields[0];
		fieldDraftIsNew = false;
	}

	function addField(groupId: string | null = null) {
		const f = newField();
		f.groupId = groupId;
		fieldDraft = f;
		fieldDraftIsNew = true;
	}

	function updateDraftField(patch: Partial<FieldDefinition>) {
		if (!fieldDraft) return;
		const before = fieldDraft;
		const next = normaliseField({ ...before, ...patch });

		// New fields get a name from their label until the name is edited by hand.
		if (patch.label && !savedNames.has(before.id)) {
			const oldAuto = nameFromLabel(
				translate(before.label, data.defaultLocale, data.defaultLocale)
			);
			if (before.name === '' || before.name === oldAuto) {
				next.name = nameFromLabel(translate(next.label, data.defaultLocale, data.defaultLocale));
			}
		}
		fieldDraft = next;
	}

	function saveFieldDraft() {
		const draft = fieldDraft;
		if (!draft || fieldDraftIssues.length) return;
		const i = def.fields.findIndex((f) => f.id === draft.id);
		if (i < 0) {
			def.fields.push(draft);
			def = sortFields(def);
		} else if (def.fields[i].groupId !== draft.groupId) {
			// Moved to another group: put it at the end of that group.
			def.fields.splice(i, 1);
			def.fields.push(draft);
			def = sortFields(def);
		} else {
			def.fields[i] = draft;
		}
		fieldDraft = null;
	}

	function closeFieldPanel(force = false) {
		if (!force && fieldDraftChanged) {
			discardPrompt = 'field';
			return;
		}
		fieldDraft = null;
		discardPrompt = null;
	}

	function moveField(id: string, delta: -1 | 1) {
		const section = sections.find((s) => s.fields.some((f) => f.id === id));
		if (!section) return;
		const pos = section.fields.findIndex((f) => f.id === id);
		const other = section.fields[pos + delta];
		if (!other) return;
		const a = def.fields.findIndex((f) => f.id === id);
		const b = def.fields.findIndex((f) => f.id === other.id);
		[def.fields[a], def.fields[b]] = [def.fields[b], def.fields[a]];
	}

	let pendingDelete: FieldDefinition | null = $state(null);

	function requestDeleteField(f: FieldDefinition) {
		if (fieldDraftIsNew) {
			fieldDraft = null; // Never added, so nothing to delete.
			return;
		}
		if (isUsed(f)) pendingDelete = f;
		else deleteField(f.id);
	}

	function deleteField(id: string) {
		def.fields = def.fields.filter((f) => f.id !== id);
		if (fieldDraft?.id === id) fieldDraft = null;
		pendingDelete = null;
	}

	// ------------------------------------------------------------------- groups

	function openGroup(id: string) {
		const g = def.groups.find((x) => x.id === id);
		if (!g) return;
		groupDraft = clone({ groups: [g], fields: [] }).groups[0];
		groupDraftIsNew = false;
	}

	function addGroup() {
		groupDraft = { id: newId('grp'), title: {} };
		groupDraftIsNew = true;
	}

	function saveGroupDraft() {
		const draft = groupDraft;
		if (!draft || groupDraftIssues.length) return;
		const i = def.groups.findIndex((g) => g.id === draft.id);
		if (i < 0) def.groups.push(draft);
		else def.groups[i] = draft;
		groupDraft = null;
	}

	function closeGroupPanel(force = false) {
		if (!force && groupDraftChanged) {
			discardPrompt = 'group';
			return;
		}
		groupDraft = null;
		discardPrompt = null;
	}

	function moveGroup(id: string, delta: -1 | 1) {
		const i = def.groups.findIndex((g) => g.id === id);
		const j = i + delta;
		if (i < 0 || j < 0 || j >= def.groups.length) return;
		[def.groups[i], def.groups[j]] = [def.groups[j], def.groups[i]];
		def = sortFields(def);
	}

	function deleteGroup(id: string) {
		def.groups = def.groups.filter((g) => g.id !== id);
		def.fields = def.fields.map((f) => (f.groupId === id ? { ...f, groupId: null } : f));
		def = sortFields(def);
		groupDraft = null;
	}

	// ------------------------------------------------------------------- saving

	let saveOpen = $state(false);
	let saveNote = $state('');
	let detailsOpen = $state(false);
	let deleteOpen = $state(false);
	let saving = $state(false);
	let confirmDropped = $state(false);
	let previewLocale = $state(getLocale() as string);

	const changes = $derived(compareDefinitions(saved, def));
	const changeCounts = $derived({
		added: changes.fields.filter((c) => c.kind === 'added').length,
		removed: changes.fields.filter((c) => c.kind === 'removed').length,
		changed: changes.fields.filter((c) => c.kind === 'changed').length,
		groups: changes.groups.length
	});
	const droppedUsed = $derived(
		droppedFieldNames(saved, def).filter((n) => usedNames.has(n.toLowerCase()))
	);
	const serverDropped = $derived(
		form && 'dropped' in form && Array.isArray(form.dropped) ? (form.dropped as string[]) : []
	);
	const savedVersionNo = $derived(
		form && 'savedVersionNo' in form && typeof form.savedVersionNo === 'number'
			? form.savedVersionNo
			: null
	);

	const saveError = $derived(formErrorMessage(form, 'save'));
	const detailsError = $derived(
		formErrorMessage(form, 'details') || formErrorMessage(form, 'delete')
	);

	beforeNavigate(({ cancel, willUnload, type }) => {
		if (!dirty || saving) return;
		if (willUnload || type === 'leave') {
			cancel(); // Browser shows its own "leave site?" prompt.
			return;
		}
		if (!confirm(m.dm_unsaved_confirm())) cancel();
	});
</script>

<svelte:head><title>{data.model.name} · {m.nav_data_models()} · Telstar1</title></svelte:head>

<!-- The tabs wrap the toolbar and both views. The edited definition lives in this page, so
     switching views keeps unsaved changes and open panels. -->
<Tabs.Root value="fields" class="gap-4">
	<div class="flex flex-wrap items-start gap-3">
		<Button variant="ghost" size="icon" href={backHref} aria-label={m.common_back()}>
			<ArrowLeft />
		</Button>
		<div class="min-w-0 flex-1">
			<div class="flex flex-wrap items-center gap-2">
				<h1 class="text-2xl font-semibold tracking-tight">{data.model.name}</h1>
				<Badge variant="secondary">v{data.version.versionNo}</Badge>
				{#if dirty}
					<Badge variant="outline" class="border-amber-500 text-amber-700 dark:text-amber-400">
						{m.dm_unsaved()}
					</Badge>
				{/if}
			</div>
			<p class="text-sm text-muted-foreground">
				{[
					data.model.description,
					m.dm_saved_by({
						date: formatDateTime(data.version.createdAt, uiLocale),
						name: data.version.createdBy ?? '-'
					})
				]
					.filter(Boolean)
					.join(' · ')}
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button variant="outline" {...props}>
							<Download />
							{m.dm_sample_csv()}
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" class="w-72">
					<DropdownMenu.Label class="text-xs font-normal text-muted-foreground">
						{dirty ? m.dm_sample_csv_saved_only() : m.dm_sample_csv_hint()}
					</DropdownMenu.Label>
					<DropdownMenu.Item onSelect={() => (window.location.href = csvHref('comma'))}>
						{m.dm_sample_csv_comma()}
					</DropdownMenu.Item>
					<DropdownMenu.Item onSelect={() => (window.location.href = csvHref('semicolon'))}>
						{m.dm_sample_csv_semicolon()}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
			<Button onclick={() => ((confirmDropped = false), (saveOpen = true))} disabled={!dirty}>
				<Save />
				{m.dm_save_version()}
			</Button>
			<Button
				variant="outline"
				size="icon"
				onclick={() => (detailsOpen = true)}
				aria-label={m.dm_edit_details()}
				title={m.dm_edit_details()}
			>
				<Pencil />
			</Button>
			<!-- Less frequently used actions. -->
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
				<DropdownMenu.Content align="end" class="min-w-48">
					<DropdownMenu.Item>
						{#snippet child({ props })}
							<a href={historyHref} {...props}>
								<History />
								{m.dm_view_history()}
							</a>
						{/snippet}
					</DropdownMenu.Item>
					<DropdownMenu.Separator />
					<DropdownMenu.Item onSelect={() => importInput?.click()}>
						<FileUp />
						{m.dm_import_json()}
					</DropdownMenu.Item>
					<DropdownMenu.Item onSelect={() => (window.location.href = exportHref)}>
						<FileDown />
						<span class="grid">
							{m.dm_export_json()}
							{#if dirty}
								<span class="text-xs text-muted-foreground">{m.dm_export_saved_only()}</span>
							{/if}
						</span>
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>
	</div>

	{#if savedVersionNo !== null && !dirty}
		<div
			role="status"
			class="rounded-md border border-emerald-600/30 bg-emerald-600/5 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300"
		>
			{m.dm_saved_message({ version: savedVersionNo })}
		</div>
	{/if}

	<!-- Toolbar directly above the field list / form preview. -->
	<div class="flex flex-wrap items-center gap-2">
		<Button size="sm" onclick={() => addField(null)}>
			<Plus />
			{m.dm_add_field()}
		</Button>
		<Button size="sm" variant="outline" onclick={addGroup}>
			<FolderPlus />
			{m.dm_add_group()}
		</Button>
		{#if issues.length}
			<span class="flex items-center gap-1 text-sm text-destructive">
				<CircleAlert class="size-4" />
				{m.dm_issue_count({ count: issues.length })}
			</span>
		{/if}
		<div class="ml-auto flex items-center gap-3">
			<span class="text-sm text-muted-foreground">
				{m.dm_field_count({ count: def.fields.length })}
			</span>
			<Tabs.List aria-label={m.dm_view_switch()}>
				{#each [{ value: 'fields', label: m.dm_view_fields(), Icon: List }, { value: 'preview', label: m.dm_tab_preview(), Icon: Eye }] as view (view.value)}
					<Tabs.Trigger
						value={view.value}
						aria-label={view.label}
						title={view.label}
						class="px-2.5 text-muted-foreground data-[state=active]:text-foreground"
					>
						<view.Icon />
					</Tabs.Trigger>
				{/each}
			</Tabs.List>
		</div>
	</div>

	<Tabs.Content value="fields" class="grid gap-3">
		<Card.Root class="py-0">
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<Table.Head class="w-20 pl-4">
							<span class="sr-only">{m.dm_col_order()}</span>
						</Table.Head>
						<Table.Head>{m.dm_field_name()}</Table.Head>
						<Table.Head>{m.dm_field_label()}</Table.Head>
						<Table.Head>{m.dm_field_type()}</Table.Head>
						<Table.Head>{m.dm_field_source()}</Table.Head>
						<Table.Head>{m.dm_col_required()}</Table.Head>
						<Table.Head class="w-12 pr-4">
							<span class="sr-only">{m.common_actions()}</span>
						</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#if def.fields.length === 0 && def.groups.length === 0}
						<Table.Row>
							<Table.Cell
								colspan={7}
								class="py-10 text-center whitespace-normal text-muted-foreground"
							>
								{m.dm_no_fields()}
							</Table.Cell>
						</Table.Row>
					{/if}
					{#each sections as section, sectionIndex (section.group?.id ?? 'ungrouped')}
						{#if section.group}
							{@const group = section.group}
							{@const groupIssues = issuesFor(group.id)}
							<Table.Row class="bg-muted/40 hover:bg-muted/60">
								<Table.Cell class="pl-4">
									<div class="flex">
										<Button
											variant="ghost"
											size="icon"
											class="size-7"
											aria-label={m.dm_move_group_up()}
											disabled={sectionIndex === 1}
											onclick={() => moveGroup(group.id, -1)}
										>
											<ArrowUp />
										</Button>
										<Button
											variant="ghost"
											size="icon"
											class="size-7"
											aria-label={m.dm_move_group_down()}
											disabled={sectionIndex === sections.length - 1}
											onclick={() => moveGroup(group.id, 1)}
										>
											<ArrowDown />
										</Button>
									</div>
								</Table.Cell>
								<Table.Cell colspan={5} class="whitespace-normal">
									<button type="button" class="text-left" onclick={() => openGroup(group.id)}>
										<span class="font-semibold">{t(group.title) || m.dm_untitled_group()}</span>
										{#if t(group.description)}
											<span class="ml-2 text-xs text-muted-foreground">{t(group.description)}</span>
										{/if}
										{#if groupIssues.length}
											<span class="ml-2 inline-flex items-center gap-1 text-xs text-destructive">
												<CircleAlert class="size-3.5" />{issueMessage(groupIssues[0])}
											</span>
										{/if}
									</button>
								</Table.Cell>
								<Table.Cell class="pr-4">
									<div class="flex justify-end">
										<Button
											variant="ghost"
											size="icon"
											class="size-7"
											aria-label={m.dm_add_field_to_group()}
											onclick={() => addField(group.id)}
										>
											<Plus />
										</Button>
										<Button
											variant="ghost"
											size="icon"
											class="size-7"
											aria-label={m.dm_edit_group()}
											onclick={() => openGroup(group.id)}
										>
											<Pencil />
										</Button>
									</div>
								</Table.Cell>
							</Table.Row>
							{#if section.fields.length === 0}
								<Table.Row>
									<Table.Cell colspan={7} class="py-3 pl-14 text-xs text-muted-foreground">
										{m.dm_group_empty()}
									</Table.Cell>
								</Table.Row>
							{/if}
						{:else if def.groups.length > 0 && section.fields.length > 0}
							<Table.Row class="bg-muted/40 hover:bg-muted/40">
								<Table.Cell colspan={7} class="pl-14 text-xs font-medium text-muted-foreground">
									{m.dm_ungrouped()}
								</Table.Cell>
							</Table.Row>
						{/if}
						{#each section.fields as field, i (field.id)}
							{@const fieldIssues = issuesFor(field.id)}
							<Table.Row
								class={cn('cursor-pointer', fieldDraft?.id === field.id && 'bg-accent')}
								onclick={() => openField(field.id)}
							>
								<Table.Cell class="pl-4" onclick={(e: MouseEvent) => e.stopPropagation()}>
									<div class="flex">
										<Button
											variant="ghost"
											size="icon"
											class="size-7"
											aria-label={m.common_move_up()}
											disabled={i === 0}
											onclick={() => moveField(field.id, -1)}
										>
											<ArrowUp />
										</Button>
										<Button
											variant="ghost"
											size="icon"
											class="size-7"
											aria-label={m.common_move_down()}
											disabled={i === section.fields.length - 1}
											onclick={() => moveField(field.id, 1)}
										>
											<ArrowDown />
										</Button>
									</div>
								</Table.Cell>
								<Table.Cell class={cn('font-mono text-[13px]', section.group && 'pl-6')}>
									<button
										type="button"
										class="text-left hover:underline"
										onclick={() => openField(field.id)}
									>
										{field.name || m.dm_unnamed_field()}
									</button>
									{#if isUsed(field)}
										<Badge variant="outline" class="ml-1">{m.dm_in_use()}</Badge>
									{/if}
								</Table.Cell>
								<Table.Cell class="max-w-64 truncate">{t(field.label)}</Table.Cell>
								<Table.Cell>
									{fieldTypeLabel[field.type]()}
									{#if field.type === 'list'}
										<span class="text-xs text-muted-foreground">
											({field.options?.length ?? 0})
										</span>
									{/if}
								</Table.Cell>
								<Table.Cell>
									<Badge variant={field.source === 'userinput' ? 'default' : 'secondary'}>
										{fieldSourceLabel[field.source]()}
									</Badge>
								</Table.Cell>
								<Table.Cell>{field.required ? m.common_yes() : ''}</Table.Cell>
								<Table.Cell class="pr-4 text-right">
									{#if fieldIssues.length}
										<span
											title={fieldIssues.map(issueMessage).join('\n')}
											class="inline-flex text-destructive"
										>
											<CircleAlert class="size-4" />
											<span class="sr-only">{fieldIssues.map(issueMessage).join(' ')}</span>
										</span>
									{/if}
								</Table.Cell>
							</Table.Row>
						{/each}
					{/each}
				</Table.Body>
			</Table.Root>
		</Card.Root>
	</Tabs.Content>

	<Tabs.Content value="preview">
		<Card.Root>
			<Card.Header>
				<Card.Title>{m.dm_preview_title()}</Card.Title>
				<Card.Description>{m.dm_preview_text()}</Card.Description>
				<Card.Action>
					<NativeSelect bind:value={previewLocale} aria-label={m.user_menu_language()} class="w-36">
						{#each locales as l (l)}
							<option value={l}>{l === 'en' ? m.lang_en() : m.lang_nl()}</option>
						{/each}
					</NativeSelect>
				</Card.Action>
			</Card.Header>
			<Card.Content>
				<FormPreview definition={def} locale={previewLocale} defaultLocale={data.defaultLocale} />
			</Card.Content>
		</Card.Root>
	</Tabs.Content>
</Tabs.Root>

<!-- Field side panel: edits a draft; Save puts it into the editor -->
<Sheet.Root
	bind:open={
		() => fieldDraft !== null,
		(open) => {
			if (!open) closeFieldPanel();
		}
	}
>
	<Sheet.Content class="w-full gap-0 sm:max-w-xl">
		{#if fieldDraft}
			{@const draft = fieldDraft}
			<Sheet.Header class="border-b">
				<Sheet.Title class="font-mono">
					{fieldDraftIsNew ? m.dm_new_field() : draft.name || m.dm_unnamed_field()}
				</Sheet.Title>
				<Sheet.Description>{m.dm_panel_text()}</Sheet.Description>
			</Sheet.Header>
			<form
				class="flex min-h-0 flex-1 flex-col"
				onsubmit={(e) => {
					e.preventDefault();
					saveFieldDraft();
				}}
			>
				<div class="flex-1 overflow-y-auto pt-4">
					<FieldPanel
						field={draft}
						groups={def.groups}
						defaultLocale={data.defaultLocale}
						issues={fieldDraftIssues}
						savedName={savedNames.get(draft.id)}
						{usedNames}
						update={updateDraftField}
						ondelete={fieldDraftIsNew ? undefined : () => requestDeleteField(draft)}
					/>
				</div>
				<Sheet.Footer class="flex-row justify-end border-t bg-background">
					<Button variant="outline" onclick={() => closeFieldPanel()}>{m.common_cancel()}</Button>
					<Button type="submit" disabled={!fieldDraftChanged || fieldDraftIssues.length > 0}>
						{fieldDraftIsNew ? m.dm_field_add_button() : m.common_save()}
					</Button>
				</Sheet.Footer>
			</form>
		{/if}
	</Sheet.Content>
</Sheet.Root>

<!-- Group side panel: same pattern as the field panel -->
<Sheet.Root
	bind:open={
		() => groupDraft !== null,
		(open) => {
			if (!open) closeGroupPanel();
		}
	}
>
	<Sheet.Content class="w-full gap-0 sm:max-w-xl">
		{#if groupDraft}
			{@const group = groupDraft}
			<Sheet.Header class="border-b">
				<Sheet.Title>
					{groupDraftIsNew ? m.dm_new_group() : t(group.title) || m.dm_untitled_group()}
				</Sheet.Title>
				<Sheet.Description>{m.dm_group_panel_text()}</Sheet.Description>
			</Sheet.Header>
			<form
				class="flex min-h-0 flex-1 flex-col"
				onsubmit={(e) => {
					e.preventDefault();
					saveGroupDraft();
				}}
			>
				<div class="grid flex-1 content-start gap-5 overflow-y-auto p-4">
					{#if groupDraftIssues.length}
						<p role="alert" class="text-sm text-destructive">{issueMessage(groupDraftIssues[0])}</p>
					{/if}
					<TranslatableInput
						id="group-title"
						label={m.dm_group_title()}
						value={group.title}
						defaultLocale={data.defaultLocale}
						required
						onchange={(title: Translatable) => (groupDraft = { ...group, title })}
					/>
					<TranslatableInput
						id="group-description"
						label={m.dm_group_description()}
						value={group.description ?? {}}
						defaultLocale={data.defaultLocale}
						multiline
						onchange={(description: Translatable) => (groupDraft = { ...group, description })}
					/>
					{#if !groupDraftIsNew}
						<div class="flex items-center justify-between gap-4 border-t pt-4">
							<p class="text-sm text-muted-foreground">{m.dm_group_delete_text()}</p>
							<Button variant="destructive" onclick={() => deleteGroup(group.id)}>
								<Trash2 />
								{m.dm_group_delete()}
							</Button>
						</div>
					{/if}
				</div>
				<Sheet.Footer class="flex-row justify-end border-t bg-background">
					<Button variant="outline" onclick={() => closeGroupPanel()}>{m.common_cancel()}</Button>
					<Button type="submit" disabled={!groupDraftChanged || groupDraftIssues.length > 0}>
						{groupDraftIsNew ? m.dm_group_add_button() : m.common_save()}
					</Button>
				</Sheet.Footer>
			</form>
		{/if}
	</Sheet.Content>
</Sheet.Root>

<!-- Closing a panel with changes that were not saved -->
<Dialog.Root
	open={discardPrompt !== null}
	onOpenChange={(open) => {
		if (!open) discardPrompt = null;
	}}
>
	<Dialog.Content showCloseButton={false}>
		<Dialog.Header>
			<Dialog.Title>{m.dm_discard_title()}</Dialog.Title>
			<Dialog.Description>{m.dm_discard_text()}</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (discardPrompt = null)}>
				{m.dm_keep_editing()}
			</Button>
			<Button
				variant="destructive"
				onclick={() => (discardPrompt === 'group' ? closeGroupPanel(true) : closeFieldPanel(true))}
			>
				{m.dm_discard()}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Confirm deleting a field that templates use -->
<Dialog.Root
	open={pendingDelete !== null}
	onOpenChange={(open) => {
		if (!open) pendingDelete = null;
	}}
>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{m.dm_delete_used_title()}</Dialog.Title>
			<Dialog.Description>
				{m.dm_delete_used_text({ name: pendingDelete?.name ?? '' })}
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (pendingDelete = null)}>{m.common_cancel()}</Button>
			<Button variant="destructive" onclick={() => pendingDelete && deleteField(pendingDelete.id)}>
				{m.common_delete()}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<input
	bind:this={importInput}
	type="file"
	accept=".json,application/json"
	class="hidden"
	onchange={onImportFile}
/>

<!-- Import JSON: check the file, then load it into the editor -->
<Dialog.Root bind:open={importOpen}>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>{m.dm_import_title()}</Dialog.Title>
			<Dialog.Description>{importFileName}</Dialog.Description>
		</Dialog.Header>
		{#if importError}
			<p role="alert" class="flex items-start gap-2 text-sm text-destructive">
				<CircleAlert class="mt-0.5 size-4 shrink-0" />
				{importError}
			</p>
		{:else if importResult && importCounts}
			<div class="grid gap-3 text-sm">
				{#if importResult.name}
					<p>
						{m.dm_import_source({
							name: importResult.name,
							version: importResult.versionNo ?? '-'
						})}
					</p>
				{/if}
				<p>{m.dm_import_contents({ fields: importCounts.fields, groups: importCounts.groups })}</p>
				<ul class="grid gap-1">
					{#if importCounts.added}<li>{m.dm_changes_added({ count: importCounts.added })}</li>{/if}
					{#if importCounts.removed}<li>
							{m.dm_changes_removed({ count: importCounts.removed })}
						</li>{/if}
					{#if importCounts.changed}<li>
							{m.dm_changes_changed({ count: importCounts.changed })}
						</li>{/if}
				</ul>
				<p class="text-muted-foreground">{m.dm_import_text()}</p>
			</div>
		{/if}
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (importOpen = false)}>{m.common_cancel()}</Button>
			{#if importResult}
				<Button onclick={applyImport}>
					<FileUp />
					{m.dm_import_apply()}
				</Button>
			{/if}
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<!-- Save as new version -->
<Dialog.Root bind:open={saveOpen}>
	<Dialog.Content class="sm:max-w-xl">
		<form
			method="POST"
			action="?/save"
			class="grid gap-4"
			use:enhance={() => {
				saving = true;
				return async ({ result, update }) => {
					await update({ reset: false, invalidateAll: false });
					if (result.type === 'success') {
						await invalidateAll();
						def = clone(sortFields(data.version.definition));
						loadedVersion = data.version.versionNo;
						saveNote = '';
						saveOpen = false;
					}
					saving = false;
				};
			}}
		>
			<Dialog.Header>
				<Dialog.Title>{m.dm_save_title({ version: data.version.versionNo + 1 })}</Dialog.Title>
				<Dialog.Description>{m.dm_save_text()}</Dialog.Description>
			</Dialog.Header>

			<ul class="grid gap-1 text-sm">
				{#if changeCounts.added}<li>{m.dm_changes_added({ count: changeCounts.added })}</li>{/if}
				{#if changeCounts.removed}<li>
						{m.dm_changes_removed({ count: changeCounts.removed })}
					</li>{/if}
				{#if changeCounts.changed}<li>
						{m.dm_changes_changed({ count: changeCounts.changed })}
					</li>{/if}
				{#if changeCounts.groups}<li>{m.dm_changes_groups({ count: changeCounts.groups })}</li>{/if}
			</ul>

			{#if issues.length}
				<div
					role="alert"
					class="grid gap-1 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
				>
					<p class="font-medium">{m.dm_save_blocked()}</p>
					{#each issues.slice(0, 6) as issue, i (i)}
						{@const f = def.fields.find((x) => x.id === issue.targetId)}
						<p>{f ? `${f.name || m.dm_unnamed_field()}: ` : ''}{issueMessage(issue)}</p>
					{/each}
				</div>
			{/if}

			{#if droppedUsed.length || serverDropped.length}
				<div
					class="grid gap-2 rounded-md border border-amber-500/50 bg-amber-500/5 px-3 py-2 text-sm"
				>
					<p class="flex items-start gap-2">
						<TriangleAlert class="mt-0.5 size-4 shrink-0 text-amber-600" />
						{m.dm_dropped_used_warning({
							names: [...new Set([...droppedUsed, ...serverDropped])].join(', ')
						})}
					</p>
					<label class="flex items-center gap-2">
						<input type="checkbox" bind:checked={confirmDropped} class="accent-primary" />
						{m.dm_dropped_used_confirm()}
					</label>
				</div>
			{/if}

			<div class="grid gap-2">
				<Label for="save-note">{m.dm_change_note()}</Label>
				<Textarea
					id="save-note"
					name="note"
					bind:value={saveNote}
					rows={3}
					maxlength={500}
					placeholder={m.dm_change_note_placeholder()}
				/>
			</div>
			<input type="hidden" name="definition" value={JSON.stringify(def)} />
			<input type="hidden" name="baseVersionNo" value={data.version.versionNo} />
			<input type="hidden" name="confirmDropped" value={confirmDropped ? '1' : '0'} />

			{#if saveError}
				<p role="alert" class="text-sm text-destructive">{saveError}</p>
			{/if}

			<Dialog.Footer>
				<Button variant="outline" onclick={() => (saveOpen = false)}>{m.common_cancel()}</Button>
				<Button
					type="submit"
					disabled={saving ||
						issues.length > 0 ||
						((droppedUsed.length > 0 || serverDropped.length > 0) && !confirmDropped)}
				>
					{m.dm_save_version()}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<!-- Details: name, description, folder, delete -->
<Dialog.Root bind:open={detailsOpen}>
	<Dialog.Content>
		<form
			method="POST"
			action="?/details"
			class="grid gap-4"
			use:enhance={() =>
				async ({ result, update }) => {
					await update({ reset: false });
					if (result.type === 'success') detailsOpen = false;
				}}
		>
			<Dialog.Header>
				<Dialog.Title>{m.dm_details()}</Dialog.Title>
				<Dialog.Description>{m.dm_details_text()}</Dialog.Description>
			</Dialog.Header>
			<div class="grid gap-2">
				<Label for="details-name">{m.dm_field_model_name()}</Label>
				<Input id="details-name" name="name" value={data.model.name} required maxlength={120} />
			</div>
			<div class="grid gap-2">
				<Label for="details-description">{m.dm_field_description()}</Label>
				<Textarea
					id="details-description"
					name="description"
					value={data.model.description}
					rows={2}
				/>
			</div>
			<div class="grid gap-2">
				<Label for="details-folder">{m.folder_label()}</Label>
				<NativeSelect id="details-folder" name="folderId" value={data.model.folder_id ?? ''}>
					<option value="">{m.dm_root_folder()}</option>
					{#each folders as f (f.id)}
						<option value={f.id}>{'  '.repeat(f.depth)}{f.name}</option>
					{/each}
				</NativeSelect>
			</div>
			{#if detailsError}<p role="alert" class="text-sm text-destructive">{detailsError}</p>{/if}
			<Dialog.Footer class="sm:justify-between">
				<Button
					variant="ghost"
					class="text-destructive"
					onclick={() => ((detailsOpen = false), (deleteOpen = true))}
				>
					<Trash2 />
					{m.dm_delete()}
				</Button>
				<div class="flex gap-2">
					<Button variant="outline" onclick={() => (detailsOpen = false)}>
						{m.common_cancel()}
					</Button>
					<Button type="submit">{m.common_save()}</Button>
				</div>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={deleteOpen}>
	<Dialog.Content>
		<form
			method="POST"
			action="?/delete"
			class="grid gap-4"
			use:enhance={() => {
				saving = true; // Skip the unsaved-changes prompt when leaving after delete.
				return async ({ update }) => {
					await update();
					saving = false;
				};
			}}
		>
			<Dialog.Header>
				<Dialog.Title>{m.dm_delete_title({ name: data.model.name })}</Dialog.Title>
				<Dialog.Description>
					{data.usage.length
						? m.dm_delete_in_use({ count: data.usage.length })
						: m.dm_delete_text()}
				</Dialog.Description>
			</Dialog.Header>
			{#if detailsError}<p role="alert" class="text-sm text-destructive">{detailsError}</p>{/if}
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (deleteOpen = false)}>{m.common_cancel()}</Button>
				<Button type="submit" variant="destructive" disabled={data.usage.length > 0}>
					{m.common_delete()}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
