import type { FieldDefinition } from '#lib/data-models/definition.js';
import type { CsvRow } from './csv.js';

/**
 * Mapping of data file columns to data model fields: model field name -> column header.
 * Records keep the file's own columns; the mapping is applied when the data is used.
 */
export type ColumnMapping = Record<string, string>;

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/**
 * Suggested mapping: a column whose header equals the field's name or one of its labels,
 * ignoring case, spaces and punctuation ("First name", "first_name" and "firstName" all match).
 * Each column is used at most once.
 */
export function autoMap(fields: FieldDefinition[], columns: string[]): ColumnMapping {
	const byKey = new Map<string, string>();
	for (const c of columns) if (!byKey.has(squash(c))) byKey.set(squash(c), c);
	const used = new Set<string>();
	const mapping: ColumnMapping = {};
	for (const f of fields) {
		const keys = [f.name, ...Object.values(f.label)].map(squash).filter(Boolean);
		const column = keys.map((k) => byKey.get(k)).find((c) => c && !used.has(c));
		if (column) {
			mapping[f.name] = column;
			used.add(column);
		}
	}
	return mapping;
}

/** Keeps only entries for known fields and existing columns. */
export function cleanMapping(
	raw: unknown,
	fields: FieldDefinition[],
	columns: string[]
): ColumnMapping {
	const mapping: ColumnMapping = {};
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return mapping;
	const names = new Set(fields.map((f) => f.name));
	const cols = new Set(columns);
	for (const [field, column] of Object.entries(raw as Record<string, unknown>)) {
		if (names.has(field) && typeof column === 'string' && cols.has(column)) {
			mapping[field] = column;
		}
	}
	return mapping;
}

/** A record as template data: model field name -> value. */
export function applyMapping(row: CsvRow, mapping: ColumnMapping): Record<string, string> {
	const out: Record<string, string> = {};
	for (const [field, column] of Object.entries(mapping)) out[field] = row[column] ?? '';
	return out;
}

/** Required fields that have no column. */
export function unmappedRequired(
	fields: FieldDefinition[],
	mapping: ColumnMapping
): FieldDefinition[] {
	return fields.filter((f) => f.required && !mapping[f.name]);
}

/** Per required, mapped field: how many rows leave it empty (from the column's empty count). */
export function emptyRequiredCounts(
	fields: FieldDefinition[],
	mapping: ColumnMapping,
	emptyCounts: Record<string, number>
): { field: FieldDefinition; count: number }[] {
	return fields
		.filter((f) => f.required && mapping[f.name])
		.map((field) => ({ field, count: emptyCounts[mapping[field.name]] ?? 0 }))
		.filter((x) => x.count > 0);
}
