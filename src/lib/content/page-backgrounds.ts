/**
 * Page backgrounds (stationery) for PDF output, set in a template's CSS:
 *
 *     @page        { --page-background: media("Acme continuation paper"); }
 *     @page :first { --page-background: media("Acme letterhead"); }
 *     @page :left  { --page-background: media("Acme stationery", 2); }
 *     @page :right { --page-background: none; }
 *
 * The name is a PDF in the media library (names are unique per tenant); the optional number is
 * the page of that PDF to use (default 1). Chromium can't paint a PDF as a CSS background, so
 * the renderer reads these rules itself and has Gotenberg lay the PDF pages behind the printed
 * pages (see docs/page-backgrounds.md). Chromium ignores the custom property.
 *
 * Like CSS, the most specific rule wins (:first over :left / :right over plain @page) and among
 * equal rules the last one. Page 1 is a right page. Named pages (`@page cover`) and :blank are
 * not supported and are ignored.
 */

export const PAGE_BACKGROUND_PROPERTY = '--page-background';

/** One background: a page of a media library PDF. */
export type BackgroundRef = { name: string; page: number };
/** What a rule sets: a background, or `none` for no background. */
export type BackgroundValue = BackgroundRef | 'none';

export type PageSelector = 'all' | 'first' | 'left' | 'right';

export type BackgroundRules = Partial<Record<PageSelector, BackgroundValue>>;

/** A value that could not be read, for warnings in the editor. */
export type BackgroundIssue = { selector: PageSelector; value: string };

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

/** The --page-background values in the CSS, per page selector, and values that can't be read. */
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
			if (colon < 0 || decl.slice(0, colon).trim() !== PAGE_BACKGROUND_PROPERTY) continue;
			const raw = decl.slice(colon + 1).trim();
			const value = parseBackgroundValue(raw);
			if (value) rules[selector] = value;
			else issues.push({ selector, value: raw });
		}
	}
	return { rules, issues };
}

/** The media names the rules refer to, once each. */
export function backgroundNames(rules: BackgroundRules): string[] {
	const names = new Map<string, string>();
	for (const v of Object.values(rules)) {
		if (v && v !== 'none') names.set(v.name.toLowerCase(), v.name);
	}
	return [...names.values()];
}

/**
 * Which backgrounds go on which pages, as page selections that don't overlap (in pdfcpu's
 * syntax, which Gotenberg passes on): "1", "even", "odd,!1", or "" for all pages. The page
 * count isn't known before printing, so the selections are written to fit any count.
 */
export function backgroundPlan(rules: BackgroundRules): { ref: BackgroundRef; pages: string }[] {
	const first = rules.first ?? rules.right ?? rules.all;
	const even = rules.left ?? rules.all;
	const oddRest = rules.right ?? rules.all;

	const key = (v: BackgroundValue | undefined) =>
		!v || v === 'none' ? '' : `${v.name.toLowerCase()}\u0000${v.page}`;
	const groups: { value: BackgroundValue | undefined; pages: string }[] = [];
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
	return groups.flatMap((g) =>
		g.value && g.value !== 'none' ? [{ ref: g.value, pages: g.pages }] : []
	);
}

/** The CSS of all style elements in an HTML document, in order. */
export function cssFromHtml(html: string): string {
	return [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)].map((m) => m[1]).join('\n');
}

/** Something wrong with the page backgrounds in a template's CSS, shown on the Styles tab. */
export type BackgroundWarning =
	| { code: 'syntax'; value: string }
	| { code: 'not_found'; name: string }
	| { code: 'page'; name: string; page: number; pages: number };

/** Checks the backgrounds in the CSS against the media library's PDFs. */
export function checkPageBackgrounds(
	css: string,
	pdfs: { name: string; pages: number | null }[]
): BackgroundWarning[] {
	const { rules, issues } = pageBackgroundsFromCss(css);
	const byName = new Map(pdfs.map((p) => [p.name.toLowerCase(), p]));
	const warnings: BackgroundWarning[] = issues.map((i) => ({ code: 'syntax', value: i.value }));
	const seen = new Set<string>();
	for (const v of Object.values(rules)) {
		if (!v || v === 'none') continue;
		const key = `${v.name.toLowerCase()}\u0000${v.page}`;
		if (seen.has(key)) continue;
		seen.add(key);
		const pdf = byName.get(v.name.toLowerCase());
		if (!pdf) warnings.push({ code: 'not_found', name: v.name });
		else if (pdf.pages !== null && v.page > pdf.pages) {
			warnings.push({ code: 'page', name: pdf.name, page: v.page, pages: pdf.pages });
		}
	}
	return warnings;
}
