/**
 * Sample data of a template: example values for the fields of its data model, used to preview
 * and (later) to render a test PDF. Stored with the template version in meta.sampleData.
 *
 * Shape, chosen so it feeds straight into Handlebars: each recipient is rendered with
 * `{ ...userInput, ...recipient }`, so `{{firstName}}` and `{{subject}}` work alike (field names
 * are unique within a data model).
 *
 *   { "userInput": { "subject": "Welcome" },              // filled in once per communication
 *     "recipients": [ { "firstName": "Jane" }, ... ] }    // database fields, one per recipient
 */

export type SampleRecord = Record<string, unknown>;
export type SampleData = { userInput: SampleRecord; recipients: SampleRecord[] };

/** Field information the check and the generator need (from the linked data model). */
export type SampleField = {
	name: string;
	type: 'text' | 'number' | 'date' | 'boolean' | 'email' | 'list';
	source: 'data' | 'userinput';
	required: boolean;
	/** Allowed values, for type `list`. */
	options?: string[];
};

/** Largest sample data that can be saved, as JSON text. */
export const MAX_SAMPLE_BYTES = 500_000;

const isRecord = (v: unknown): v is SampleRecord =>
	!!v && typeof v === 'object' && !Array.isArray(v);

/** Stored or submitted sample data; null when missing or not in the expected shape. */
export function parseSampleData(raw: unknown): SampleData | null {
	if (!isRecord(raw)) return null;
	const userInput = raw.userInput === undefined ? {} : raw.userInput;
	const recipients = raw.recipients === undefined ? [] : raw.recipients;
	if (!isRecord(userInput) || !Array.isArray(recipients) || !recipients.every(isRecord)) {
		return null;
	}
	return { userInput, recipients };
}

export type SampleTextResult =
	| { ok: true; value: SampleData | null }
	| { ok: false; error: 'syntax' | 'shape' | 'too_large'; detail?: string };

/** What the user typed. Empty text means no sample data. */
export function parseSampleText(text: string): SampleTextResult {
	if (!text.trim()) return { ok: true, value: null };
	if (new Blob([text]).size > MAX_SAMPLE_BYTES) return { ok: false, error: 'too_large' };
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch (err) {
		return { ok: false, error: 'syntax', detail: err instanceof Error ? err.message : '' };
	}
	const value = parseSampleData(raw);
	return value ? { ok: true, value } : { ok: false, error: 'shape' };
}

export const formatSampleData = (value: SampleData | null) =>
	value ? JSON.stringify(value, null, 2) : '';

function exampleValue(field: SampleField, row: number): unknown {
	switch (field.type) {
		case 'number':
			return row === 0 ? 42.5 : 17;
		case 'date':
			return row === 0 ? '2026-01-31' : '2026-12-01';
		case 'boolean':
			return row === 0;
		case 'email':
			return row === 0 ? 'jane.doe@example.com' : 'john.smith@example.com';
		case 'list':
			return field.options?.[row % Math.max(field.options.length, 1)] ?? '';
		default:
			return row === 0 ? `Sample ${field.name}` : `Another ${field.name}`;
	}
}

/** A skeleton with every field of the model: user input once, and two recipients. */
export function generateSampleData(fields: SampleField[]): SampleData {
	const record = (source: SampleField['source'], row: number) =>
		Object.fromEntries(
			fields.filter((f) => f.source === source).map((f) => [f.name, exampleValue(f, row)])
		);
	return { userInput: record('userinput', 0), recipients: [record('data', 0), record('data', 1)] };
}

export type SampleIssue =
	| { code: 'unknown'; name: string; where: string }
	| { code: 'wrong_place'; name: string; where: string }
	| { code: 'missing'; name: string; where: string }
	| { code: 'type'; name: string; where: string; type: SampleField['type'] }
	| { code: 'option'; name: string; where: string };

function typeMatches(field: SampleField, value: unknown): boolean {
	if (value === null || value === '') return true; // Empty is checked as "missing", if required.
	switch (field.type) {
		case 'number':
			return typeof value === 'number';
		case 'boolean':
			return typeof value === 'boolean';
		case 'date':
			return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value);
		case 'email':
			return typeof value === 'string' && /^[^@\s]+@[^@\s]+$/.test(value);
		default:
			return typeof value === 'string';
	}
}

/**
 * Soft check against the data model: unknown fields, fields in the wrong part (a recipient field
 * under userInput or the other way round), missing required fields and values of the wrong type.
 * `where` is "userInput" or "recipients[0]". Saving is never blocked by these.
 */
export function checkSampleData(data: SampleData, fields: SampleField[]): SampleIssue[] {
	const byName = new Map(fields.map((f) => [f.name, f]));
	const issues: SampleIssue[] = [];
	const checkRecord = (record: SampleRecord, source: SampleField['source'], where: string) => {
		for (const [name, value] of Object.entries(record)) {
			const field = byName.get(name);
			if (!field) issues.push({ code: 'unknown', name, where });
			else if (field.source !== source) issues.push({ code: 'wrong_place', name, where });
			else if (!typeMatches(field, value)) {
				issues.push({ code: 'type', name, where, type: field.type });
			} else if (
				field.type === 'list' &&
				typeof value === 'string' &&
				value !== '' &&
				field.options &&
				!field.options.includes(value)
			) {
				issues.push({ code: 'option', name, where });
			}
		}
		for (const f of fields) {
			if (f.source !== source || !f.required) continue;
			const value = record[f.name];
			if (value === undefined || value === null || value === '') {
				issues.push({ code: 'missing', name: f.name, where });
			}
		}
	};
	checkRecord(data.userInput, 'userinput', 'userInput');
	data.recipients.forEach((r, i) => checkRecord(r, 'data', `recipients[${i}]`));
	return issues;
}
