import { parseDefinition, type DataModelDefinition } from './definition.js';

/** Marker in exported files, so Import JSON can tell a data model export from other JSON. */
export const DATA_MODEL_EXPORT_FORMAT = 'telstar1.data-model';

export type ImportResult =
	| { ok: true; definition: DataModelDefinition; name: string | null; versionNo: number | null }
	| { ok: false; reason: 'json' | 'format' | 'version' };

/**
 * Read the text of an exported file. Accepts the export wrapper
 * ({ format, formatVersion, name, definition, ... }) or a bare definition ({ groups, fields }).
 * Unknown properties are dropped; the result still has to pass validateDefinition() to be saved.
 */
export function parseDataModelExport(text: string): ImportResult {
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		return { ok: false, reason: 'json' };
	}
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, reason: 'format' };
	const obj = raw as Record<string, unknown>;

	let source: unknown = obj;
	let name: string | null = null;
	let versionNo: number | null = null;
	if ('format' in obj || 'definition' in obj) {
		if (obj.format !== DATA_MODEL_EXPORT_FORMAT) return { ok: false, reason: 'format' };
		if (typeof obj.formatVersion === 'number' && obj.formatVersion > 1) {
			return { ok: false, reason: 'version' };
		}
		source = obj.definition;
		name = typeof obj.name === 'string' ? obj.name : null;
		versionNo = typeof obj.versionNo === 'number' ? obj.versionNo : null;
	}
	const definition = parseDefinition(source);
	if (!definition) return { ok: false, reason: 'format' };
	return { ok: true, definition, name, versionNo };
}
