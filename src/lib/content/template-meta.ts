import { parseSampleData, type SampleData } from './sample-data.js';

/**
 * Template properties, stored per version in content_versions.meta. A template links to one
 * stylesheet and one data model; for now it always uses their latest version (floating).
 * Sample data for previews and test output is stored here too (see sample-data.ts).
 */

export const pageSizes = {
	A4: { width: 210, height: 297 },
	Letter: { width: 215.9, height: 279.4 },
	Legal: { width: 215.9, height: 355.6 }
} as const;

export type PageSize = keyof typeof pageSizes;
export const pageSizeList = Object.keys(pageSizes) as PageSize[];

/** Margins in millimetres. */
export type Margins = { top: number; right: number; bottom: number; left: number };
export const marginSides = ['top', 'right', 'bottom', 'left'] as const;

export type TemplateMeta = {
	styleId: string | null;
	dataModelId: string | null;
	page: { size: PageSize; margins: Margins };
	sampleData: SampleData | null;
};

export const MAX_MARGIN = 100;

export function defaultTemplateMeta(): TemplateMeta {
	return {
		styleId: null,
		dataModelId: null,
		page: { size: 'A4', margins: { top: 20, right: 20, bottom: 20, left: 20 } },
		sampleData: null
	};
}

const isId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);

function margin(v: unknown, fallback: number): number {
	const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
	return Number.isFinite(n) ? Math.min(MAX_MARGIN, Math.max(0, Math.round(n * 10) / 10)) : fallback;
}

/** Reads stored or submitted meta; anything missing or invalid falls back to the default. */
export function parseTemplateMeta(raw: unknown): TemplateMeta {
	const d = defaultTemplateMeta();
	if (!raw || typeof raw !== 'object') return d;
	const r = raw as Record<string, unknown>;
	const page = (r.page && typeof r.page === 'object' ? r.page : {}) as Record<string, unknown>;
	const m = (page.margins && typeof page.margins === 'object' ? page.margins : {}) as Record<
		string,
		unknown
	>;
	return {
		styleId: isId(r.styleId) ? r.styleId : null,
		dataModelId: isId(r.dataModelId) ? r.dataModelId : null,
		page: {
			size: pageSizeList.includes(page.size as PageSize) ? (page.size as PageSize) : d.page.size,
			margins: {
				top: margin(m.top, d.page.margins.top),
				right: margin(m.right, d.page.margins.right),
				bottom: margin(m.bottom, d.page.margins.bottom),
				left: margin(m.left, d.page.margins.left)
			}
		},
		sampleData: parseSampleData(r.sampleData)
	};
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

/** Page size and margins for print (Chromium, and so Gotenberg, honours @page). */
const pageRule = (meta: TemplateMeta) => {
	const { top, right, bottom, left } = meta.page.margins;
	return `@page { size: ${meta.page.size}; margin: ${top}mm ${right}mm ${bottom}mm ${left}mm; }`;
};

/**
 * The document shown in the Design preview: the template's HTML with the stylesheet's CSS, laid
 * out as a page of the chosen size with the margins as padding. Handlebars fields stay as typed.
 */
export function previewDocument(html: string, css: string, meta: TemplateMeta): string {
	const { width, height } = pageSizes[meta.page.size];
	const { top, right, bottom, left } = meta.page.margins;
	const page = `${pageRule(meta)}
@media screen {
	html { background: #e5e5e5; }
	body { box-sizing: border-box; width: ${width}mm; min-height: ${height}mm; margin: 24px auto;
		padding: ${top}mm ${right}mm ${bottom}mm ${left}mm; background: #fff;
		box-shadow: 0 1px 4px rgb(0 0 0 / 0.2); }
}`;
	// Page layout first, so the stylesheet can still style the body.
	return withHead(html, `${styleTag(page)}\n${styleTag(css)}`);
}

/**
 * A standalone document for output: personalized HTML with the stylesheet inlined and the page
 * size and margins as an @page rule, ready to be printed to PDF (e.g. by Gotenberg).
 */
export function outputDocument(html: string, css: string, meta: TemplateMeta): string {
	return withHead(html, `${styleTag(pageRule(meta))}\n${styleTag(css)}`);
}

/** Field names a template uses, e.g. {{firstName}} or {{#if subject}}. */
export function templateFieldNames(html: string): string[] {
	const names = new Set<string>();
	for (const match of html.matchAll(/\{\{\{?\s*(?:[#/^]\w+\s+)?([A-Za-z][A-Za-z0-9]*)/g)) {
		if (match[1] !== 'else' && match[1] !== 'this') names.add(match[1]);
	}
	return [...names];
}
