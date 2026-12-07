/**
 * Data model definition: the JSON stored in `data_model_versions.definition`.
 *
 * - `fields` is the ordered list of fields. A field belongs to at most one group (`groupId`).
 * - `groups` is the ordered list of groups. In the new-communication form a group renders as a
 *   fieldset. Paged forms can be added later by giving groups a page (e.g. a `pages` array and a
 *   `pageId` on each group) without changing fields.
 * - Field `id`s are stable across versions, so renames can be told apart from remove + add.
 * - Translatable texts are per-locale maps ({ "en": "First name", "nl": "Voornaam" }), resolved
 *   with a fallback to the tenant default language (see `translate`).
 */

export const FIELD_TYPES = ['text', 'number', 'date', 'boolean', 'email', 'list'] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_SOURCES = ['data', 'userinput'] as const;
/** `data`: per recipient, from the data source. `userinput`: filled in once per communication. */
export type FieldSource = (typeof FIELD_SOURCES)[number];

/** Locale code -> text. Missing or empty entries fall back (see `translate`). */
export type Translatable = Record<string, string>;

export type ListOption = { value: string; label: Translatable };

export type FieldValidation = {
	minLength?: number;
	maxLength?: number;
	min?: number;
	max?: number;
	/** Regular expression the value must match (text, email). */
	pattern?: string;
	/** Shown when the pattern does not match. */
	patternMessage?: Translatable;
};

export type InputOptions = {
	/** Key into INPUT_TYPES. Extensible: add an entry there to introduce a new input type. */
	type: string;
	help: Translatable;
	/** Default value as text. For dates the keyword `today` is allowed. */
	default: string;
	validation: FieldValidation;
};

export type FieldDefinition = {
	id: string;
	name: string;
	label: Translatable;
	type: FieldType;
	source: FieldSource;
	required: boolean;
	groupId: string | null;
	/** Allowed values, for type `list`. */
	options?: ListOption[];
	/** Form options, for source `userinput`. */
	input?: InputOptions;
};

export type GroupDefinition = {
	id: string;
	title: Translatable;
	description?: Translatable;
};

export type DataModelDefinition = {
	groups: GroupDefinition[];
	fields: FieldDefinition[];
};

/** Validation rules an input type supports. */
type RuleKey = 'length' | 'range' | 'pattern';

export type InputTypeInfo = {
	/** Data types this input can be used for. */
	types: readonly FieldType[];
	rules: readonly RuleKey[];
};

/**
 * Input types for fields the user fills in. Extend this registry (and the editor labels in
 * messages/*.json) to add more, e.g. a signature picker or an address block.
 */
export const INPUT_TYPES: Record<string, InputTypeInfo> = {
	plain: { types: ['text'], rules: ['length', 'pattern'] },
	multiline: { types: ['text'], rules: ['length'] },
	richtext: { types: ['text'], rules: ['length'] },
	number: { types: ['number'], rules: ['range'] },
	date: { types: ['date'], rules: [] },
	checkbox: { types: ['boolean'], rules: [] },
	email: { types: ['email'], rules: ['pattern'] },
	select: { types: ['list'], rules: [] },
	radio: { types: ['list'], rules: [] }
};

export function inputTypesFor(type: FieldType): string[] {
	return Object.entries(INPUT_TYPES)
		.filter(([, info]) => info.types.includes(type))
		.map(([key]) => key);
}

export function defaultInputType(type: FieldType): string {
	return inputTypesFor(type)[0] ?? 'plain';
}

export const FIELD_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9]{0,63}$/;

export function emptyDefinition(): DataModelDefinition {
	return { groups: [], fields: [] };
}

export function newId(prefix: 'fld' | 'grp'): string {
	return `${prefix}_${crypto.randomUUID().replaceAll('-', '').slice(0, 12)}`;
}

export function newField(type: FieldType = 'text', source: FieldSource = 'data'): FieldDefinition {
	const field: FieldDefinition = {
		id: newId('fld'),
		name: '',
		label: {},
		type,
		source,
		required: false,
		groupId: null
	};
	return normaliseField(field);
}

/** Make a field consistent after its type or source changed. */
export function normaliseField(field: FieldDefinition): FieldDefinition {
	const f: FieldDefinition = { ...field };
	if (f.type === 'list') f.options = f.options ?? [];
	else delete f.options;

	if (f.source === 'userinput') {
		const input = f.input ?? { type: '', help: {}, default: '', validation: {} };
		const allowed = inputTypesFor(f.type);
		const type = allowed.includes(input.type) ? input.type : defaultInputType(f.type);
		const rules = INPUT_TYPES[type]?.rules ?? [];
		const v = input.validation ?? {};
		const validation: FieldValidation = {};
		if (rules.includes('length')) {
			if (v.minLength !== undefined) validation.minLength = v.minLength;
			if (v.maxLength !== undefined) validation.maxLength = v.maxLength;
		}
		if (rules.includes('range')) {
			if (v.min !== undefined) validation.min = v.min;
			if (v.max !== undefined) validation.max = v.max;
		}
		if (rules.includes('pattern') && v.pattern) {
			validation.pattern = v.pattern;
			if (v.patternMessage) validation.patternMessage = v.patternMessage;
		}
		f.input = { type, help: input.help ?? {}, default: input.default ?? '', validation };
	} else {
		delete f.input;
	}
	return f;
}

/**
 * Text for a locale: the requested locale, then the tenant default, then any filled-in locale.
 */
export function translate(
	text: Translatable | undefined,
	locale: string,
	fallbackLocale: string
): string {
	if (!text) return '';
	const pick = (l: string) => (text[l] ?? '').trim();
	return pick(locale) || pick(fallbackLocale) || Object.values(text).find((t) => t.trim()) || '';
}

/** Drop empty locale entries so stored JSON stays tidy. */
export function cleanTranslatable(text: Translatable | undefined): Translatable {
	const out: Translatable = {};
	for (const [k, v] of Object.entries(text ?? {})) if (v && v.trim()) out[k] = v.trim();
	return out;
}

/** Fields in display order: ungrouped first, then each group's fields in group order. */
export function fieldsByGroup(def: DataModelDefinition): {
	group: GroupDefinition | null;
	fields: FieldDefinition[];
}[] {
	const known = new Set(def.groups.map((g) => g.id));
	const sections: { group: GroupDefinition | null; fields: FieldDefinition[] }[] = [
		{ group: null, fields: def.fields.filter((f) => !f.groupId || !known.has(f.groupId)) }
	];
	for (const group of def.groups) {
		sections.push({ group, fields: def.fields.filter((f) => f.groupId === group.id) });
	}
	return sections;
}

/** Put the fields array in display order, so array order always matches what the editor shows. */
export function sortFields(def: DataModelDefinition): DataModelDefinition {
	return { ...def, fields: fieldsByGroup(def).flatMap((s) => s.fields) };
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export type ValidationIssue = {
	/** Field or group id the issue is about, if any. */
	targetId?: string;
	code:
		| 'name_missing'
		| 'name_invalid'
		| 'name_duplicate'
		| 'label_missing'
		| 'options_missing'
		| 'option_value_missing'
		| 'option_value_duplicate'
		| 'group_title_missing'
		| 'pattern_invalid'
		| 'range_invalid'
		| 'default_invalid';
	/** Field name or option value the issue mentions. */
	detail?: string;
};

export function validateDefinition(
	def: DataModelDefinition,
	fallbackLocale: string
): ValidationIssue[] {
	const issues: ValidationIssue[] = [];
	const seen = new Map<string, string>();

	for (const group of def.groups) {
		if (!translate(group.title, fallbackLocale, fallbackLocale)) {
			issues.push({ targetId: group.id, code: 'group_title_missing' });
		}
	}

	for (const f of def.fields) {
		if (!f.name) issues.push({ targetId: f.id, code: 'name_missing' });
		else if (!FIELD_NAME_PATTERN.test(f.name)) {
			issues.push({ targetId: f.id, code: 'name_invalid', detail: f.name });
		} else {
			const key = f.name.toLowerCase();
			if (seen.has(key)) issues.push({ targetId: f.id, code: 'name_duplicate', detail: f.name });
			seen.set(key, f.id);
		}

		if (!translate(f.label, fallbackLocale, fallbackLocale)) {
			issues.push({ targetId: f.id, code: 'label_missing', detail: f.name });
		}

		if (f.type === 'list') {
			const options = f.options ?? [];
			if (options.length === 0) issues.push({ targetId: f.id, code: 'options_missing' });
			const values = new Set<string>();
			for (const o of options) {
				if (!o.value.trim()) issues.push({ targetId: f.id, code: 'option_value_missing' });
				else if (values.has(o.value)) {
					issues.push({ targetId: f.id, code: 'option_value_duplicate', detail: o.value });
				}
				values.add(o.value);
			}
		}

		const v = f.input?.validation;
		if (v) {
			if (v.pattern) {
				try {
					new RegExp(v.pattern);
				} catch {
					issues.push({ targetId: f.id, code: 'pattern_invalid' });
				}
			}
			if (
				(v.minLength !== undefined && v.maxLength !== undefined && v.minLength > v.maxLength) ||
				(v.min !== undefined && v.max !== undefined && v.min > v.max)
			) {
				issues.push({ targetId: f.id, code: 'range_invalid' });
			}
		}

		const d = f.input?.default ?? '';
		if (d && f.source === 'userinput') {
			const ok =
				(f.type === 'number' && !Number.isNaN(Number(d))) ||
				(f.type === 'date' && (d === 'today' || /^\d{4}-\d{2}-\d{2}$/.test(d))) ||
				(f.type === 'boolean' && (d === 'true' || d === 'false')) ||
				(f.type === 'list' && (f.options ?? []).some((o) => o.value === d)) ||
				f.type === 'text' ||
				f.type === 'email';
			if (!ok) issues.push({ targetId: f.id, code: 'default_invalid' });
		}
	}
	return issues;
}

/**
 * Parse untrusted JSON (from a form post) into a definition, keeping only known properties.
 * Returns null when the shape is wrong.
 */
export function parseDefinition(raw: unknown): DataModelDefinition | null {
	if (!raw || typeof raw !== 'object') return null;
	const obj = raw as Record<string, unknown>;
	if (!Array.isArray(obj.groups) || !Array.isArray(obj.fields)) return null;

	const str = (v: unknown) => (typeof v === 'string' ? v : '');
	const tr = (v: unknown): Translatable => {
		const out: Translatable = {};
		if (v && typeof v === 'object' && !Array.isArray(v)) {
			for (const [k, val] of Object.entries(v)) {
				if (/^[a-z]{2}(-[A-Z]{2})?$/.test(k) && typeof val === 'string' && val.trim()) {
					out[k] = val.trim().slice(0, 2000);
				}
			}
		}
		return out;
	};
	const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

	const groups: GroupDefinition[] = [];
	for (const g of obj.groups) {
		if (!g || typeof g !== 'object') return null;
		const gg = g as Record<string, unknown>;
		const group: GroupDefinition = { id: str(gg.id), title: tr(gg.title) };
		const description = tr(gg.description);
		if (Object.keys(description).length) group.description = description;
		groups.push(group);
	}

	const fields: FieldDefinition[] = [];
	for (const f of obj.fields) {
		if (!f || typeof f !== 'object') return null;
		const ff = f as Record<string, unknown>;
		const type = FIELD_TYPES.find((t) => t === ff.type);
		const source = FIELD_SOURCES.find((s) => s === ff.source);
		if (!type || !source) return null;

		const field: FieldDefinition = {
			id: str(ff.id),
			name: str(ff.name).trim(),
			label: tr(ff.label),
			type,
			source,
			required: ff.required === true,
			groupId: typeof ff.groupId === 'string' && ff.groupId ? ff.groupId : null
		};
		if (Array.isArray(ff.options)) {
			field.options = ff.options
				.filter((o): o is Record<string, unknown> => !!o && typeof o === 'object')
				.map((o) => ({ value: str(o.value).trim(), label: tr(o.label) }));
		}
		if (ff.input && typeof ff.input === 'object') {
			const i = ff.input as Record<string, unknown>;
			const v = (i.validation && typeof i.validation === 'object' ? i.validation : {}) as Record<
				string,
				unknown
			>;
			const validation: FieldValidation = {
				minLength: num(v.minLength),
				maxLength: num(v.maxLength),
				min: num(v.min),
				max: num(v.max),
				pattern: str(v.pattern) || undefined,
				patternMessage: Object.keys(tr(v.patternMessage)).length ? tr(v.patternMessage) : undefined
			};
			for (const k of Object.keys(validation) as (keyof FieldValidation)[]) {
				if (validation[k] === undefined) delete validation[k];
			}
			field.input = { type: str(i.type), help: tr(i.help), default: str(i.default), validation };
		}
		fields.push(normaliseField(field));
	}
	return { groups, fields };
}
