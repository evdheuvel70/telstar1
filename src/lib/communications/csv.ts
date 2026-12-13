import Papa from 'papaparse';

/**
 * Reading uploaded CSV files (PapaParse). The first row holds the column headers; every other
 * row becomes an object keyed by those headers, with the values as text, exactly as in the file.
 */

export const CSV_MAX_BYTES = 10 * 1024 * 1024;
export const CSV_MAX_ROWS = 20_000;
export const CSV_MAX_COLUMNS = 200;

export type CsvRow = Record<string, string>;

export type ParsedCsv = {
	columns: string[];
	rows: CsvRow[];
	/** The delimiter PapaParse detected, e.g. "," or ";". */
	delimiter: string;
};

export type CsvError = 'empty' | 'no_header' | 'no_rows' | 'too_many_rows' | 'too_many_columns';

/**
 * Text of an uploaded file. UTF-8 (with or without BOM) is expected; files that are not valid
 * UTF-8 are read as Windows-1252, which is what Excel on Windows writes for "CSV".
 */
export function decodeCsv(bytes: ArrayBuffer): string {
	let text: string;
	try {
		text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
	} catch {
		text = new TextDecoder('windows-1252').decode(bytes);
	}
	return text.replace(/^\uFEFF/, '');
}

/** Headers made usable as keys: trimmed, empty ones named "Column N", duplicates numbered. */
export function cleanHeaders(raw: string[]): string[] {
	const seen = new Map<string, number>();
	return raw.map((h, i) => {
		let name = (h ?? '').trim() || `Column ${i + 1}`;
		const key = name.toLowerCase();
		const count = seen.get(key) ?? 0;
		seen.set(key, count + 1);
		if (count > 0) name = `${name} (${count + 1})`;
		return name;
	});
}

export function parseCsv(
	text: string
): { ok: true; csv: ParsedCsv } | { ok: false; error: CsvError } {
	if (!text.trim()) return { ok: false, error: 'empty' };

	const result = Papa.parse<string[]>(text, {
		header: false,
		skipEmptyLines: 'greedy',
		delimitersToGuess: [',', ';', '\t', '|']
	});
	const [header, ...body] = result.data;
	if (!header || header.every((h) => !h.trim())) return { ok: false, error: 'no_header' };
	if (header.length > CSV_MAX_COLUMNS) return { ok: false, error: 'too_many_columns' };
	if (body.length === 0) return { ok: false, error: 'no_rows' };
	if (body.length > CSV_MAX_ROWS) return { ok: false, error: 'too_many_rows' };

	const columns = cleanHeaders(header);
	const rows = body.map((cells) => {
		const row: CsvRow = {};
		columns.forEach((c, i) => (row[c] = (cells[i] ?? '').trim()));
		return row;
	});
	return { ok: true, csv: { columns, rows, delimiter: result.meta.delimiter } };
}

/** Per column: how many rows leave it empty. */
export function emptyCounts(csv: ParsedCsv): Record<string, number> {
	const counts: Record<string, number> = {};
	for (const c of csv.columns) counts[c] = csv.rows.filter((r) => !r[c]).length;
	return counts;
}
