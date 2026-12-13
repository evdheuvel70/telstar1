import { compareDefinitions } from '#lib/data-models/compare.js';
import {
	translate,
	type DataModelDefinition,
	type FieldDefinition
} from '#lib/data-models/definition.js';
import { summary, type ChangeSummary, type SummaryContext, type SummaryEntry } from '../types.js';

/**
 * Data model versions: a structured comparison of the definition, matching fields and groups by
 * their persistent ids (so a rename is a rename, not a removal plus an addition).
 *
 * One changed item gets a specific description ("Renamed field “name” to “fullName”"); several
 * are counted per kind ("Added 2 fields, modified 3 fields"). A field counts once, however many
 * of its properties changed. Not compared because they are not part of a version: the name,
 * description and folder of the model (not versioned) and sample data (generated from the
 * fields, not stored).
 */
export function generateDataModelSummary(
	previous: DataModelDefinition,
	current: DataModelDefinition,
	context: SummaryContext = {}
): ChangeSummary {
	const locale = context.defaultLocale ?? 'en';
	const groupTitle = (def: DataModelDefinition, id: string | null) => {
		const g = id ? def.groups.find((x) => x.id === id) : undefined;
		return g ? translate(g.title, locale, locale) : '';
	};
	const diff = compareDefinitions(previous, current);
	const removedGroupIds = new Set(
		diff.groups
			.filter((g) => g.kind === 'removed')
			.map((g) => (g.kind === 'removed' ? g.group.id : ''))
	);

	const specific: SummaryEntry[] = [];
	let fieldsAdded = 0;
	let fieldsRemoved = 0;
	let fieldsModified = 0;
	let fieldsReordered = false;

	for (const change of diff.fields) {
		if (change.kind === 'added') {
			fieldsAdded++;
			specific.push({ code: 'field_added', params: { name: change.field.name } });
			continue;
		}
		if (change.kind === 'removed') {
			fieldsRemoved++;
			specific.push({ code: 'field_removed', params: { name: change.field.name } });
			continue;
		}
		const { before, after } = change;
		let props = change.properties.filter((p) => p !== 'position');
		if (change.properties.includes('position')) fieldsReordered = true;
		// Follow-on changes, not choices of their own: a new type or source resets the list
		// options and form options, and removing a group moves its fields out of it.
		if (props.includes('type') || props.includes('source')) {
			props = props.filter((p) => p !== 'options' && p !== 'input');
		}
		if (
			props.includes('group') &&
			before.groupId &&
			removedGroupIds.has(before.groupId) &&
			!after.groupId
		) {
			props = props.filter((p) => p !== 'group');
		}
		if (!props.length) continue;
		fieldsModified++;
		specific.push(fieldEntry(props, before, after, groupTitle(current, after.groupId)));
	}

	let groupsAdded = 0;
	let groupsRemoved = 0;
	let groupsModified = 0;
	let groupsReordered = false;
	for (const change of diff.groups) {
		if (change.kind === 'added') {
			groupsAdded++;
			specific.push({
				code: 'group_added',
				params: { name: translate(change.group.title, locale, locale) }
			});
			continue;
		}
		if (change.kind === 'removed') {
			groupsRemoved++;
			specific.push({
				code: 'group_removed',
				params: { name: translate(change.group.title, locale, locale) }
			});
			continue;
		}
		const props = change.properties.filter((p) => p !== 'position');
		if (change.properties.includes('position')) groupsReordered = true;
		if (!props.length) continue;
		groupsModified++;
		const from = translate(change.before.title, locale, locale);
		const to = translate(change.after.title, locale, locale);
		specific.push(
			props.length === 1 && props[0] === 'title' && from !== to
				? { code: 'group_renamed', params: { from, to } }
				: { code: 'group_modified', params: { name: to } }
		);
	}

	const items = specific.length + (fieldsReordered ? 1 : 0) + (groupsReordered ? 1 : 0);
	if (items === 0) return summary({ code: 'fallback', params: { resource: 'data_model' } });

	if (items === 1) {
		if (specific.length) return summary(specific[0]);
		return summary({ code: fieldsReordered ? 'fields_reordered' : 'groups_reordered' });
	}

	const entries: SummaryEntry[] = [];
	const count = (code: string, n: number) => {
		if (n) entries.push({ code, params: { count: n } });
	};
	count('fields_added', fieldsAdded);
	count('fields_removed', fieldsRemoved);
	count('fields_modified', fieldsModified);
	if (fieldsReordered) entries.push({ code: 'fields_reordered' });
	count('groups_added', groupsAdded);
	count('groups_removed', groupsRemoved);
	count('groups_modified', groupsModified);
	if (groupsReordered) entries.push({ code: 'groups_reordered' });
	return summary(...entries);
}

/** Description of one modified field. Several changed properties: "Modified field “x”". */
function fieldEntry(
	props: string[],
	before: FieldDefinition,
	after: FieldDefinition,
	groupName: string
): SummaryEntry {
	const name = after.name;
	if (props.length > 1) return { code: 'field_modified', params: { name } };
	switch (props[0]) {
		case 'name':
			return { code: 'field_renamed', params: { from: before.name, to: after.name } };
		case 'label':
			return { code: 'field_label', params: { name } };
		case 'type':
			return { code: 'field_type', params: { name, from: before.type, to: after.type } };
		case 'required':
			return { code: after.required ? 'field_required' : 'field_optional', params: { name } };
		case 'source':
			return { code: 'field_source', params: { name, source: after.source } };
		case 'group':
			return after.groupId && groupName
				? { code: 'field_group', params: { name, group: groupName } }
				: { code: 'field_ungrouped', params: { name } };
		case 'options':
			return { code: 'field_options', params: { name } };
		case 'input': {
			const a = before.input;
			const b = after.input;
			const onlyDefault =
				!!a &&
				!!b &&
				a.default !== b.default &&
				JSON.stringify({ ...a, default: '' }) === JSON.stringify({ ...b, default: '' });
			return { code: onlyDefault ? 'field_default' : 'field_config', params: { name } };
		}
		default:
			return { code: 'field_modified', params: { name } };
	}
}
