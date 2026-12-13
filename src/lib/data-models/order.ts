import { fieldsByGroup, type DataModelDefinition } from './definition.js';

/**
 * Where a dragged field goes: into a section (a group, or null for "not in a group"),
 * before the field with id `beforeId`, or at the end of that section when beforeId is null.
 */
export type FieldTarget = { groupId: string | null; beforeId: string | null };

/**
 * Move a field to a new place. The display order rules stay the same: fields without a group
 * first, then each group's fields in group order (the fields array always follows that order).
 */
export function moveFieldTo(
	def: DataModelDefinition,
	fieldId: string,
	target: FieldTarget
): DataModelDefinition {
	if (target.beforeId === fieldId) return def;
	const field = def.fields.find((f) => f.id === fieldId);
	if (!field) return def;
	const groupId =
		target.groupId && def.groups.some((g) => g.id === target.groupId) ? target.groupId : null;
	const moved = { ...field, groupId };
	const rest = { ...def, fields: def.fields.filter((f) => f.id !== fieldId) };
	const sections = fieldsByGroup(rest).map((s) => {
		if ((s.group?.id ?? null) !== groupId) return s.fields;
		const fields = [...s.fields];
		const at = target.beforeId ? fields.findIndex((f) => f.id === target.beforeId) : -1;
		fields.splice(at < 0 ? fields.length : at, 0, moved);
		return fields;
	});
	return { ...def, fields: sections.flat() };
}

/** Move a group (with its fields) before the group `beforeId`, or to the end when null. */
export function moveGroupTo(
	def: DataModelDefinition,
	groupId: string,
	beforeId: string | null
): DataModelDefinition {
	if (beforeId === groupId) return def;
	const group = def.groups.find((g) => g.id === groupId);
	if (!group) return def;
	const groups = def.groups.filter((g) => g.id !== groupId);
	const at = beforeId ? groups.findIndex((g) => g.id === beforeId) : -1;
	groups.splice(at < 0 ? groups.length : at, 0, group);
	const next = { ...def, groups };
	return { ...next, fields: fieldsByGroup(next).flatMap((s) => s.fields) };
}
