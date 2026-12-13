<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { NativeSelect } from '#lib/components/ui/native-select/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import {
		translate,
		type FieldDefinition,
		type GroupDefinition,
		type Translatable
	} from '#lib/data-models/definition.js';
	import { dataModelCrumbs } from '#lib/data-models/crumbs.js';
	import {
		fieldSourceLabel,
		fieldTypeLabel,
		formatDateTime,
		inputTypeLabel
	} from '#lib/data-models/messages.js';
	import { m } from '#lib/paraglide/messages.js';
	import { dataModelPaths } from '#lib/paths.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const crumbs = $derived([
		...dataModelCrumbs(data.folders, data.model.folderId),
		{ label: data.model.name, href: dataModelPaths.editor(data.model.id) },
		{ label: m.dm_history(), href: dataModelPaths.history(data.model.id) },
		{ label: m.dm_compare_title() }
	]);
	const versionNumbers = $derived(
		Array.from({ length: data.latestNo }, (_, i) => data.latestNo - i)
	);
	const locale = $derived(getLocale());

	/** All locales of a translatable, e.g. "EN: First name · NL: Voornaam". */
	const allLocales = (text: Translatable | undefined) =>
		Object.entries(text ?? {})
			.map(([l, v]) => `${l.toUpperCase()}: ${v}`)
			.join(' · ') || '-';

	const groupTitle = (defGroups: GroupDefinition[], id: string | null) =>
		id
			? translate(defGroups.find((g) => g.id === id)?.title, locale, data.defaultLocale) || id
			: m.dm_no_group();

	const propertyLabels: Record<string, () => string> = {
		name: m.dm_field_name,
		label: m.dm_field_label,
		type: m.dm_field_type,
		source: m.dm_field_source,
		required: m.dm_field_required,
		group: m.dm_field_group,
		options: m.dm_options,
		input: m.dm_form_options,
		position: m.dm_position,
		title: m.dm_group_title,
		description: m.dm_group_description
	};

	function describeInput(f: FieldDefinition): string {
		if (!f.input) return '-';
		const parts = [inputTypeLabel(f.input.type)];
		const help = allLocales(f.input.help);
		if (help !== '-') parts.push(`${m.dm_help_text()}: ${help}`);
		if (f.input.default) parts.push(`${m.dm_default_value()}: ${f.input.default}`);
		const v = Object.entries(f.input.validation)
			.map(([k, val]) => `${k}=${typeof val === 'object' ? allLocales(val) : val}`)
			.join(', ');
		if (v) parts.push(`${m.dm_validation()}: ${v}`);
		return parts.join(' · ');
	}

	function describe(f: FieldDefinition, property: string, side: 'from' | 'to'): string {
		const groups = side === 'from' ? data.from.definition.groups : data.to.definition.groups;
		switch (property) {
			case 'name':
				return f.name;
			case 'label':
				return allLocales(f.label);
			case 'type':
				return fieldTypeLabel[f.type]();
			case 'source':
				return fieldSourceLabel[f.source]();
			case 'required':
				return f.required ? m.common_yes() : m.common_no();
			case 'group':
				return groupTitle(groups, f.groupId);
			case 'options':
				return (f.options ?? []).map((o) => o.value).join(', ') || '-';
			case 'input':
				return describeInput(f);
			case 'position':
				return side === 'to' ? m.dm_position_moved() : '';
			default:
				return '';
		}
	}

	const nothingChanged = $derived(data.diff.fields.length === 0 && data.diff.groups.length === 0);
</script>

<svelte:head><title>{m.dm_compare_title()} · {data.model.name} · Telstar1</title></svelte:head>

<PageHeader {crumbs} title={m.dm_compare_title()}>
	{#snippet actions()}
		<form method="GET" class="flex flex-wrap items-center gap-2">
			<Label for="from" class="text-sm text-muted-foreground">{m.dm_compare_from()}</Label>
			<NativeSelect id="from" name="from" value={String(data.from.versionNo)} class="w-24">
				{#each versionNumbers as n (n)}<option value={String(n)}>v{n}</option>{/each}
			</NativeSelect>
			<Label for="to" class="text-sm text-muted-foreground">{m.dm_compare_to()}</Label>
			<NativeSelect id="to" name="to" value={String(data.to.versionNo)} class="w-24">
				{#each versionNumbers as n (n)}<option value={String(n)}>v{n}</option>{/each}
			</NativeSelect>
			<Button type="submit" variant="outline">{m.dm_compare_button()}</Button>
		</form>
	{/snippet}
</PageHeader>

<div class="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
	{#each [data.from, data.to] as v, i (i)}
		{#if i === 1}<ArrowRight class="hidden size-5 text-muted-foreground md:block" />{/if}
		<Card.Root class="gap-1 py-4">
			<Card.Content class="grid gap-1">
				<div class="flex items-center gap-2">
					<Badge variant={i === 1 ? 'default' : 'secondary'}>v{v.versionNo}</Badge>
					<span class="text-sm">{formatDateTime(v.createdAt, locale)} · {v.createdBy ?? '-'}</span>
				</div>
				<p class="text-sm text-muted-foreground">{v.note || '-'}</p>
			</Card.Content>
		</Card.Root>
	{/each}
</div>

{#if nothingChanged}
	<p class="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
		{m.dm_compare_same()}
	</p>
{:else}
	{#if data.diff.groups.length}
		<h2 class="text-lg font-semibold">{m.dm_compare_groups()}</h2>
		<Card.Root class="py-0">
			<Table.Root>
				<Table.Body>
					{#each data.diff.groups as c, i (i)}
						<Table.Row>
							<Table.Cell class="w-28 pl-4">
								<Badge
									variant={c.kind === 'added'
										? 'default'
										: c.kind === 'removed'
											? 'destructive'
											: 'outline'}
								>
									{c.kind === 'added'
										? m.dm_change_added()
										: c.kind === 'removed'
											? m.dm_change_removed()
											: m.dm_change_changed()}
								</Badge>
							</Table.Cell>
							<Table.Cell class="whitespace-normal">
								{#if c.kind === 'changed'}
									<span class="font-medium">
										{translate(c.after.title, locale, data.defaultLocale)}
									</span>
									<ul class="mt-1 grid gap-0.5 text-xs text-muted-foreground">
										{#each c.properties as p (p)}
											<li>
												{propertyLabels[p]?.() ?? p}{#if p !== 'position'}: {allLocales(
														p === 'title' ? c.before.title : c.before.description
													)} → {allLocales(
														p === 'title' ? c.after.title : c.after.description
													)}{/if}
											</li>
										{/each}
									</ul>
								{:else}
									<span class="font-medium">{allLocales(c.group.title)}</span>
								{/if}
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</Card.Root>
	{/if}

	{#if data.diff.fields.length}
		<h2 class="text-lg font-semibold">{m.dm_compare_fields()}</h2>
		<Card.Root class="py-0">
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<Table.Head class="w-28 pl-4">{m.dm_compare_change()}</Table.Head>
						<Table.Head>{m.dm_field_name()}</Table.Head>
						<Table.Head>{m.dm_compare_property()}</Table.Head>
						<Table.Head>v{data.from.versionNo}</Table.Head>
						<Table.Head class="pr-4">v{data.to.versionNo}</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each data.diff.fields as c, i (i)}
						{#if c.kind === 'changed'}
							{#each c.properties as p, j (p)}
								<Table.Row>
									{#if j === 0}
										<Table.Cell class="pl-4 align-top" rowspan={c.properties.length}>
											<Badge variant="outline">{m.dm_change_changed()}</Badge>
										</Table.Cell>
										<Table.Cell
											class="align-top font-mono text-[13px]"
											rowspan={c.properties.length}
										>
											{c.after.name}
										</Table.Cell>
									{/if}
									<Table.Cell class="text-sm">{propertyLabels[p]?.() ?? p}</Table.Cell>
									<Table.Cell
										class="max-w-xs text-sm whitespace-normal text-muted-foreground line-through decoration-destructive/40"
									>
										{describe(c.before, p, 'from')}
									</Table.Cell>
									<Table.Cell class="max-w-xs pr-4 text-sm whitespace-normal">
										{describe(c.after, p, 'to')}
									</Table.Cell>
								</Table.Row>
							{/each}
						{:else}
							{@const f = c.field}
							<Table.Row>
								<Table.Cell class="pl-4">
									<Badge variant={c.kind === 'added' ? 'default' : 'destructive'}>
										{c.kind === 'added' ? m.dm_change_added() : m.dm_change_removed()}
									</Badge>
								</Table.Cell>
								<Table.Cell class="font-mono text-[13px]">{f.name}</Table.Cell>
								<Table.Cell
									colspan={3}
									class="pr-4 text-sm whitespace-normal text-muted-foreground"
								>
									{allLocales(f.label)} · {fieldTypeLabel[f.type]()} · {fieldSourceLabel[
										f.source
									]()}{f.required ? ` · ${m.dm_field_required()}` : ''}
								</Table.Cell>
							</Table.Row>
						{/if}
					{/each}
				</Table.Body>
			</Table.Root>
		</Card.Root>
	{/if}
{/if}
