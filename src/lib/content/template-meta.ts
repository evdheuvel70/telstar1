import { parseSampleData, type SampleData } from './sample-data.js';

/**
 * Template properties, stored per version in content_versions.meta. A template has its own CSS
 * (template styles) and can link to one stylesheet and one data model; for now links always use
 * the latest version (floating). Page size and margins come from CSS (@page). Sample data for
 * previews and test output is stored here too (see sample-data.ts).
 */
export type TemplateMeta = {
	styleId: string | null;
	dataModelId: string | null;
	/** Template-specific CSS, combined with the linked stylesheet (see combineCss). */
	css: string;
	sampleData: SampleData | null;
};

export const MAX_TEMPLATE_CSS_BYTES = 200_000;

/** Template styles of a new template: a page to start from. */
export const DEFAULT_TEMPLATE_CSS = '@page {\n\tsize: A4;\n\tmargin: 20mm;\n}\n';

export function defaultTemplateMeta(): TemplateMeta {
	return { styleId: null, dataModelId: null, css: DEFAULT_TEMPLATE_CSS, sampleData: null };
}

const isId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);

/**
 * Versions saved before template styles existed have `page: { size, margins }` (mm). They are
 * read as template styles holding the same @page rule, so nothing in the database changes.
 * Versions with neither (a new template's first version) get the default template styles.
 */
function legacyPageCss(page: unknown): string | null {
	if (!page || typeof page !== 'object') return null;
	const p = page as Record<string, unknown>;
	const size = ['A4', 'Letter', 'Legal'].includes(p.size as string) ? (p.size as string) : 'A4';
	const m = (p.margins && typeof p.margins === 'object' ? p.margins : {}) as Record<
		string,
		unknown
	>;
	const mm = (v: unknown) => {
		const n = Number(v);
		return Number.isFinite(n) ? `${Math.max(0, Math.round(n * 10) / 10)}mm` : '20mm';
	};
	const sides = [mm(m.top), mm(m.right), mm(m.bottom), mm(m.left)];
	const margin = sides.every((v) => v === sides[0]) ? sides[0] : sides.join(' ');
	return `@page {\n\tsize: ${size};\n\tmargin: ${margin};\n}\n`;
}

/** Reads stored or submitted meta; anything missing or invalid falls back to the default. */
export function parseTemplateMeta(raw: unknown): TemplateMeta {
	const d = defaultTemplateMeta();
	if (!raw || typeof raw !== 'object') return d;
	const r = raw as Record<string, unknown>;
	return {
		styleId: isId(r.styleId) ? r.styleId : null,
		dataModelId: isId(r.dataModelId) ? r.dataModelId : null,
		css: typeof r.css === 'string' ? r.css : (legacyPageCss(r.page) ?? d.css),
		sampleData: parseSampleData(r.sampleData)
	};
}

/**
 * The order in which CSS is applied: the linked stylesheet first, then the template styles, so
 * rules in the template override the shared ones. Change the order here and only here.
 */
export const CSS_ORDER = ['linked', 'template'] as const;

export function combineCss(css: { linked: string; template: string }): string {
	return CSS_ORDER.map((source) => css[source])
		.filter((part) => part.trim())
		.join('\n\n');
}

/** Puts `head` (style elements) into the document's head, adding html/head/body as needed. */
function withHead(html: string, head: string): string {
	if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (h) => `${h}\n${head}`);
	if (/<html[^>]*>/i.test(html)) {
		return html.replace(/<html[^>]*>/i, (h) => `${h}\n<head>${head}</head>`);
	}
	return `<!doctype html>\n<html><head><meta charset="utf-8">${head}</head><body>${html}</body></html>`;
}

const styleTag = (css: string) => `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`;

/**
 * The document shown in the Design preview: the template's HTML with its CSS (see combineCss),
 * shown on screen as a sheet of the size and with the margins of the CSS @page rule (browsers
 * ignore @page on screen). Handlebars fields stay as typed.
 */
export function previewDocument(html: string, css: string): string {
	const { width, height, margins } = pageFromCss(css);
	const sheet = `@media screen {
	html { background: #e5e5e5; }
	body { box-sizing: border-box; width: ${width}mm; min-height: ${height}mm; margin: 24px auto;
		padding: ${margins.join('mm ')}mm; background: #fff;
		box-shadow: 0 1px 4px rgb(0 0 0 / 0.2); }
}`;
	// The sheet first, so the template's own CSS can still style the body.
	return withHead(html, `${styleTag(sheet)}\n${styleTag(css)}`);
}

/**
 * A standalone document for output: personalized HTML with its CSS inlined, ready to be printed
 * to PDF (e.g. by Gotenberg); page size and margins come from the CSS @page rule.
 */
export function outputDocument(html: string, css: string): string {
	return withHead(html, styleTag(css));
}

// ------------------------------------------------------------ @page, for the preview

const namedSizes: Record<string, [number, number]> = {
	a3: [297, 420],
	a4: [210, 297],
	a5: [148, 210],
	b4: [250, 353],
	b5: [176, 250],
	letter: [215.9, 279.4],
	legal: [215.9, 355.6],
	ledger: [279.4, 431.8]
};
const toMm: Record<string, number> = {
	mm: 1,
	cm: 10,
	q: 0.25,
	in: 25.4,
	pt: 25.4 / 72,
	pc: 25.4 / 6,
	px: 25.4 / 96
};

/** A CSS length in mm, or null for anything else (auto, percentages, var(), ...). */
function lengthMm(value: string): number | null {
	if (value === '0') return 0;
	const match = /^(-?\d*\.?\d+)(mm|cm|q|in|pt|pc|px)$/i.exec(value);
	return match ? Number(match[1]) * toMm[match[2].toLowerCase()] : null;
}

/**
 * Page size and margins (mm) from the last plain @page rules in the CSS, the way Chromium prints
 * them; only used to lay out the preview. Defaults: A4, no margins.
 */
export function pageFromCss(css: string): {
	width: number;
	height: number;
	margins: [number, number, number, number];
} {
	let [width, height] = namedSizes.a4;
	const margins: [number, number, number, number] = [0, 0, 0, 0];
	const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
	for (const rule of plain.matchAll(/@page\s*\{([^}]*)\}/gi)) {
		for (const decl of rule[1].split(';')) {
			const colon = decl.indexOf(':');
			if (colon < 0) continue;
			const prop = decl.slice(0, colon).trim().toLowerCase();
			const parts = decl
				.slice(colon + 1)
				.replace(/!important/i, '')
				.trim()
				.toLowerCase()
				.split(/\s+/)
				.filter(Boolean);
			if (prop === 'size') {
				const named = parts.find((p) => p in namedSizes);
				const lengths = parts.map(lengthMm).filter((n): n is number => n !== null);
				// A size keyword or lengths, then an optional orientation (e.g. "A4 landscape").
				let size: [number, number] = named
					? [...namedSizes[named]]
					: lengths.length
						? [lengths[0], lengths[1] ?? lengths[0]]
						: [width, height];
				if (parts.includes('landscape')) size = [Math.max(...size), Math.min(...size)];
				else if (parts.includes('portrait')) size = [Math.min(...size), Math.max(...size)];
				if (named || lengths.length || parts.some((p) => p === 'landscape' || p === 'portrait')) {
					[width, height] = size;
				}
			} else if (prop === 'margin') {
				const v = parts.map(lengthMm);
				if (v.length >= 1 && v.length <= 4 && v.every((n) => n !== null)) {
					const [t, r = t, b = t, l = r] = v;
					margins.splice(0, 4, t, r, b, l);
				}
			} else {
				const side = ['margin-top', 'margin-right', 'margin-bottom', 'margin-left'].indexOf(prop);
				const n = parts.length === 1 ? lengthMm(parts[0]) : null;
				if (side >= 0 && n !== null) margins[side] = n;
			}
		}
	}
	return { width, height, margins };
}

/** Field names a template uses, e.g. {{firstName}} or {{#if subject}}. */
export function templateFieldNames(html: string): string[] {
	const names = new Set<string>();
	for (const match of html.matchAll(/\{\{\{?\s*(?:[#/^]\w+\s+)?([A-Za-z][A-Za-z0-9]*)/g)) {
		if (match[1] !== 'else' && match[1] !== 'this') names.add(match[1]);
	}
	return [...names];
}
