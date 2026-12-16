import { Marked, type Tokens } from 'marked';
import { appPath } from '#lib/paths.js';
import { baseLocale } from '#lib/paraglide/runtime.js';
import { HELP_GROUPS, HELP_TOPICS, type HelpGroup } from '#lib/help/topics.js';

/**
 * Help pages: Markdown files in help/<locale>/<slug>.md, bundled at build time and rendered to
 * HTML on the server. A page missing in the user's language falls back to English. The files
 * are written by us (they are part of the repository), so their HTML is trusted.
 */
const files: Record<string, string> = import.meta.glob<string>('/help/*/*.md', {
	query: '?raw',
	import: 'default',
	eager: true
});

export type HelpPage = {
	slug: string;
	/** The language the page is shown in (can differ from the user's when it falls back). */
	locale: string;
	title: string;
	/** First paragraph, as plain text: the summary on the help index. */
	summary: string;
	html: string;
};

export type HelpIndex = {
	group: HelpGroup;
	topics: Pick<HelpPage, 'slug' | 'title' | 'summary'>[];
}[];

const FALLBACK_LOCALE = 'en';

function source(slug: string, locale: string): { text: string; locale: string } | null {
	for (const l of [locale, FALLBACK_LOCALE, baseLocale]) {
		const text = files[`/help/${l}/${slug}.md`];
		if (text !== undefined) return { text, locale: l };
	}
	return null;
}

/** Heading ids for anchors, e.g. "Page numbers" -> "page-numbers". */
export function headingId(text: string): string {
	return text
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/<[^>]*>/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}

/** `other-topic.md#anchor` (how pages link to each other, also readable on GitHub). */
const TOPIC_LINK = /^([a-z0-9-]+)\.md(#[\w-]*)?$/;

const marked = new Marked({
	gfm: true,
	renderer: {
		heading({ tokens, depth }: Tokens.Heading) {
			const text = this.parser.parseInline(tokens);
			return `<h${depth} id="${headingId(text)}">${text}</h${depth}>\n`;
		},
		link({ href, title, tokens }: Tokens.Link) {
			const text = this.parser.parseInline(tokens);
			const titleAttr = title ? ` title="${title}"` : '';
			const topic = TOPIC_LINK.exec(href);
			if (topic) {
				const url = appPath(`/help/${topic[1]}`) + (topic[2] ?? '');
				return `<a href="${url}" data-help-topic="${topic[1]}" data-help-hash="${topic[2]?.slice(1) ?? ''}"${titleAttr}>${text}</a>`;
			}
			if (href.startsWith('#')) return `<a href="${href}"${titleAttr}>${text}</a>`;
			return `<a href="${href}" target="_blank" rel="noopener noreferrer"${titleAttr}>${text}</a>`;
		}
	}
});

function parse(slug: string, text: string, locale: string): HelpPage {
	const body = text.replace(/^\uFEFF/, '');
	const titleMatch = /^#\s+(.+)$/m.exec(body);
	const title = titleMatch?.[1].trim() ?? slug;
	const rest = titleMatch ? body.replace(titleMatch[0], '') : body;
	const firstParagraph = rest
		.split(/\n\s*\n/)
		.map((p) => p.trim())
		.find((p) => p && !/^[#>|`\-*]/.test(p));
	const summary = (firstParagraph ?? '')
		.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
		.replace(/[*_`]/g, '')
		.replace(/\s+/g, ' ');
	return { slug, locale, title, summary, html: marked.parse(rest, { async: false }) };
}

export function loadHelpPage(slug: string, locale: string): HelpPage | null {
	if (!HELP_TOPICS.some((t) => t.slug === slug)) return null;
	const found = source(slug, locale);
	return found ? parse(slug, found.text, found.locale) : null;
}

export function loadHelpIndex(locale: string): HelpIndex {
	return HELP_GROUPS.map((group) => ({
		group,
		topics: HELP_TOPICS.filter((t) => t.group === group)
			.map((t) => loadHelpPage(t.slug, locale))
			.filter((p): p is HelpPage => p !== null)
			.map(({ slug, title, summary }) => ({ slug, title, summary }))
	})).filter((g) => g.topics.length > 0);
}
