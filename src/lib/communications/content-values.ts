import {
	defaultSelection,
	FORMATTING_LEVELS,
	offeredOptions,
	selectionKey,
	type AreaValues,
	type ContentArea,
	type Formatting,
	type OfferedOption,
	type SnippetResolver
} from '#lib/content/areas.js';
import {
	chipsToHandlebars,
	handlebarsToChips,
	isEmptyText,
	sameText,
	sanitizeAreaHtml,
	textLength
} from '#lib/content/rich-text.js';

/**
 * What the user edited or chose in the content areas of a communication
 * (communications.content_values, docs/interactive-content.md section 6), keyed by area id.
 * Areas without an entry show their standard text or preselected options. Edited text is kept
 * in the stored form of rich-text.ts (data fields as chips).
 */
export type EditedValue = {
	state: 'edited';
	html: string;
	/** The snippet version the edit started from (for "the standard text has changed"). */
	basedOn?: { itemId: string; versionNo: number };
};
export type Selection = { optionId?: string; itemId?: string; html?: string };
export type ChoiceValue = { selected: Selection[] };
export type AreaValue = EditedValue | ChoiceValue;
export type ContentValues = Record<string, AreaValue>;

export const areaValueKey = (a: ContentArea) => a.id || a.key;

const isRecord = (v: unknown): v is Record<string, unknown> =>
	!!v && typeof v === 'object' && !Array.isArray(v);

/** Stored values; anything not in the expected shape is dropped. */
export function parseContentValues(raw: unknown): ContentValues {
	const out: ContentValues = {};
	if (!isRecord(raw)) return out;
	for (const [key, v] of Object.entries(raw)) {
		if (!isRecord(v)) continue;
		if (v.state === 'edited' && typeof v.html === 'string') {
			const b = v.basedOn;
			out[key] = {
				state: 'edited',
				html: v.html,
				...(isRecord(b) && typeof b.itemId === 'string' && typeof b.versionNo === 'number'
					? { basedOn: { itemId: b.itemId, versionNo: b.versionNo } }
					: {})
			};
		} else if (Array.isArray(v.selected)) {
			out[key] = {
				selected: v.selected.filter(isRecord).map((s) => ({
					...(typeof s.optionId === 'string' ? { optionId: s.optionId } : {}),
					...(typeof s.itemId === 'string' ? { itemId: s.itemId } : {}),
					...(typeof s.html === 'string' ? { html: s.html } : {})
				}))
			};
		}
	}
	return out;
}

/** Values for rendering: edited text as Handlebars template text. */
export function toRenderValues(values: ContentValues): AreaValues {
	const out: AreaValues = {};
	for (const [key, v] of Object.entries(values)) {
		out[key] =
			'state' in v
				? { state: 'edited', html: chipsToHandlebars(v.html) }
				: {
						selected: v.selected.map((s) => ({
							...s,
							...(s.html !== undefined ? { html: chipsToHandlebars(s.html) } : {})
						}))
					};
	}
	return out;
}

export const areaFormatting = (a: ContentArea): Formatting =>
	(FORMATTING_LEVELS as readonly string[]).includes(a.formatting)
		? (a.formatting as Formatting)
		: 'basic';

/** The standard text of an editable area, in the stored form (fields as chips). */
export function standardText(area: ContentArea, snippets: SnippetResolver): string {
	const html = area.snippetId ? (snippets.body(area.snippetId, area.version) ?? '') : area.html;
	return handlebarsToChips(html);
}

/** The options chosen now: the user's selection, or the preselected ones. */
export function chosenOptions(
	area: ContentArea,
	value: AreaValue | undefined,
	offered: OfferedOption[]
): OfferedOption[] {
	if (value && 'selected' in value) {
		return value.selected.flatMap((s) => offered.filter((o) => o.key === selectionKey(s)));
	}
	return defaultSelection(area, offered);
}

export type AreaValueError = 'required' | 'max_length' | 'min' | 'max';

/**
 * Problems with the values. `requireAll` (Continue) also reports required areas that are empty
 * and choices below their minimum; Save draft only checks limits that would lose nothing.
 */
export function checkContentValues(
	areas: ContentArea[],
	values: ContentValues,
	snippets: SnippetResolver,
	requireAll: boolean
): Record<string, AreaValueError> {
	const errors: Record<string, AreaValueError> = {};
	for (const area of areas) {
		const key = areaValueKey(area);
		const value = values[key];
		if (area.type === 'editable') {
			const text = value && 'state' in value ? value.html : standardText(area, snippets);
			if (area.maxLength !== null && textLength(text) > area.maxLength) errors[key] = 'max_length';
			else if (requireAll && area.required && isEmptyText(text)) errors[key] = 'required';
		} else if (area.type === 'choice') {
			const count = chosenOptions(area, value, offeredOptions(area, snippets)).length;
			const max = area.mode === 'multiple' ? area.max : 1;
			if (max !== null && count > max) errors[key] = 'max';
			else if (requireAll && area.required && count === 0) errors[key] = 'required';
			else if (requireAll && area.mode === 'multiple' && area.min !== null && count < area.min) {
				errors[key] = 'min';
			}
		}
	}
	return errors;
}

/**
 * Values as they are stored (server side, on save): only areas of the template, edited text
 * sanitised with the area's profile, choices limited to what the area offers. An edit that is
 * the same as the standard text is dropped, so the area follows its snippet again.
 */
export function normaliseContentValues(
	areas: ContentArea[],
	raw: unknown,
	snippets: SnippetResolver,
	snippetVersion: (id: string) => number | null
): ContentValues {
	const input = parseContentValues(raw);
	const out: ContentValues = {};
	for (const area of areas) {
		const key = areaValueKey(area);
		const v = input[key];
		if (!v) continue;
		const formatting = areaFormatting(area);
		if (area.type === 'editable' && 'state' in v) {
			const html = sanitizeAreaHtml(v.html, formatting);
			if (sameText(html, standardText(area, snippets), formatting)) continue;
			const versionNo = area.snippetId ? (area.version ?? snippetVersion(area.snippetId)) : null;
			out[key] = {
				state: 'edited',
				html,
				...(v.basedOn
					? { basedOn: v.basedOn }
					: area.snippetId && versionNo !== null
						? { basedOn: { itemId: area.snippetId, versionNo } }
						: {})
			};
		} else if (area.type === 'choice' && 'selected' in v) {
			const offered = offeredOptions(area, snippets);
			const seen = new Set<string>();
			const selected: Selection[] = [];
			for (const s of v.selected) {
				const option = offered.find((o) => o.key === selectionKey(s));
				if (!option || seen.has(option.key)) continue;
				seen.add(option.key);
				selected.push({
					...(option.optionId ? { optionId: option.optionId } : {}),
					...(option.itemId && !option.optionId ? { itemId: option.itemId } : {}),
					...(area.editable && s.html !== undefined
						? { html: sanitizeAreaHtml(s.html, formatting) }
						: {})
				});
			}
			out[key] = { selected: area.mode === 'multiple' ? selected : selected.slice(0, 1) };
		}
	}
	return out;
}
