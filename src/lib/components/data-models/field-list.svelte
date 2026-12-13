<!--
	The field list of the data model editor: fields and groups in display order, with drag and
	drop and a menu per row. All changes go into `def`, so they are
	unsaved changes until the user saves a new version.
-->
<script lang="ts">
	import type { Component } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import Calendar from '@lucide/svelte/icons/calendar';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import Hash from '@lucide/svelte/icons/hash';
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import Mail from '@lucide/svelte/icons/mail';
	import MoveDown from '@lucide/svelte/icons/arrow-down';
	import MoveUp from '@lucide/svelte/icons/arrow-up';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Pilcrow from '@lucide/svelte/icons/pilcrow';
	import Plus from '@lucide/svelte/icons/plus';
	import SquareCheck from '@lucide/svelte/icons/square-check';
	import TextAlignStart from '@lucide/svelte/icons/text-align-start';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Type from '@lucide/svelte/icons/type';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import {
		fieldsByGroup,
		type DataModelDefinition,
		type FieldDefinition,
		type FieldSource,
		type GroupDefinition,
		type Translatable,
		type ValidationIssue
	} from '#lib/data-models/definition.js';
	import { fieldTypeLabel, inputTypeLabel, issueMessage } from '#lib/data-models/messages.js';
	import { moveFieldTo, moveGroupTo, type FieldTarget } from '#lib/data-models/order.js';
	import { m } from '#lib/paraglide/messages.js';
	import { cn } from '#lib/utils.js';

	type Props = {
		def: DataModelDefinition;
		/** Only fields with this source are listed. Groups are shown for user input fields only. */
		source: FieldSource;
		/** Field whose side panel is open, highlighted in the list. */
		activeFieldId?: string | null;
		issuesFor: (id: string) => ValidationIssue[];
		isUsed: (field: FieldDefinition) => boolean;
		t: (text: Translatable | undefined) => string;
		onOpenField: (id: string) => void;
		onOpenGroup: (id: string) => void;
		onAddField: (groupId: string | null) => void;
		onDeleteField: (field: FieldDefinition) => void;
		onDeleteGroup: (id: string) => void;
	};

	let {
		def = $bindable(),
		source,
		activeFieldId = null,
		issuesFor,
		isUsed,
		t,
		onOpenField,
		onOpenGroup,
		onAddField,
		onDeleteField,
		onDeleteGroup
	}: Props = $props();

	// ------------------------------------------------------------------ display

	/** Icon per field type. Text fields show their input type where that says more. */
	function typeIcon(f: FieldDefinition): Component {
		if (f.type === 'text' && f.source === 'userinput') {
			if (f.input?.type === 'multiline') return TextAlignStart;
			if (f.input?.type === 'richtext') return Pilcrow;
		}
		const icons: Record<FieldDefinition['type'], Component> = {
			text: Type,
			number: Hash,
			date: Calendar,
			boolean: SquareCheck,
			email: Mail,
			list: ListFilter
		};
		return icons[f.type];
	}

	function typeTooltip(f: FieldDefinition): string {
		const type = fieldTypeLabel[f.type]();
		if (f.type === 'text' && f.source === 'userinput' && f.input?.type) {
			if (f.input.type === 'multiline' || f.input.type === 'richtext') {
				return `${type} (${inputTypeLabel(f.input.type)})`;
			}
		}
		if (f.type === 'list') return m.dm_type_list_count({ type, count: f.options?.length ?? 0 });
		return type;
	}

	const collapsed = new SvelteSet<string>();

	type FieldRow = {
		kind: 'field';
		key: string;
		field: FieldDefinition;
		/** Group of the section the field is in (also for the flat database field list). */
		groupId: string | null;
		/** Neighbours in the list, for Move up / Move down. */
		prevId: string | null;
		nextId: string | null;
	};
	type Row =
		| FieldRow
		| { kind: 'group'; key: string; group: GroupDefinition; index: number; count: number }
		| { kind: 'empty'; key: string; groupId: string };

	const sections = $derived(fieldsByGroup(def));
	const showGroups = $derived(source === 'userinput');

	const rows = $derived.by(() => {
		const out: Row[] = [];
		sections.forEach((section, i) => {
			const groupId = section.group?.id ?? null;
			const fields = section.fields.filter((f) => f.source === source);
			if (section.group && showGroups) {
				out.push({
					kind: 'group',
					key: `g:${section.group.id}`,
					group: section.group,
					index: i - 1,
					count: fields.length
				});
				if (collapsed.has(section.group.id)) return;
				if (fields.length === 0) {
					out.push({ kind: 'empty', key: `e:${section.group.id}`, groupId: section.group.id });
				}
			}
			for (const field of fields) {
				out.push({
					kind: 'field',
					key: `f:${field.id}`,
					field,
					groupId,
					prevId: null,
					nextId: null
				});
			}
		});
		// Neighbours: within the same group when groups are shown, else across the flat list.
		const fieldRows = out.filter((r): r is FieldRow => r.kind === 'field');
		fieldRows.forEach((r, i) => {
			const prev = fieldRows[i - 1];
			const next = fieldRows[i + 1];
			r.prevId = prev && (!showGroups || prev.groupId === r.groupId) ? prev.field.id : null;
			r.nextId = next && (!showGroups || next.groupId === r.groupId) ? next.field.id : null;
		});
		return out;
	});

	/** Target that puts a field right after the field `id` (in that field's section). */
	function after(id: string): FieldTarget {
		const section = sections.find((s) => s.fields.some((f) => f.id === id));
		const fields = section?.fields ?? [];
		const i = fields.findIndex((f) => f.id === id);
		return { groupId: section?.group?.id ?? null, beforeId: fields[i + 1]?.id ?? null };
	}

	function groupOfField(id: string): string | null {
		return def.fields.find((f) => f.id === id)?.groupId ?? null;
	}

	// ------------------------------------------------------------------ changes

	function moveFieldBy(row: FieldRow, delta: -1 | 1) {
		if (delta < 0 && row.prevId) {
			def = moveFieldTo(def, row.field.id, {
				groupId: groupOfField(row.prevId),
				beforeId: row.prevId
			});
		} else if (delta > 0 && row.nextId) {
			def = moveFieldTo(def, row.field.id, after(row.nextId));
		}
	}

	function moveGroupBy(groupId: string, delta: -1 | 1) {
		const i = def.groups.findIndex((g) => g.id === groupId);
		if (delta < 0 && i > 0) def = moveGroupTo(def, groupId, def.groups[i - 1].id);
		if (delta > 0 && i < def.groups.length - 1) {
			def = moveGroupTo(def, groupId, def.groups[i + 2]?.id ?? null);
		}
	}

	function toggleGroup(id: string) {
		if (collapsed.has(id)) collapsed.delete(id);
		else collapsed.add(id);
	}

	// ------------------------------------------------------------------ drag and drop

	type Dragging = { kind: 'field' | 'group'; id: string };
	type Drop =
		| { kind: 'field'; target: FieldTarget; line: { key: string; pos: 'top' | 'bottom' } }
		| { kind: 'group'; beforeId: string | null; line: { key: string; pos: 'top' | 'bottom' } };

	let dragging: Dragging | null = $state(null);
	let drop: Drop | null = $state(null);

	function startDrag(event: DragEvent, item: Dragging) {
		if (!event.dataTransfer) return;
		dragging = item;
		event.dataTransfer.effectAllowed = 'move';
		event.dataTransfer.setData('text/plain', item.id); // Firefox needs data to start a drag.
		const row = (event.currentTarget as HTMLElement).closest('tr');
		if (row) event.dataTransfer.setDragImage(row, 16, row.offsetHeight / 2);
	}

	function endDrag() {
		dragging = null;
		drop = null;
	}

	/** Last visible row of a group, where an "after this group" line is drawn. */
	function lastRowKey(groupId: string): string {
		const section = sections.find((s) => s.group?.id === groupId);
		if (collapsed.has(groupId) || !section) return `g:${groupId}`;
		const last = section.fields.filter((f) => f.source === source).at(-1);
		return last ? `f:${last.id}` : `e:${groupId}`;
	}

	function groupOfRow(row: Row): string | null {
		return row.kind === 'group' ? row.group.id : row.groupId;
	}

	function dropFor(row: Row, top: boolean): Drop | null {
		if (!dragging) return null;
		if (dragging.kind === 'field') {
			if (row.kind === 'field') {
				return {
					kind: 'field',
					target: top ? { groupId: row.groupId, beforeId: row.field.id } : after(row.field.id),
					line: { key: row.key, pos: top ? 'top' : 'bottom' }
				};
			}
			if (row.kind === 'empty') {
				return {
					kind: 'field',
					target: { groupId: row.groupId, beforeId: null },
					line: { key: row.key, pos: 'top' }
				};
			}
			// Group header: top half = end of the section above, bottom half = start of this group.
			if (top) {
				const prevGroup = def.groups[row.index - 1]?.id ?? null;
				return {
					kind: 'field',
					target: { groupId: prevGroup, beforeId: null },
					line: { key: row.key, pos: 'top' }
				};
			}
			const first = sections.find((s) => s.group?.id === row.group.id)?.fields[0]?.id ?? null;
			return {
				kind: 'field',
				target: { groupId: row.group.id, beforeId: first },
				line: { key: row.key, pos: 'bottom' }
			};
		}

		// Dragging a group: it can only go between groups.
		if (!showGroups) return null;
		const groupId = groupOfRow(row);
		if (groupId === null) {
			const first = def.groups[0];
			return first
				? { kind: 'group', beforeId: first.id, line: { key: `g:${first.id}`, pos: 'top' } }
				: null;
		}
		if (row.kind === 'group' && top) {
			return { kind: 'group', beforeId: groupId, line: { key: row.key, pos: 'top' } };
		}
		const i = def.groups.findIndex((g) => g.id === groupId);
		return {
			kind: 'group',
			beforeId: def.groups[i + 1]?.id ?? null,
			line: { key: lastRowKey(groupId), pos: 'bottom' }
		};
	}

	function onDragOver(event: DragEvent, row: Row) {
		if (!dragging) return;
		const el = event.currentTarget as HTMLElement;
		const rect = el.getBoundingClientRect();
		const next = dropFor(row, event.clientY < rect.top + rect.height / 2);
		if (!next) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		drop = next;
	}

	function onDrop(event: DragEvent) {
		event.preventDefault();
		if (dragging && drop) {
			if (drop.kind === 'field' && dragging.kind === 'field') {
				def = moveFieldTo(def, dragging.id, drop.target);
			} else if (drop.kind === 'group' && dragging.kind === 'group') {
				def = moveGroupTo(def, dragging.id, drop.beforeId);
			}
		}
		endDrag();
	}

	function lineClass(key: string): string {
		if (!drop || drop.line.key !== key) return '';
		return drop.line.pos === 'top'
			? '[&>td]:shadow-[inset_0_2px_0_0_var(--color-primary)]'
			: '[&>td]:shadow-[inset_0_-2px_0_0_var(--color-primary)]';
	}

	/** Clicks on controls inside a row must not open the field editor. */
	const stop = (e: Event) => e.stopPropagation();

	const revealOnRowHover =
		'opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100';
</script>

{#snippet handle(item: Dragging, label: string)}
	<button
		type="button"
		draggable="true"
		aria-label={label}
		title={label}
		class={cn(
			'inline-flex size-7 cursor-grab items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing',
			dragging?.id === item.id ? 'opacity-100' : revealOnRowHover
		)}
		ondragstart={(e) => startDrag(e, item)}
		ondragend={endDrag}
		onclick={stop}
	>
		<GripVertical class="size-4" />
	</button>
{/snippet}

{#snippet withTooltip(text: string, content: import('svelte').Snippet)}
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<span {...props} class="inline-flex">{@render content()}</span>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content>{text}</Tooltip.Content>
	</Tooltip.Root>
{/snippet}

<Table.Root class="table-fixed">
	<Table.Header>
		<Table.Row class="hover:bg-transparent">
			<Table.Head class="w-10 pl-2">
				<span class="sr-only">{m.dm_col_order()}</span>
			</Table.Head>
			<Table.Head>{m.dm_field_name()}</Table.Head>
			<Table.Head>{m.dm_field_label()}</Table.Head>
			<Table.Head class="w-24 text-center">{m.dm_col_required()}</Table.Head>
			<Table.Head class="w-20 pr-3">
				<span class="sr-only">{m.common_actions()}</span>
			</Table.Head>
		</Table.Row>
	</Table.Header>
	<Table.Body>
		{#if rows.length === 0}
			<Table.Row class="hover:bg-transparent">
				<Table.Cell colspan={5} class="py-10 text-center whitespace-normal text-muted-foreground">
					{m.dm_no_fields()}
				</Table.Cell>
			</Table.Row>
		{/if}
		{#each rows as row (row.key)}
			{#if row.kind === 'group'}
				{@const group = row.group}
				{@const groupIssues = issuesFor(group.id)}
				{@const isCollapsed = collapsed.has(group.id)}
				<Table.Row
					class={cn(
						'group/row cursor-pointer bg-muted/50 hover:bg-muted/70',
						dragging?.id === group.id && 'opacity-50',
						lineClass(row.key)
					)}
					onclick={() => toggleGroup(group.id)}
					ondragover={(e: DragEvent) => onDragOver(e, row)}
					ondrop={onDrop}
				>
					<Table.Cell class="pl-2">
						{@render handle({ kind: 'group', id: group.id }, m.dm_drag_group())}
					</Table.Cell>
					<Table.Cell colspan={2}>
						<div class="flex min-w-0 items-center gap-2">
							<button
								type="button"
								class="inline-flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
								aria-expanded={!isCollapsed}
								aria-label={isCollapsed ? m.dm_expand_group() : m.dm_collapse_group()}
								onclick={(e) => (stop(e), toggleGroup(group.id))}
							>
								{#if isCollapsed}<ChevronRight class="size-4" />{:else}<ChevronDown
										class="size-4"
									/>{/if}
							</button>
							<span class="truncate font-semibold">{t(group.title) || m.dm_untitled_group()}</span>
							<span class="text-muted-foreground">
								{row.count}<span class="sr-only"> {m.dm_field_count({ count: row.count })}</span>
							</span>
							{#if t(group.description)}
								<span class="truncate text-xs text-muted-foreground">{t(group.description)}</span>
							{/if}
							{#if groupIssues.length}
								<span class="inline-flex items-center gap-1 text-xs text-destructive">
									<CircleAlert class="size-3.5" />{issueMessage(groupIssues[0])}
								</span>
							{/if}
						</div>
					</Table.Cell>
					<Table.Cell></Table.Cell>
					<Table.Cell class="pr-3" onclick={stop}>
						<div class="flex justify-end gap-0.5">
							<Button
								variant="ghost"
								size="icon"
								class="size-7"
								aria-label={m.dm_add_field_to_group()}
								title={m.dm_add_field_to_group()}
								onclick={() => onAddField(group.id)}
							>
								<Plus />
							</Button>
							<DropdownMenu.Root>
								<DropdownMenu.Trigger>
									{#snippet child({ props })}
										<Button
											variant="ghost"
											size="icon"
											class={cn('size-7', revealOnRowHover)}
											aria-label={m.dm_group_actions()}
											{...props}
										>
											<Ellipsis />
										</Button>
									{/snippet}
								</DropdownMenu.Trigger>
								<DropdownMenu.Content align="end" class="min-w-44">
									<DropdownMenu.Item onSelect={() => onOpenGroup(group.id)}>
										<Pencil />{m.dm_edit_group()}
									</DropdownMenu.Item>
									<DropdownMenu.Item onSelect={() => onAddField(group.id)}>
										<Plus />{m.dm_add_field_to_group()}
									</DropdownMenu.Item>
									<DropdownMenu.Separator />
									<DropdownMenu.Item
										disabled={row.index === 0}
										onSelect={() => moveGroupBy(group.id, -1)}
									>
										<MoveUp />{m.dm_move_group_up()}
									</DropdownMenu.Item>
									<DropdownMenu.Item
										disabled={row.index === def.groups.length - 1}
										onSelect={() => moveGroupBy(group.id, 1)}
									>
										<MoveDown />{m.dm_move_group_down()}
									</DropdownMenu.Item>
									<DropdownMenu.Separator />
									<DropdownMenu.Item variant="destructive" onSelect={() => onDeleteGroup(group.id)}>
										<Trash2 />{m.dm_group_delete()}
									</DropdownMenu.Item>
								</DropdownMenu.Content>
							</DropdownMenu.Root>
						</div>
					</Table.Cell>
				</Table.Row>
			{:else if row.kind === 'empty'}
				<Table.Row
					class={cn('hover:bg-transparent', lineClass(row.key))}
					ondragover={(e: DragEvent) => onDragOver(e, row)}
					ondrop={onDrop}
				>
					<Table.Cell></Table.Cell>
					<Table.Cell colspan={4} class="py-3 text-xs text-muted-foreground">
						<span class="pl-6">{m.dm_group_empty()}</span>
					</Table.Cell>
				</Table.Row>
			{:else}
				{@const field = row.field}
				{@const fieldIssues = issuesFor(field.id)}
				{@const TypeIcon = typeIcon(field)}
				{@const name = field.name || m.dm_unnamed_field()}
				<Table.Row
					class={cn(
						'group/row cursor-pointer',
						activeFieldId === field.id && 'bg-accent',
						dragging?.id === field.id && 'opacity-50',
						lineClass(row.key)
					)}
					onclick={() => onOpenField(field.id)}
					ondragover={(e: DragEvent) => onDragOver(e, row)}
					ondrop={onDrop}
				>
					<Table.Cell class="pl-2">
						{@render handle({ kind: 'field', id: field.id }, m.dm_drag_field())}
					</Table.Cell>
					<Table.Cell>
						<div class={cn('flex min-w-0 items-center gap-2', showGroups && row.groupId && 'pl-6')}>
							{#snippet typeIconContent()}
								<TypeIcon class="size-4 text-muted-foreground" aria-hidden="true" />
								<span class="sr-only">{typeTooltip(field)}</span>
							{/snippet}
							{@render withTooltip(typeTooltip(field), typeIconContent)}
							<button
								type="button"
								class="truncate text-left font-mono text-[13px] outline-none hover:underline focus-visible:underline"
							>
								{name}
							</button>
							{#if isUsed(field)}
								<Badge variant="outline" class="shrink-0">{m.dm_in_use()}</Badge>
							{/if}
							{#if fieldIssues.length}
								{#snippet issueContent()}
									<CircleAlert class="size-4 text-destructive" aria-hidden="true" />
									<span class="sr-only">{fieldIssues.map(issueMessage).join(' ')}</span>
								{/snippet}
								{@render withTooltip(fieldIssues.map(issueMessage).join(' '), issueContent)}
							{/if}
						</div>
					</Table.Cell>
					<Table.Cell class="truncate">{t(field.label)}</Table.Cell>
					<Table.Cell class="text-center">
						{#if field.required}
							<Check class="mx-auto size-4" aria-hidden="true" />
							<span class="sr-only">{m.dm_col_required()}</span>
						{/if}
					</Table.Cell>
					<Table.Cell class="pr-3" onclick={stop}>
						<div class="flex justify-end">
							<DropdownMenu.Root>
								<DropdownMenu.Trigger>
									{#snippet child({ props })}
										<Button
											variant="ghost"
											size="icon"
											class={cn('size-7', revealOnRowHover)}
											aria-label={m.dm_field_actions({ name })}
											{...props}
										>
											<Ellipsis />
										</Button>
									{/snippet}
								</DropdownMenu.Trigger>
								<DropdownMenu.Content align="end" class="min-w-44">
									<DropdownMenu.Item onSelect={() => onOpenField(field.id)}>
										<Pencil />{m.dm_edit_field()}
									</DropdownMenu.Item>
									<DropdownMenu.Separator />
									<DropdownMenu.Item disabled={!row.prevId} onSelect={() => moveFieldBy(row, -1)}>
										<MoveUp />{m.common_move_up()}
									</DropdownMenu.Item>
									<DropdownMenu.Item disabled={!row.nextId} onSelect={() => moveFieldBy(row, 1)}>
										<MoveDown />{m.common_move_down()}
									</DropdownMenu.Item>
									<DropdownMenu.Separator />
									<DropdownMenu.Item variant="destructive" onSelect={() => onDeleteField(field)}>
										<Trash2 />{m.dm_field_delete()}
									</DropdownMenu.Item>
								</DropdownMenu.Content>
							</DropdownMenu.Root>
						</div>
					</Table.Cell>
				</Table.Row>
			{/if}
		{/each}
	</Table.Body>
</Table.Root>
