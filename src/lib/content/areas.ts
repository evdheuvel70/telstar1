import { parse, type DefaultTreeAdapterMap, type Token } from 'parse5';
import type { Translatable } from '#lib/data-models/definition.js';

/**
 * Content areas: the parts of a template that the user can edit or choose when creating a
 * communication (docs/interactive-content.md). They are marked with data-* attributes on elements
 * in the template HTML, which stays the single source of truth:
 *
 *   <div data-area="intro" data-type="editable" data-label="Introduction" data-area-id="are_…">
 *     <p>Standard text, or empty with data-snippet="…"</p>
 *   </div>
 *   <div data-area="clauses" data-type="choice" data-mode="multiple" data-max="3" …>
 *     <div data-option data-snippet="…" data-preselected data-option-id="opt_…"></div>
 *     <div data-option data-label="No-claim discount" data-option-id="opt_…"><p>…</p></div>
 *   </div>
 *
 * This module reads areas from the HTML (`parseAreas`), writes changed areas back into it
 * (`applyArea`, `removeArea`), checks them (`checkAreas`) and fills them in for output and
 * preview (`expandAreas`). Edits splice the source text: everything outside the changed start
 * tags and contents stays exactly as the author typed it. Works in the browser and on the server.
 */

export const AREA_TYPES = ['editable', 'choice'] as const;
export type AreaType = (typeof AREA_TYPES)[number];

export const CHOICE_MODES = ['single', 'multiple', 'optional'] as const;
export type ChoiceMode = (typeof CHOICE_MODES)[number];

/** Formatting profiles (section 3.4): which toolbar buttons the user gets. */
export const FORMATTING_LEVELS = ['plain', 'basic', 'extended'] as const;
export type Formatting = (typeof FORMATTING_LEVELS)[number];
export const DEFAULT_FORMATTING: Formatting = 'basic';

export const AREA_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9]*$/;
export const MAX_AREA_NAME = 64;

export type AreaOption = {
	/** Stable id (data-option-id), the key of the user's choice. '' until the editor assigns one. */
	id: string;
	label: Translatable;
	snippetId: string | null;
	/** Pinned snippet version; null follows the latest (floating). */
	version: number | null;
	preselected: boolean;
	/** Inline text (the element's own content), used when there is no snippet. */
	html: string;
};

export type ContentArea = {
	/** Stable id (data-area-id); '' until the editor assigns one. */
	id: string;
	/** Identifies the area within one parse: its id, or its position when it has none. */
	key: string;
	name: string;
	/** As written; may be unknown (reported by checkAreas). */
	type: string;
	label: Translatable;
	help: Translatable;
	required: boolean;
	// editable
	snippetId: string | null;
	version: number | null;
	formatting: string;
	maxLength: number | null;
	/** Insert field offered in the editor (data-fields="off" turns it off). */
	fields: boolean;
	/** Inline standard text (editable) — the element's own content. */
	html: string;
	// choice
	mode: string;
	min: number | null;
	max: number | null;
	folderId: string | null;
	reorder: boolean;
	editable: boolean;
	options: AreaOption[];
	/** Where the area is in the source, and problems found while reading it. */
	tagName: string;
	insideEach: boolean;
	nested: boolean;
	hasEndTag: boolean;
};

type Element = DefaultTreeAdapterMap['element'];
type Node = DefaultTreeAdapterMap['node'];

/** Area attributes the editor manages. All other attributes of the element are kept as typed. */
const AREA_ATTRS = new Set([
	'data-area',
	'data-area-id',
	'data-type',
	'data-required',
	'data-snippet',
	'data-version',
	'data-formatting',
	'data-max-length',
	'data-fields',
	'data-mode',
	'data-min',
	'data-max',
	'data-folder',
	'data-reorder',
	'data-editable'
]);
const OPTION_ATTRS = new Set([
	'data-option',
	'data-option-id',
	'data-snippet',
	'data-version',
	'data-preselected'
]);
const isTranslatableAttr = (name: string, base: 'data-label' | 'data-help') =>
	name === base || /^data-(label|help)-[a-z]{2}(-[a-z]{2})?$/.test(name)
		? name.startsWith(base)
		: false;
const isManagedAreaAttr = (name: string) =>
	AREA_ATTRS.has(name) ||
	isTranslatableAttr(name, 'data-label') ||
	isTranslatableAttr(name, 'data-help');
const isManagedOptionAttr = (name: string) =>
	OPTION_ATTRS.has(name) || isTranslatableAttr(name, 'data-label');

export function newAreaId(): string {
	return `are_${randomHex()}`;
}
export function newOptionId(): string {
	return `opt_${randomHex()}`;
}
const randomHex = () => crypto.randomUUID().replaceAll('-', '').slice(0, 12);

// ------------------------------------------------------------------------- read

const attr = (el: Element, name: string) => el.attrs.find((a) => a.name === name)?.value;
const hasAttr = (el: Element, name: string) => el.attrs.some((a) => a.name === name);
const isElement = (n: Node): n is Element => 'tagName' in n;

function intOrNull(v: string | undefined): number | null {
	if (v === undefined || v.trim() === '') return null;
	const n = Number(v);
	return Number.isInteger(n) ? n : NaN;
}

/** data-label (tenant default language) and data-label-nl etc. as one translatable text. */
function translatable(el: Element, base: 'data-label' | 'data-help', defaultLocale: string) {
	const out: Translatable = {};
	for (const a of el.attrs) {
		if (!a.value.trim()) continue;
		if (a.name === base) out[defaultLocale] = a.value.trim();
		else if (a.name.startsWith(base + '-') && isTranslatableAttr(a.name, base)) {
			const locale = a.name.slice(base.length + 1);
			// data-label-<default> only counts when data-label itself is missing.
			if (locale !== defaultLocale || !out[locale]) out[locale] = a.value.trim();
		}
	}
	if (out[defaultLocale] === undefined) {
		const own = attr(el, `${base}-${defaultLocale}`);
		if (own?.trim()) out[defaultLocale] = own.trim();
	}
	return out;
}

type Located = { el: Element; area: ContentArea };

/** Offsets of {{#each}} blocks, to tell whether an offset is inside one. */
function eachDepthAt(html: string): (offset: number) => number {
	const marks: { at: number; delta: number }[] = [];
	for (const m of html.matchAll(/\{\{~?\s*(#each\b|\/each\s*~?\}\})/g)) {
		marks.push({ at: m.index, delta: m[1].startsWith('#') ? 1 : -1 });
	}
	return (offset) => {
		let depth = 0;
		for (const m of marks) {
			if (m.at >= offset) break;
			depth = Math.max(0, depth + m.delta);
		}
		return depth;
	};
}

function children(el: Element): Node[] {
	// <template> keeps its children in a separate fragment.
	const content = (el as Element & { content?: { childNodes: Node[] } }).content;
	return content ? content.childNodes : el.childNodes;
}

function innerSource(html: string, el: Element): string {
	const loc = el.sourceCodeLocation;
	if (!loc?.startTag || !loc.endTag) return '';
	return html.slice(loc.startTag.endOffset, loc.endTag.startOffset);
}

function readOption(html: string, el: Element, defaultLocale: string): AreaOption {
	return {
		id: attr(el, 'data-option-id') ?? '',
		label: translatable(el, 'data-label', defaultLocale),
		snippetId: attr(el, 'data-snippet')?.trim() || null,
		version: intOrNull(attr(el, 'data-version')),
		preselected: hasAttr(el, 'data-preselected'),
		html: innerSource(html, el).trim()
	};
}

function locate(html: string, defaultLocale: string): Located[] {
	const doc = parse(html, { sourceCodeLocationInfo: true });
	const depthAt = eachDepthAt(html);
	const found: Located[] = [];

	const walk = (nodes: Node[], insideArea: boolean) => {
		for (const node of nodes) {
			if (!isElement(node)) continue;
			const isArea = hasAttr(node, 'data-area') && !!node.sourceCodeLocation?.startTag;
			if (isArea) {
				const el = node;
				const loc = el.sourceCodeLocation!;
				const type = attr(el, 'data-type')?.trim() ?? '';
				const area: ContentArea = {
					id: attr(el, 'data-area-id')?.trim() ?? '',
					key: '',
					name: attr(el, 'data-area')?.trim() ?? '',
					type,
					label: translatable(el, 'data-label', defaultLocale),
					help: translatable(el, 'data-help', defaultLocale),
					required: hasAttr(el, 'data-required'),
					snippetId: attr(el, 'data-snippet')?.trim() || null,
					version: intOrNull(attr(el, 'data-version')),
					formatting: attr(el, 'data-formatting')?.trim() || DEFAULT_FORMATTING,
					maxLength: intOrNull(attr(el, 'data-max-length')),
					fields: attr(el, 'data-fields')?.trim() !== 'off',
					html: type === 'choice' ? '' : innerSource(html, el).trim(),
					mode: attr(el, 'data-mode')?.trim() || 'single',
					min: intOrNull(attr(el, 'data-min')),
					max: intOrNull(attr(el, 'data-max')),
					folderId: attr(el, 'data-folder')?.trim() || null,
					reorder: hasAttr(el, 'data-reorder'),
					editable: hasAttr(el, 'data-editable'),
					options:
						type === 'choice'
							? children(el)
									.filter(isElement)
									.filter((c) => hasAttr(c, 'data-option'))
									.map((c) => readOption(html, c, defaultLocale))
							: [],
					tagName: el.tagName,
					insideEach: depthAt(loc.startOffset) > 0,
					nested: insideArea,
					hasEndTag: !!loc.endTag
				};
				found.push({ el, area });
				walk(children(el), true);
			} else {
				walk(children(node), insideArea);
			}
		}
	};
	walk(doc.childNodes, false);

	found.forEach(({ area }, i) => (area.key = area.id || `#${i}`));
	// A copied area has the same id twice: only the first keeps it as its key.
	const seen = new Set<string>();
	found.forEach(({ area }, i) => {
		if (seen.has(area.key)) area.key = `#${i}`;
		seen.add(area.key);
	});
	return found;
}

/** All content areas of a template, in document order. */
export function parseAreas(html: string, defaultLocale: string): ContentArea[] {
	return locate(html, defaultLocale).map((l) => l.area);
}

// ------------------------------------------------------------------------ write

const escapeAttr = (v: string) => v.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

type AttrList = [name: string, value: string | null][];

function translatableAttrs(base: string, text: Translatable, defaultLocale: string): AttrList {
	const out: AttrList = [];
	const main = text[defaultLocale]?.trim();
	if (main) out.push([base, main]);
	for (const [locale, value] of Object.entries(text).sort(([a], [b]) => a.localeCompare(b))) {
		if (locale !== defaultLocale && value.trim()) out.push([`${base}-${locale}`, value.trim()]);
	}
	return out;
}

function areaAttrs(a: ContentArea, defaultLocale: string): AttrList {
	const out: AttrList = [
		['data-area', a.name],
		['data-type', a.type],
		...translatableAttrs('data-label', a.label, defaultLocale),
		...translatableAttrs('data-help', a.help, defaultLocale)
	];
	if (a.required) out.push(['data-required', null]);
	if (a.type === 'editable') {
		if (a.snippetId) out.push(['data-snippet', a.snippetId]);
		if (a.snippetId && a.version !== null) out.push(['data-version', String(a.version)]);
		if (a.formatting !== DEFAULT_FORMATTING) out.push(['data-formatting', a.formatting]);
		if (a.maxLength !== null) out.push(['data-max-length', String(a.maxLength)]);
		if (!a.fields) out.push(['data-fields', 'off']);
	} else if (a.type === 'choice') {
		out.push(['data-mode', a.mode]);
		if (a.mode === 'multiple' && a.min !== null) out.push(['data-min', String(a.min)]);
		if (a.mode === 'multiple' && a.max !== null) out.push(['data-max', String(a.max)]);
		if (a.folderId) out.push(['data-folder', a.folderId]);
		if (a.mode === 'multiple' && a.reorder) out.push(['data-reorder', null]);
		if (a.editable) {
			out.push(['data-editable', null]);
			if (a.formatting !== DEFAULT_FORMATTING) out.push(['data-formatting', a.formatting]);
		}
	}
	out.push(['data-area-id', a.id]);
	return out;
}

function optionAttrs(o: AreaOption, defaultLocale: string): AttrList {
	const out: AttrList = [['data-option', null]];
	if (o.snippetId) out.push(['data-snippet', o.snippetId]);
	if (o.snippetId && o.version !== null) out.push(['data-version', String(o.version)]);
	out.push(...translatableAttrs('data-label', o.label, defaultLocale));
	if (o.preselected) out.push(['data-preselected', null]);
	out.push(['data-option-id', o.id]);
	return out;
}

const formatAttrs = (list: AttrList) =>
	list.map(([n, v]) => (v === null ? ` ${n}` : ` ${n}="${escapeAttr(v)}"`)).join('');

/**
 * The element's start tag with the managed attributes replaced by `managed`. Other attributes
 * keep their original text and order.
 */
function rewriteStartTag(
	html: string,
	el: Element,
	isManaged: (name: string) => boolean,
	managed: AttrList
): string {
	const loc = el.sourceCodeLocation!.startTag!;
	const raw = html.slice(loc.startOffset, loc.endOffset);
	const name = /^<([^\s/>]+)/.exec(raw)?.[1] ?? el.tagName;
	const attrs: [string, Token.Location][] = Object.entries(el.sourceCodeLocation!.attrs ?? {});
	const kept = attrs
		.filter(([n]) => !isManaged(n))
		.sort(([, a], [, b]) => a.startOffset - b.startOffset)
		.map(([, l]) => ' ' + html.slice(l.startOffset, l.endOffset))
		.join('');
	const close = /\/\s*>$/.test(raw) ? ' />' : '>';
	return `<${name}${kept}${formatAttrs(managed)}${close}`;
}

type Edit = { from: number; to: number; text: string };

function applyEdits(html: string, edits: Edit[]): string {
	let out = html;
	for (const e of [...edits].sort((a, b) => b.from - a.from)) {
		out = out.slice(0, e.from) + e.text + out.slice(e.to);
	}
	return out;
}

/** Indentation of the line the offset is on, and the unit for one level deeper. */
function indentAt(html: string, offset: number) {
	const lineStart = html.lastIndexOf('\n', offset - 1) + 1;
	const indent = /^[ \t]*/.exec(html.slice(lineStart, offset))?.[0] ?? '';
	const unit = indent.includes('\t') || (!indent && /\n\t/.test(html)) ? '\t' : '  ';
	return { indent, unit };
}

/** Removes the indentation that all lines have in common. */
function dedent(text: string): string {
	const lines = text.replace(/^\s*\n|\s+$/g, '').split('\n');
	const widths = lines.filter((l) => l.trim()).map((l) => /^[ \t]*/.exec(l)![0].length);
	const common = widths.length ? Math.min(...widths) : 0;
	return lines.map((l) => l.slice(Math.min(common, /^[ \t]*/.exec(l)![0].length))).join('\n');
}

/** Element content on its own lines, one level deeper than the element (`indent`). */
function block(text: string, indent: string, unit: string): string {
	const body = dedent(text);
	if (!body.trim()) return '';
	const lines = body.split('\n').map((l) => (l.trim() ? indent + unit + l : ''));
	return `\n${lines.join('\n')}\n${indent}`;
}

function optionSource(o: AreaOption, defaultLocale: string, indent: string, unit: string) {
	const content = o.snippetId ? '' : block(o.html, indent, unit);
	return `<div${formatAttrs(optionAttrs(o, defaultLocale))}>${content}</div>`;
}

/** Choice options, one per line, one level deeper than the area (`indent`). */
function optionList(parts: string[], indent: string, unit: string): string {
	return parts.length ? `\n${parts.map((p) => indent + unit + p).join('\n')}\n${indent}` : '';
}

/** A new area element, as `applyArea` inserts it. */
function newAreaSource(a: ContentArea, defaultLocale: string, indent: string, unit: string) {
	let content = '';
	if (a.type === 'choice') {
		const parts = a.options.map((o) => optionSource(o, defaultLocale, indent + unit, unit));
		content = optionList(parts, indent, unit);
	} else if (!a.snippetId) {
		content = block(a.html, indent, unit);
	}
	return `<div${formatAttrs(areaAttrs(a, defaultLocale))}>${content}</div>`;
}

/** Gives the area and its options ids where they have none. */
export function withIds(a: ContentArea): ContentArea {
	return {
		...a,
		id: a.id || newAreaId(),
		options: a.options.map((o) => (o.id ? o : { ...o, id: newOptionId() }))
	};
}

/**
 * Writes `area` into the HTML: the area with the same key is rewritten, or, when there is none,
 * the area is added at the end of the body. Ids are assigned where missing.
 */
export function applyArea(html: string, area: ContentArea, defaultLocale: string): string {
	const a = withIds(area);
	const located = locate(html, defaultLocale).find((l) => l.area.key === area.key);

	if (!located) {
		const bodyEnd = /<\/body\s*>/i.exec(html);
		const at = bodyEnd ? bodyEnd.index : html.length;
		const { indent, unit } = indentAt(html, at);
		const elementIndent = bodyEnd ? indent + unit : '';
		const source = newAreaSource(a, defaultLocale, elementIndent, unit);
		const before = html.slice(0, at).replace(/\s*$/, '');
		const lead = before ? '\n\n' : '';
		return `${before}${lead}${elementIndent}${source}\n${bodyEnd ? indent : ''}${html.slice(at)}`;
	}

	const { el, area: old } = located;
	const loc = el.sourceCodeLocation!;
	const edits: Edit[] = [
		{
			from: loc.startTag!.startOffset,
			to: loc.startTag!.endOffset,
			text: rewriteStartTag(html, el, isManagedAreaAttr, areaAttrs(a, defaultLocale))
		}
	];
	if (loc.endTag) {
		const contentFrom = loc.startTag!.endOffset;
		const contentTo = loc.endTag.startOffset;
		const { indent, unit } = indentAt(html, loc.startTag!.startOffset);

		if (a.type === 'editable') {
			// Snippet text replaces the inline text; otherwise the inline text is written when changed.
			const wanted = a.snippetId ? '' : a.html.trim();
			const current = old.type === 'choice' ? null : old.html.trim();
			if (wanted !== current) {
				edits.push({ from: contentFrom, to: contentTo, text: block(wanted, indent, unit) });
			}
		} else if (a.type === 'choice') {
			const optionEls =
				old.type === 'choice'
					? children(el)
							.filter(isElement)
							.filter((c) => hasAttr(c, 'data-option'))
					: [];
			const sameList =
				old.type === 'choice' &&
				optionEls.length === a.options.length &&
				old.options.every((o, i) => o.id && o.id === a.options[i].id);
			if (sameList) {
				// Same options in the same order: rewrite each option's tag and inline text in place.
				optionEls.forEach((oel, i) => {
					const o = a.options[i];
					const ol = oel.sourceCodeLocation!;
					edits.push({
						from: ol.startTag!.startOffset,
						to: ol.startTag!.endOffset,
						text: rewriteStartTag(html, oel, isManagedOptionAttr, optionAttrs(o, defaultLocale))
					});
					const was = old.options[i];
					const wanted = o.snippetId ? '' : o.html.trim();
					if (ol.endTag && wanted !== (was.snippetId ? '' : was.html.trim())) {
						const oi = indentAt(html, ol.startTag!.startOffset);
						edits.push({
							from: ol.startTag!.endOffset,
							to: ol.endTag.startOffset,
							text: block(wanted, oi.indent, oi.unit)
						});
					}
				});
			} else {
				// Options added, removed or moved: rebuild the list, keeping each kept option's own
				// markup (with its tag and text brought up to date).
				const byId = new Map(optionEls.map((oel, i) => [old.options[i].id, oel] as const));
				const parts = a.options.map((o) => {
					const oel = o.id ? byId.get(o.id) : undefined;
					const ol = oel?.sourceCodeLocation;
					if (!oel || !ol?.startTag || !ol.endTag) {
						return optionSource(o, defaultLocale, indent + unit, unit);
					}
					const tag = rewriteStartTag(
						html,
						oel,
						isManagedOptionAttr,
						optionAttrs(o, defaultLocale)
					);
					const content = o.snippetId ? '' : block(o.html, indent + unit, unit);
					return `${tag}${content}${html.slice(ol.endTag.startOffset, ol.endTag.endOffset)}`;
				});
				edits.push({ from: contentFrom, to: contentTo, text: optionList(parts, indent, unit) });
			}
		}
	}
	return applyEdits(html, edits);
}

/** Removes the area element (and its content) from the HTML. */
export function removeArea(html: string, key: string, defaultLocale: string): string {
	const located = locate(html, defaultLocale).find((l) => l.area.key === key);
	const loc = located?.el.sourceCodeLocation;
	if (!loc) return html;
	// Take the whole line when the element is the only thing on it.
	const lineStart = html.lastIndexOf('\n', loc.startOffset - 1) + 1;
	const lineEnd = html.indexOf('\n', loc.endOffset);
	const ownLine =
		!html.slice(lineStart, loc.startOffset).trim() &&
		!html.slice(loc.endOffset, lineEnd < 0 ? html.length : lineEnd).trim();
	if (ownLine) {
		return html.slice(0, lineStart) + html.slice(lineEnd < 0 ? html.length : lineEnd + 1);
	}
	return html.slice(0, loc.startOffset) + html.slice(loc.endOffset);
}

/**
 * Gives every area and option an id where it has none, and a new id to copies (the same id twice).
 * Run when a template is saved, so values stored with communications keep their key.
 */
export function ensureAreaIds(html: string, defaultLocale: string): string {
	const located = locate(html, defaultLocale);
	const areaIds = new Set<string>();
	const optionIds = new Set<string>();
	const edits: Edit[] = [];
	for (const { el, area } of located) {
		if (!area.id || areaIds.has(area.id)) {
			edits.push(idEdit(html, el, 'data-area-id', newAreaId()));
		} else areaIds.add(area.id);
		if (area.type !== 'choice') continue;
		for (const oel of children(el)
			.filter(isElement)
			.filter((c) => hasAttr(c, 'data-option'))) {
			const id = attr(oel, 'data-option-id')?.trim() ?? '';
			if (!id || optionIds.has(id)) edits.push(idEdit(html, oel, 'data-option-id', newOptionId()));
			else optionIds.add(id);
		}
	}
	return edits.length ? applyEdits(html, edits) : html;
}

/** Sets one attribute on an element, leaving the rest of the start tag as it is. */
function idEdit(html: string, el: Element, name: string, value: string): Edit {
	const loc = el.sourceCodeLocation!.startTag!;
	const existing = el.sourceCodeLocation!.attrs?.[name];
	if (existing)
		return { from: existing.startOffset, to: existing.endOffset, text: `${name}="${value}"` };
	const raw = html.slice(loc.startOffset, loc.endOffset);
	const closeLength = /\/\s*>$/.exec(raw)?.[0].length ?? 1;
	const at = loc.endOffset - closeLength;
	return { from: at, to: at, text: ` ${name}="${value}"` };
}

// ------------------------------------------------------------------------ check

export type AreaIssue = {
	/** The area's key (see ContentArea.key). */
	key: string;
	code:
		| 'name_missing'
		| 'name_invalid'
		| 'name_duplicate'
		| 'name_is_field'
		| 'type_unknown'
		| 'mode_unknown'
		| 'formatting_unknown'
		| 'number_invalid'
		| 'min_max'
		| 'snippet_missing'
		| 'version_missing'
		| 'folder_missing'
		| 'no_options'
		| 'option_empty'
		| 'option_label_missing'
		| 'inside_each'
		| 'nested'
		| 'no_end_tag';
	/** Option number (1-based) for option issues. */
	option?: number;
};

export type AreaCheckContext = {
	/** Field names of the template's data model; null when there is none. */
	fieldNames: string[] | null;
	/** Snippets by id, with their latest version number; null skips the reference checks. */
	snippets: Map<string, { versionNo: number }> | null;
	/** Snippet folder ids; null skips the folder check. */
	folderIds: Set<string> | null;
};

/** Problems that block saving the template. */
export function checkAreas(areas: ContentArea[], ctx: AreaCheckContext): AreaIssue[] {
	const issues: AreaIssue[] = [];
	const names = new Map<string, number>();
	for (const a of areas) {
		if (a.name) names.set(a.name.toLowerCase(), (names.get(a.name.toLowerCase()) ?? 0) + 1);
	}
	const fieldNames = new Set((ctx.fieldNames ?? []).map((n) => n.toLowerCase()));
	const badNumber = (n: number | null) => n !== null && (!Number.isInteger(n) || n < 0);
	const checkSnippet = (key: string, id: string, version: number | null, option?: number) => {
		if (!ctx.snippets) return;
		const snippet = ctx.snippets.get(id);
		if (!snippet) issues.push({ key, code: 'snippet_missing', option });
		else if (version !== null && (version < 1 || version > snippet.versionNo)) {
			issues.push({ key, code: 'version_missing', option });
		}
	};

	for (const a of areas) {
		const add = (code: AreaIssue['code'], option?: number) =>
			issues.push({ key: a.key, code, option });
		if (!a.name) add('name_missing');
		else if (!AREA_NAME_PATTERN.test(a.name) || a.name.length > MAX_AREA_NAME) add('name_invalid');
		else if ((names.get(a.name.toLowerCase()) ?? 0) > 1) add('name_duplicate');
		else if (fieldNames.has(a.name.toLowerCase())) add('name_is_field');
		if (a.nested) add('nested');
		if (a.insideEach) add('inside_each');
		if (!a.hasEndTag) add('no_end_tag');
		if (!(AREA_TYPES as readonly string[]).includes(a.type)) {
			add('type_unknown');
			continue;
		}
		const usesFormatting = a.type === 'editable' || a.editable;
		if (usesFormatting && !(FORMATTING_LEVELS as readonly string[]).includes(a.formatting)) {
			add('formatting_unknown');
		}
		if (a.type === 'editable') {
			if (badNumber(a.maxLength) || a.maxLength === 0) add('number_invalid');
			if (a.snippetId !== null) checkSnippet(a.key, a.snippetId, a.version);
			else if (badNumber(a.version)) add('number_invalid');
			continue;
		}
		if (!(CHOICE_MODES as readonly string[]).includes(a.mode)) add('mode_unknown');
		if (a.mode === 'multiple') {
			if (badNumber(a.min) || badNumber(a.max) || a.max === 0) add('number_invalid');
			else if (a.min !== null && a.max !== null && a.min > a.max) add('min_max');
		}
		if (a.folderId && ctx.folderIds && !ctx.folderIds.has(a.folderId)) add('folder_missing');
		if (!a.folderId && a.options.length === 0) add('no_options');
		a.options.forEach((o, i) => {
			if (o.snippetId !== null) checkSnippet(a.key, o.snippetId, o.version, i + 1);
			else {
				if (!o.html.trim()) add('option_empty', i + 1);
				if (!Object.values(o.label).some((l) => l.trim())) add('option_label_missing', i + 1);
			}
		});
	}
	return issues;
}

// ----------------------------------------------------------------------- render

/** Snippet text for rendering: the given version, or the latest when `version` is null. */
export type SnippetResolver = {
	body: (id: string, version: number | null) => string | null;
	/** Snippets in a folder, in display order, for choice areas with data-folder. */
	inFolder: (folderId: string) => { id: string; name?: string }[];
	/** A snippet's name, the label of an option that has none of its own. */
	name?: (id: string) => string | null;
};

/** An option the user can choose in a choice area: its own options, then the folder's snippets. */
export type OfferedOption = {
	/** Identifies the option in the user's selection: `optionId`, or the snippet for folder ones. */
	key: string;
	optionId: string | null;
	itemId: string | null;
	label: Translatable;
	/** Snippet name, when the option has no label of its own. */
	name: string;
	html: string;
	preselected: boolean;
	/** Index into area.options; null for folder snippets. */
	index: number | null;
};

export const selectionKey = (sel: { optionId?: string; itemId?: string }) =>
	sel.optionId ? sel.optionId : sel.itemId ? `item:${sel.itemId}` : '';

export function offeredOptions(area: ContentArea, snippets: SnippetResolver): OfferedOption[] {
	const offered: OfferedOption[] = area.options.map((o, i) => ({
		key: o.id || `#${i}`,
		optionId: o.id || null,
		itemId: o.snippetId,
		label: o.label,
		name: o.snippetId ? (snippets.name?.(o.snippetId) ?? '') : '',
		html: o.snippetId ? (snippets.body(o.snippetId, o.version) ?? '') : o.html,
		preselected: o.preselected,
		index: i
	}));
	if (area.folderId) {
		for (const s of snippets.inFolder(area.folderId)) {
			if (offered.some((o) => o.itemId === s.id)) continue;
			offered.push({
				key: `item:${s.id}`,
				optionId: null,
				itemId: s.id,
				label: {},
				name: s.name ?? snippets.name?.(s.id) ?? '',
				html: snippets.body(s.id, null) ?? '',
				preselected: false,
				index: null
			});
		}
	}
	return offered;
}

/** The options chosen when the user has not changed the area: the preselected ones. */
export function defaultSelection(area: ContentArea, offered: OfferedOption[]): OfferedOption[] {
	const pre = offered.filter((o) => o.preselected);
	return area.mode === 'multiple' ? pre : pre.slice(0, 1);
}

/** Content the user chose or edited, keyed by area id (communications.content_values). */
export type AreaValues = Record<
	string,
	| { state: 'standard' | 'edited'; html?: string }
	| { selected: { optionId?: string; itemId?: string; html?: string }[] }
>;

export type ExpandOptions = {
	/**
	 * Preview: keeps data-area-id (and adds data-area-label, data-area-type) on the area element,
	 * so the preview can outline and link areas. Output removes all area attributes.
	 */
	preview?: boolean;
	values?: AreaValues;
};

/** One filled-in area: the element with its content, ready to replace the area in the source. */
type Filled = { from: number; to: number; html: string };

function fillAreas(
	html: string,
	defaultLocale: string,
	snippets: SnippetResolver,
	options: ExpandOptions
): Filled[] {
	const filled: Filled[] = [];
	for (const { el, area } of locate(html, defaultLocale)) {
		if (area.nested) continue; // Replaced along with its parent.
		const loc = el.sourceCodeLocation!;
		const value = area.id ? options.values?.[area.id] : undefined;
		let content: string;
		if (area.type === 'choice') {
			const optionEls = children(el)
				.filter(isElement)
				.filter((c) => hasAttr(c, 'data-option'));
			const offered = offeredOptions(area, snippets);
			const tagOf = (o: OfferedOption) =>
				o.index === null
					? '<div>'
					: rewriteStartTag(html, optionEls[o.index], isManagedOptionAttr, []);
			let chosen: { tag: string; html: string }[];
			if (value && 'selected' in value) {
				chosen = value.selected.flatMap((sel) => {
					const o = offered.find((x) => x.key === selectionKey(sel));
					return o ? [{ tag: tagOf(o), html: area.editable && sel.html ? sel.html : o.html }] : [];
				});
			} else {
				chosen = defaultSelection(area, offered).map((o) => ({ tag: tagOf(o), html: o.html }));
			}
			content = chosen.map((c) => `${c.tag}${c.html}</div>`).join('\n');
		} else {
			const standard = area.snippetId
				? (snippets.body(area.snippetId, area.version) ?? '')
				: area.html;
			content =
				value && 'state' in value && value.state === 'edited' ? (value.html ?? '') : standard;
		}
		const managed: AttrList = options.preview
			? [
					['data-area-id', area.id || area.key],
					['data-area-type', area.type === 'choice' ? `choice-${area.mode}` : area.type],
					['data-area-label', area.label[defaultLocale] || area.name]
				]
			: [];
		const tag = rewriteStartTag(html, el, isManagedAreaAttr, managed);
		const end = loc.endTag ? html.slice(loc.endTag.startOffset, loc.endTag.endOffset) : '';
		filled.push({ from: loc.startOffset, to: loc.endOffset, html: `${tag}${content}${end}` });
	}
	return filled;
}

/**
 * The template HTML with every area filled in: the standard text or the user's edit, the chosen
 * options in order. Handlebars expressions stay as typed (used by the Design preview).
 */
export function expandAreas(
	html: string,
	defaultLocale: string,
	snippets: SnippetResolver,
	options: ExpandOptions = {}
): string {
	return applyEdits(
		html,
		fillAreas(html, defaultLocale, snippets, options).map((f) => ({ ...f, text: f.html }))
	);
}

/**
 * For rendering with Handlebars: the template with each area replaced by a marker comment, and
 * the filled-in areas. The caller compiles the template and each area separately, so text inside
 * an area (and the recipient's values in it) is never compiled twice.
 */
export function splitAreas(
	html: string,
	defaultLocale: string,
	snippets: SnippetResolver,
	options: ExpandOptions = {}
): { source: string; marker: (i: number) => string; areas: string[] } {
	const nonce = randomHex();
	const marker = (i: number) => `<!--telstar-area-${nonce}-${i}-->`;
	const filled = fillAreas(html, defaultLocale, snippets, options);
	const source = applyEdits(
		html,
		filled.map((f, i) => ({ from: f.from, to: f.to, text: marker(i) }))
	);
	return { source, marker, areas: filled.map((f) => f.html) };
}

/**
 * Outlines content areas in the template editor's Design preview (expandAreas with preview: true):
 * a dashed blue outline and the area's label in a blue badge on the upper right corner.
 */
export const PREVIEW_AREA_CSS = `
[data-area-id] { outline: 1.5px dashed #2563eb; outline-offset: 4px; position: relative; }
[data-area-id]::after { content: attr(data-area-label); position: absolute; top: -13px; right: -10px;
	padding: 1px 8px; border-radius: 999px; background: #2563eb; color: #fff;
	font: 600 10px/1.5 system-ui, sans-serif; white-space: nowrap; pointer-events: none; }
[data-area-id]:empty { min-height: 1.5em; }
[data-area-id] [data-area-id] { outline-color: #dc2626; }
`;

/** An empty resolver, for when no snippets are available. */
export const noSnippets: SnippetResolver = { body: () => null, inFolder: () => [] };
