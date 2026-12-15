import type { DataModelDefinition, FieldDefinition } from './definition.js';

function sampleValue(field: FieldDefinition, row: number): string {
	switch (field.type) {
		case 'number':
			return String(row === 0 ? 42.5 : 17);
		case 'date':
			return row === 0 ? '2026-01-31' : '2026-12-01';
		case 'boolean':
			return row === 0 ? 'true' : 'false';
		case 'email':
			return row === 0 ? 'jane.doe@example.com' : 'john.smith@example.com';
		case 'list':
			return field.options?.[row % Math.max(field.options.length, 1)]?.value ?? '';
		default:
			return row === 0 ? `Sample ${field.name}` : `Another ${field.name}`;
	}
}

function cell(value: string, delimiter: string): string {
	return /["\r\n]/.test(value) || value.includes(delimiter)
		? `"${value.replaceAll('"', '""')}"`
		: value;
}

/**
 * Sample CSV for the recipient fields (source "data") of a model: a header row with the
 * field names and two example rows. Starts with a UTF-8 byte order mark so Excel reads
 * accents correctly. Dutch Excel expects ";" as delimiter, so it is configurable.
 */
export function sampleCsv(def: DataModelDefinition, delimiter: ',' | ';' = ','): string {
	const fields = def.fields.filter((f) => f.source === 'data');
	const rows = [
		fields.map((f) => f.name),
		fields.map((f) => sampleValue(f, 0)),
		fields.map((f) => sampleValue(f, 1))
	];
	return (
		'﻿' + rows.map((r) => r.map((v) => cell(v, delimiter)).join(delimiter)).join('\r\n') + '\r\n'
	);
}

/** Delimiter from a `?delimiter=comma|semicolon` query value. */
export const sampleCsvDelimiter = (param: string | null): ',' | ';' =>
	param === 'semicolon' ? ';' : ',';

/** A download response with the sample CSV, named `<name>-<suffix>-sample.csv`. */
export function sampleCsvResponse(
	def: DataModelDefinition,
	name: string,
	suffix: string,
	delimiter: ',' | ';'
): Response {
	const slug =
		name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '') || 'data-model';
	return new Response(sampleCsv(def, delimiter), {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="${slug}-${suffix}-sample.csv"`,
			'cache-control': 'no-store'
		}
	});
}
