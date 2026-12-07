import type { DataModelDefinition, FieldDefinition, GroupDefinition } from './definition.js';

export type FieldChange =
	| { kind: 'added'; field: FieldDefinition }
	| { kind: 'removed'; field: FieldDefinition }
	| {
			kind: 'changed';
			before: FieldDefinition;
			after: FieldDefinition;
			/** Which properties differ: name, label, type, source, required, group, options, input, position. */
			properties: string[];
	  };

export type GroupChange =
	| { kind: 'added'; group: GroupDefinition }
	| { kind: 'removed'; group: GroupDefinition }
	| { kind: 'changed'; before: GroupDefinition; after: GroupDefinition; properties: string[] };

export type DefinitionDiff = { fields: FieldChange[]; groups: GroupChange[] };

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Differences between two versions, matching fields and groups by their stable id. */
export function compareDefinitions(
	before: DataModelDefinition,
	after: DataModelDefinition
): DefinitionDiff {
	const fields: FieldChange[] = [];
	const beforeFields = new Map(before.fields.map((f) => [f.id, { f }]));
	const afterIds = new Set(after.fields.map((f) => f.id));

	for (const f of after.fields) {
		const old = beforeFields.get(f.id);
		if (!old) {
			fields.push({ kind: 'added', field: f });
			continue;
		}
		const properties: string[] = [];
		if (old.f.name !== f.name) properties.push('name');
		if (!same(old.f.label, f.label)) properties.push('label');
		if (old.f.type !== f.type) properties.push('type');
		if (old.f.source !== f.source) properties.push('source');
		if (old.f.required !== f.required) properties.push('required');
		if ((old.f.groupId ?? null) !== (f.groupId ?? null)) properties.push('group');
		if (!same(old.f.options, f.options)) properties.push('options');
		if (!same(old.f.input, f.input)) properties.push('input');
		// Relative order only: ignore shifts caused by fields added or removed around it.
		const oldOrder = before.fields
			.filter((x) => afterIds.has(x.id))
			.findIndex((x) => x.id === f.id);
		const newOrder = after.fields
			.filter((x) => beforeFields.has(x.id))
			.findIndex((x) => x.id === f.id);
		if (oldOrder !== newOrder && !properties.includes('group')) properties.push('position');
		if (properties.length) fields.push({ kind: 'changed', before: old.f, after: f, properties });
	}
	for (const f of before.fields) {
		if (!afterIds.has(f.id)) fields.push({ kind: 'removed', field: f });
	}

	const groups: GroupChange[] = [];
	const beforeGroups = new Map(before.groups.map((g) => [g.id, g]));
	const afterGroupIds = new Set(after.groups.map((g) => g.id));
	for (const g of after.groups) {
		const old = beforeGroups.get(g.id);
		if (!old) {
			groups.push({ kind: 'added', group: g });
			continue;
		}
		const properties: string[] = [];
		if (!same(old.title, g.title)) properties.push('title');
		if (!same(old.description, g.description)) properties.push('description');
		const oldOrder = before.groups
			.filter((x) => afterGroupIds.has(x.id))
			.findIndex((x) => x.id === g.id);
		const newOrder = after.groups
			.filter((x) => beforeGroups.has(x.id))
			.findIndex((x) => x.id === g.id);
		if (oldOrder !== newOrder) properties.push('position');
		if (properties.length) groups.push({ kind: 'changed', before: old, after: g, properties });
	}
	for (const g of before.groups) {
		if (!afterGroupIds.has(g.id)) groups.push({ kind: 'removed', group: g });
	}

	return { fields, groups };
}

/**
 * Field names that templates may use but that disappear in `after` (removed or renamed).
 * Used to warn before saving.
 */
export function droppedFieldNames(
	before: DataModelDefinition,
	after: DataModelDefinition
): string[] {
	const afterNames = new Set(after.fields.map((f) => f.name.toLowerCase()));
	return before.fields.map((f) => f.name).filter((n) => !afterNames.has(n.toLowerCase()));
}
