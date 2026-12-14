import type { FieldDefinition } from '#lib/data-models/definition.js';

/**
 * Values of the user input fields of a communication (communications.field_values): field name ->
 * value, typed for Handlebars. Text, email, date (YYYY-MM-DD) and list values are strings,
 * numbers are numbers, booleans are booleans. Empty fields are left out.
 */
export type FieldValues = Record<string, string | number | boolean>;

export type FieldError =
	| 'required'
	| 'number'
	| 'min'
	| 'max'
	| 'minLength'
	| 'maxLength'
	| 'pattern'
	| 'email'
	| 'date'
	| 'option';

export const userInputFields = (fields: FieldDefinition[]) =>
	fields.filter((f) => f.source === 'userinput');

/** Form field name for a data model field. */
export const inputName = (f: FieldDefinition) => `f.${f.name}`;

/** A stored value as form text; anything that is not a plain value counts as empty. */
export const valueText = (v: unknown): string =>
	typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? String(v) : '';

const today = () => new Date().toISOString().slice(0, 10);

/** What the form shows: saved values, else the field's default (`today` for dates). */
export function initialValues(fields: FieldDefinition[], saved: Record<string, unknown>) {
	const out: Record<string, string> = {};
	for (const f of userInputFields(fields)) {
		const v = saved[f.name];
		if (v !== undefined && v !== null) out[f.name] = valueText(v);
		else {
			const d = f.input?.default ?? '';
			out[f.name] = f.type === 'date' && d === 'today' ? today() : d;
		}
	}
	return out;
}

/** Reads posted form values. Checkboxes post nothing when unticked. */
export function readFormValues(fields: FieldDefinition[], form: FormData): Record<string, string> {
	const out: Record<string, string> = {};
	for (const f of userInputFields(fields)) {
		const raw = form.get(inputName(f));
		const text = typeof raw === 'string' ? raw.trim() : '';
		out[f.name] = f.type === 'boolean' ? (text === 'true' ? 'true' : 'false') : text;
	}
	return out;
}

/**
 * Checks the values against the data model and converts them. With `requireAll` false (saving
 * a draft) empty required fields are allowed; values that are filled in must still be valid.
 */
export function validateValues(
	fields: FieldDefinition[],
	raw: Record<string, string>,
	requireAll: boolean
): { values: FieldValues; errors: Record<string, FieldError> } {
	const values: FieldValues = {};
	const errors: Record<string, FieldError> = {};
	for (const f of userInputFields(fields)) {
		const text = (raw[f.name] ?? '').trim();
		const v = f.input?.validation ?? {};

		if (f.type === 'boolean') {
			values[f.name] = text === 'true';
			if (requireAll && f.required && text !== 'true') errors[f.name] = 'required';
			continue;
		}
		if (!text) {
			if (requireAll && f.required) errors[f.name] = 'required';
			continue;
		}

		if (f.type === 'number') {
			const n = Number(text.replace(',', '.'));
			if (!Number.isFinite(n)) errors[f.name] = 'number';
			else if (v.min !== undefined && n < v.min) errors[f.name] = 'min';
			else if (v.max !== undefined && n > v.max) errors[f.name] = 'max';
			else values[f.name] = n;
			continue;
		}
		if (f.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(text)) {
			errors[f.name] = 'date';
			continue;
		}
		if (f.type === 'list' && !(f.options ?? []).some((o) => o.value === text)) {
			errors[f.name] = 'option';
			continue;
		}
		if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
			errors[f.name] = 'email';
			continue;
		}
		if (v.minLength !== undefined && text.length < v.minLength) errors[f.name] = 'minLength';
		else if (v.maxLength !== undefined && text.length > v.maxLength) errors[f.name] = 'maxLength';
		else if (v.pattern && !safeTest(v.pattern, text)) errors[f.name] = 'pattern';
		else values[f.name] = text;
	}
	return { values, errors };
}

function safeTest(pattern: string, text: string): boolean {
	try {
		return new RegExp(`^(?:${pattern})$`).test(text);
	} catch {
		return true;
	}
}
