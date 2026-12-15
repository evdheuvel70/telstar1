import Handlebars from 'handlebars';
import { noSnippets, splitAreas, type AreaValues, type SnippetResolver } from './areas.js';
import type { SampleData, SampleRecord } from './sample-data.js';

/**
 * Personalization with Handlebars. A recipient is rendered with the user input and its own
 * fields combined (`{ ...userInput, ...recipient }`), so templates use field names directly.
 * Values are HTML-escaped unless the template uses triple braces ({{{field}}}).
 */
export type RenderResult = { ok: true; html: string } | { ok: false; error: string };

export function recipientContext(sample: SampleData, index: number): SampleRecord | null {
	const recipient = sample.recipients[index];
	return recipient ? { ...sample.userInput, ...recipient } : null;
}

export type RenderOptions = {
	/** Tenant default language: the language of data-label (needed to read content areas). */
	defaultLocale: string;
	/** Snippet text for content areas. Without it, snippet areas render empty. */
	snippets?: SnippetResolver;
	/** The user's choices and edits; without them areas render their standard content. */
	values?: AreaValues;
	/** Keep area ids and types on the area elements, for a clickable preview (expandAreas). */
	preview?: boolean;
	/** Area content fails on unknown fields (default). The live preview turns this off. */
	strict?: boolean;
};

/**
 * Renders a template for one recipient (docs/interactive-content.md, section 8): content areas
 * are filled in and their data-* attributes removed; the template and each area are compiled
 * separately, areas in strict mode so an unknown field gives a clear error.
 */
export function renderTemplate(
	html: string,
	context: SampleRecord,
	options: RenderOptions = { defaultLocale: 'en' }
): RenderResult {
	try {
		// A separate environment, so helpers registered elsewhere never leak in.
		const env = Handlebars.create();
		const split = splitAreas(html, options.defaultLocale, options.snippets ?? noSnippets, {
			values: options.values,
			preview: options.preview
		});
		let out = env.compile(split.source)(context);
		split.areas.forEach((area, i) => {
			const compiled = env.compile(area, { strict: options.strict ?? true })(context);
			out = out.replaceAll(split.marker(i), () => compiled);
		});
		return { ok: true, html: out };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}
