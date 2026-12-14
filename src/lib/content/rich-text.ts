import { parseFragment, serialize, type DefaultTreeAdapterMap } from 'parse5';
import type { Formatting } from './areas.js';

/**
 * Text that users edit in content areas (docs/interactive-content.md, 3.4 and 3.5).
 *
 * Stored form: HTML limited to the area's formatting profile, with data fields as chips
 * (`<span data-field="firstName"></span>`). Braces the user typed are text, never Handlebars:
 * only chips become fields. `chipsToHandlebars` turns the stored form into template text for
 * rendering; `handlebarsToChips` turns standard text (template or snippet) into the stored form
 * when the user starts editing it.
 */

/** Tags allowed per profile; everything else is unwrapped (its text is kept). */
const PROFILE_TAGS: Record<Formatting, string[]> = {
	plain: ['p', 'br'],
	basic: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li'],
	extended: [
		'p',
		'br',
		'strong',
		'b',
		'em',
		'i',
		'u',
		'ul',
		'ol',
		'li',
		'h3',
		'h4',
		'a',
		'table',
		'thead',
		'tbody',
		'tr',
		'th',
		'td'
	]
};

/** What a chip may hold: a field name, or a simple Handlebars expression from standard text. */
const CHIP_EXPRESSION = /^[#/^>]?\s*[A-Za-z][\w.]*(\s+[\w."'=-]+)*\s*$/;

export const isChipExpression = (expr: string) => expr.length <= 200 && CHIP_EXPRESSION.test(expr);

const escapeAttr = (v: string) =>
	v.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

/** `{{firstName}}` in standard text becomes a chip; other text stays as it is. */
export function handlebarsToChips(html: string): string {
	return html.replace(/\{\{\{?\s*([^{}]+?)\s*\}?\}\}/g, (match, expr: string) =>
		isChipExpression(expr) ? `<span data-field="${escapeAttr(expr.trim())}"></span>` : match
	);
}

/**
 * The stored form as Handlebars template text: chips become `{{expr}}`, braces in text become
 * character references so Handlebars leaves them alone. Expects sanitised HTML.
 */
export function chipsToHandlebars(html: string): string {
	return html
		.replace(/[{}]/g, (c) => (c === '{' ? '&#123;' : '&#125;'))
		.replace(/<span data-field="([^"]*)"[^>]*>(?:[^<]*)<\/span>/g, (match, raw: string) => {
			const expr = raw.replaceAll('&quot;', '"').replaceAll('&amp;', '&').replaceAll('&lt;', '<');
			return isChipExpression(expr) ? `{{${expr}}}` : '';
		});
}

type Node = DefaultTreeAdapterMap['childNode'];
type ParentNode = DefaultTreeAdapterMap['parentNode'];
type Element = DefaultTreeAdapterMap['element'];
const isElement = (n: Node): n is Element => 'tagName' in n;

const SAFE_HREF = /^(https?:|mailto:|tel:)/i;

/**
 * Reduces HTML to what the profile allows (pasted Word content, or anything sent to the server):
 * unknown tags are unwrapped, all attributes dropped except a safe href on links and the field
 * of a chip. Comments are removed.
 */
export function sanitizeAreaHtml(html: string, formatting: Formatting): string {
	const allowed = new Set(PROFILE_TAGS[formatting] ?? PROFILE_TAGS.basic);
	const fragment = parseFragment(html);

	const clean = (parent: ParentNode) => {
		const out: Node[] = [];
		for (const node of parent.childNodes) {
			if (node.nodeName === '#comment') continue;
			if (!isElement(node)) {
				out.push(node);
				continue;
			}
			if (node.tagName === 'span' && node.attrs.some((a) => a.name === 'data-field')) {
				const expr = node.attrs.find((a) => a.name === 'data-field')!.value;
				if (isChipExpression(expr)) {
					node.attrs = [{ name: 'data-field', value: expr.trim() }];
					node.childNodes = [];
					out.push(node);
				}
				continue;
			}
			if (['script', 'style', 'template', 'iframe', 'object'].includes(node.tagName)) continue;
			clean(node);
			if (allowed.has(node.tagName)) {
				const href = node.attrs.find((a) => a.name === 'href')?.value.trim();
				node.attrs =
					node.tagName === 'a' && href && SAFE_HREF.test(href)
						? [{ name: 'href', value: href }]
						: [];
				out.push(node);
			} else {
				for (const child of node.childNodes) {
					child.parentNode = parent;
					out.push(child);
				}
			}
		}
		parent.childNodes = out;
	};
	clean(fragment);
	return serialize(fragment).trim();
}

/** Characters of text (chips and tags not counted), for the maximum length. */
export function textLength(html: string): number {
	return html
		.replace(/<span data-field="[^"]*"[^>]*>[^<]*<\/span>/g, '')
		.replace(/<[^>]*>/g, '')
		.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, ' ')
		.trim().length;
}

/** True when the text has no visible content (only empty paragraphs). */
export const isEmptyText = (html: string) => textLength(html) === 0 && !/data-field=/.test(html);

/** Comparable form: sanitised, without layout whitespace, b/i as strong/em. */
function comparable(html: string, formatting: Formatting): string {
	return sanitizeAreaHtml(html, formatting)
		.replace(/<(\/?)b>/g, '<$1strong>')
		.replace(/<(\/?)i>/g, '<$1em>')
		.replace(/>\s+</g, '><')
		.replace(/\s+/g, ' ')
		.trim();
}

/** Whether two texts are the same for the user (e.g. an edit that equals the standard text). */
export function sameText(a: string, b: string, formatting: Formatting): boolean {
	return comparable(a, formatting) === comparable(b, formatting);
}
