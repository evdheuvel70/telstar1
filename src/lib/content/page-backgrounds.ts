/**
 * Page backgrounds (virtual stationery) for PDF output, set in a template's CSS:
 *
 *     @page        { --page-background: media("Acme continuation paper"); }
 *     @page :first { --page-background: media("Acme letterhead"); }
 *     @page :left  { --page-background: media("Acme stationery", 2); }
 *     @page :right { --page-background: none; }
 *
 * The name is a PDF in the media library (names are unique per tenant); the optional number is
 * the page of that PDF to use (default 1). Chromium can't paint a PDF as a CSS background, so
 * the renderer reads these rules itself and has Gotenberg lay the PDF pages behind the printed
 * pages (see docs/page-backgrounds.md). Chromium ignores the custom properties.
 *
 * Designer PDFs (InDesign, Illustrator) often have bleed and crop marks around the finished
 * page. The background is cut to the PDF's trim box when it has one, and placed at actual size.
 * Two more properties adjust that:
 *
 *     --page-background-trim: 3mm;    cut this off each side instead (1 to 4 values, like margin)
 *     --page-background-size: fit;    scale to fit the page (default auto: actual size)
 *     --page-background-position: top left;   where a background that doesn't fill the page
 *                                             goes (default center)
 *
 * Like CSS, the most specific rule wins (:first over :left / :right over plain @page), per
 * property, and among equal rules the last one. Page 1 is a right page. Named pages
 * (`@page cover`) and :blank are not supported and are ignored.
 */

export const PAGE_BACKGROUND_PROPERTY = '--page-background';
export const PAGE_BACKGROUND_TRIM_PROPERTY = '--page-background-trim';
export const PAGE_BACKGROUND_SIZE_PROPERTY = '--page-background-size';
export const PAGE_BACKGROUND_POSITION_PROPERTY = '--page-background-position';

/** One background: a page of a media library PDF. */
export type BackgroundRef = { name: string; page: number };
/** What a rule sets: a background, or `none` for no background. */
export type BackgroundValue = BackgroundRef | 'none';

export type PageSelector = 'all' | 'first' | 'left' | 'right';

/** Millimetres to cut off each side: top, right, bottom, left. */
export type BackgroundTrim = [number, number, number, number];
/** auto: actual size, centred; fit: scaled to fit the page (keeping proportions), centred. */
export type BackgroundSize = 'auto' | 'fit';

/**
 * Where the background goes on the page, in pdfcpu's anchors (top left, top centre, ..., bottom
 * right); only matters when it doesn't fill the page.
 */
export type BackgroundPosition = 'tl' | 'tc' | 'tr' | 'l' | 'c' | 'r' | 'bl' | 'bc' | 'br';

/** What one @page rule sets; a property it doesn't set is left out. */
export type BackgroundRule = {
	background?: BackgroundValue;
	position?: BackgroundPosition;
	/** null: `auto`, use the PDF's trim box (the default). */
	trim?: BackgroundTrim | null;
	size?: BackgroundSize;
};

export type BackgroundRules = Partial<Record<PageSelector, BackgroundRule>>;

/** A value that could not be read, for warnings in the editor. */
export type BackgroundIssue = { selector: PageSelector; property: string; value: string };

/** Strips comments, keeping string contents intact enough for our purposes. */
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** The index just past the block that opens at `open` (a "{"), skipping strings. */
function blockEnd(css: string, open: number): number {
	let depth = 0;
	for (let i = open; i < css.length; i++) {
		const c = css[i];
		if (c === '"' || c === "'") {
			const close = css.indexOf(c, i + 1);
			if (close < 0) return css.length;
			i = close;
		} else if (c === '{') depth++;
		else if (c === '}' && --depth === 0) return i + 1;
	}
	return css.length;
}

/** The body of each @page rule with its selector; nested margin boxes are left out. */
function pageRules(css: string): { selector: string; body: string }[] {
	const plain = stripComments(css);
	const rules: { selector: string; body: string }[] = [];
	const re = /@page\b([^{;]*)\{/gi;
	let match: RegExpExecArray | null;
	while ((match = re.exec(plain))) {
		const open = match.index + match[0].length - 1;
		const end = blockEnd(plain, open);
		let body = plain.slice(open + 1, end - 1);
		// Margin boxes such as @top-center { ... } are not page properties.
		let nested: number;
		while ((nested = body.search(/@[\w-]+[^{]*\{/)) >= 0) {
			const brace = body.indexOf('{', nested);
			body = body.slice(0, nested) + body.slice(blockEnd(body, brace));
		}
		rules.push({ selector: match[1].trim().toLowerCase(), body });
		re.lastIndex = end;
	}
	return rules;
}

const SELECTORS: Record<string, PageSelector> = {
	'': 'all',
	':first': 'first',
	':left': 'left',
	':right': 'right'
};

/** Reads `none`, `media("Name")` or `media("Name", 2)`; null when it's neither. */
export function parseBackgroundValue(raw: string): BackgroundValue | null {
	const value = raw.replace(/!important\s*$/i, '').trim();
	if (/^none$/i.test(value)) return 'none';
	const match = /^media\(\s*(["'])((?:(?!\1).)+)\1\s*(?:,\s*(\d+)\s*)?\)$/i.exec(value);
	if (!match) return null;
	const name = match[2].trim();
	const page = match[3] ? Number(match[3]) : 1;
	return name && page >= 1 ? { name, page } : null;
}

const toMm: Record<string, number> = { mm: 1, cm: 10, q: 0.25, in: 25.4, pt: 25.4 / 72 };

/** `auto`, or 1 to 4 lengths (mm, cm, in, pt) like margin; null when it's neither. */
export function parseTrimValue(raw: string): BackgroundTrim | 'auto' | null {
	const value = raw
		.replace(/!important\s*$/i, '')
		.trim()
		.toLowerCase();
	if (value === 'auto') return 'auto';
	const parts = value.split(/\s+/).map((v) => {
		if (v === '0') return 0;
		const match = /^(\d*\.?\d+)(mm|cm|q|in|pt)$/.exec(v);
		return match ? Number(match[1]) * toMm[match[2]] : null;
	});
	if (parts.length < 1 || parts.length > 4 || parts.some((n) => n === null)) return null;
	const [t, r = t, b = t, l = r] = parts as number[];
	return [t, r, b, l];
}

/** `auto` or `fit`; null for anything else. */
export function parseSizeValue(raw: string): BackgroundSize | null {
	const value = raw
		.replace(/!important\s*$/i, '')
		.trim()
		.toLowerCase();
	return value === 'auto' || value === 'fit' ? value : null;
}

/**
 * One or two of top, bottom, left, right and center, in any order, like background-position;
 * null for anything else.
 */
export function parsePositionValue(raw: string): BackgroundPosition | null {
	const words = raw
		.replace(/!important\s*$/i, '')
		.trim()
		.toLowerCase()
		.split(/\s+/);
	if (words.length < 1 || words.length > 2) return null;
	let v: 't' | 'b' | '' | null = null;
	let h: 'l' | 'r' | '' | null = null;
	for (const w of words) {
		if ((w === 'top' || w === 'bottom') && v === null) v = w === 'top' ? 't' : 'b';
		else if ((w === 'left' || w === 'right') && h === null) h = w === 'left' ? 'l' : 'r';
		else if (w !== 'center') return null;
	}
	// "center" fills whichever axis is still open.
	const pos = `${v ?? ''}${h ?? ''}`;
	if (!pos) return 'c';
	if (pos.length === 2) return pos as BackgroundPosition;
	return v ? `${v}c` : h;
}

/** The page background properties in the CSS, per page selector, and values that can't be read. */
export function pageBackgroundsFromCss(css: string): {
	rules: BackgroundRules;
	issues: BackgroundIssue[];
} {
	const rules: BackgroundRules = {};
	const issues: BackgroundIssue[] = [];
	for (const rule of pageRules(css)) {
		const selector = SELECTORS[rule.selector];
		if (!selector) continue; // Named pages, :blank, combinations.
		for (const decl of rule.body.split(';')) {
			const colon = decl.indexOf(':');
			if (colon < 0) continue;
			const property = decl.slice(0, colon).trim();
			const raw = decl.slice(colon + 1).trim();
			const set = (rules[selector] ??= {});
			if (property === PAGE_BACKGROUND_PROPERTY) {
				const value = parseBackgroundValue(raw);
				if (value) set.background = value;
				else issues.push({ selector, property, value: raw });
			} else if (property === PAGE_BACKGROUND_TRIM_PROPERTY) {
				const value = parseTrimValue(raw);
				if (value) set.trim = value === 'auto' ? null : value;
				else issues.push({ selector, property, value: raw });
			} else if (property === PAGE_BACKGROUND_POSITION_PROPERTY) {
				const value = parsePositionValue(raw);
				if (value) set.position = value;
				else issues.push({ selector, property, value: raw });
			} else if (property === PAGE_BACKGROUND_SIZE_PROPERTY) {
				const value = parseSizeValue(raw);
				if (value) set.size = value;
				else issues.push({ selector, property, value: raw });
			}
		}
	}
	return { rules, issues };
}

/** One page's background with its settings, after the cascade; null when it has none. */
export type ResolvedBackground = {
	ref: BackgroundRef;
	trim: BackgroundTrim | null;
	size: BackgroundSize;
	position: BackgroundPosition;
};

/** The cascade for one kind of page: `order` is most specific first. */
function resolve(rules: BackgroundRules, order: PageSelector[]): ResolvedBackground | null {
	const pick = <K extends keyof BackgroundRule>(key: K): BackgroundRule[K] | undefined => {
		for (const selector of order) {
			const rule = rules[selector];
			if (rule && key in rule) return rule[key];
		}
		return undefined;
	};
	const background = pick('background');
	if (!background || background === 'none') return null;
	return {
		ref: background,
		trim: pick('trim') ?? null,
		size: pick('size') ?? 'auto',
		position: pick('position') ?? 'c'
	};
}

/** The media names the rules refer to, once each. */
export function backgroundNames(rules: BackgroundRules): string[] {
	const names = new Map<string, string>();
	for (const rule of Object.values(rules)) {
		const v = rule?.background;
		if (v && v !== 'none') names.set(v.name.toLowerCase(), v.name);
	}
	return [...names.values()];
}

/**
 * Which backgrounds go on which pages, as page selections that don't overlap (in pdfcpu's
 * syntax, which Gotenberg passes on): "1", "2-", "even", "odd", "odd,!1", or "" for all pages.
 * The page count isn't known before printing, so the selections are written to fit any count.
 */
export function backgroundPlan(rules: BackgroundRules): (ResolvedBackground & { pages: string })[] {
	const first = resolve(rules, ['first', 'right', 'all']);
	const even = resolve(rules, ['left', 'all']);
	const oddRest = resolve(rules, ['right', 'all']);

	const key = (v: ResolvedBackground | null) =>
		v ? JSON.stringify([v.ref.name.toLowerCase(), v.ref.page, v.trim, v.size, v.position]) : '';
	const groups: { value: ResolvedBackground | null; pages: string }[] = [];
	if (key(first) === key(even) && key(even) === key(oddRest)) {
		groups.push({ value: first, pages: '' });
	} else if (key(even) === key(oddRest)) {
		groups.push({ value: first, pages: '1' }, { value: even, pages: '2-' });
	} else if (key(first) === key(oddRest)) {
		groups.push({ value: first, pages: 'odd' }, { value: even, pages: 'even' });
	} else {
		groups.push(
			{ value: first, pages: '1' },
			{ value: even, pages: 'even' },
			{ value: oddRest, pages: 'odd,!1' }
		);
	}
	return groups.flatMap((g) => (g.value ? [{ ...g.value, pages: g.pages }] : []));
}

/** The CSS of all style elements in an HTML document, in order. */
export function cssFromHtml(html: string): string {
	return [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)].map((m) => m[1]).join('\n');
}

/** Something wrong with the page backgrounds in a template's CSS, shown on the Styles tab. */
export type BackgroundWarning =
	| { code: 'syntax'; property: string; value: string }
	| { code: 'not_found'; name: string }
	| { code: 'page'; name: string; page: number; pages: number }
	| { code: 'size'; name: string; size: string; pageSize: string };

/** What the editor knows about a media PDF (sizes are of its first page, in mm). */
export type MediaPdfInfo = {
	name: string;
	pages: number | null;
	widthMm: number | null;
	heightMm: number | null;
	trimWidthMm: number | null;
	trimHeightMm: number | null;
};

const mmText = (w: number, h: number) =>
	`${Math.round(w * 10) / 10} × ${Math.round(h * 10) / 10} mm`;

/**
 * Checks the backgrounds in the CSS against the media library's PDFs. With `page` (the page
 * size in mm from the CSS) it also warns when a background at actual size doesn't match it.
 */
export function checkPageBackgrounds(
	css: string,
	pdfs: MediaPdfInfo[],
	page?: { width: number; height: number }
): BackgroundWarning[] {
	const { rules, issues } = pageBackgroundsFromCss(css);
	const byName = new Map(pdfs.map((p) => [p.name.toLowerCase(), p]));
	const warnings: BackgroundWarning[] = issues.map((i) => ({
		code: 'syntax',
		property: i.property,
		value: i.value
	}));
	const seen = new Set<string>();
	for (const bg of backgroundPlan(rules)) {
		const key = JSON.stringify([bg.ref.name.toLowerCase(), bg.ref.page, bg.trim, bg.size]);
		if (seen.has(key)) continue;
		seen.add(key);
		const pdf = byName.get(bg.ref.name.toLowerCase());
		if (!pdf) {
			warnings.push({ code: 'not_found', name: bg.ref.name });
			continue;
		}
		if (pdf.pages !== null && bg.ref.page > pdf.pages) {
			warnings.push({ code: 'page', name: pdf.name, page: bg.ref.page, pages: pdf.pages });
			continue;
		}
		// Sizes are known for the first page only.
		if (!page || bg.size !== 'auto' || bg.ref.page !== 1) continue;
		const size = trimmedSize(pdf, bg.trim);
		if (
			size &&
			(Math.abs(size.width - page.width) > 1 || Math.abs(size.height - page.height) > 1)
		) {
			warnings.push({
				code: 'size',
				name: pdf.name,
				size: mmText(size.width, size.height),
				pageSize: mmText(page.width, page.height)
			});
		}
	}
	return warnings;
}

/** The size a background has after trimming, in mm, when the PDF's sizes are known. */
function trimmedSize(pdf: MediaPdfInfo, trim: BackgroundTrim | null) {
	if (trim) {
		if (pdf.widthMm === null || pdf.heightMm === null) return null;
		return { width: pdf.widthMm - trim[1] - trim[3], height: pdf.heightMm - trim[0] - trim[2] };
	}
	const width = pdf.trimWidthMm ?? pdf.widthMm;
	const height = pdf.trimHeightMm ?? pdf.heightMm;
	return width === null || height === null ? null : { width, height };
}
