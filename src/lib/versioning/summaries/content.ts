import { summary, type ChangeSummary, type SummaryEntry } from '../types.js';

/**
 * Shared comparison for text-based resources (templates, snippets, styles): one saved state is
 * its source text plus settings (`meta`). Content is compared as a whole; there is no HTML or
 * CSS parsing, and the text itself never ends up in a summary.
 */
export type ContentState = { body: string; meta: unknown };

/** One part of a resource that changed, e.g. its content or a reference. */
export type ContentAspect = {
	/** Key used when several aspects are combined: "Updated template content and properties". */
	aspect: string;
	/** Description when this is the only change. */
	entry: SummaryEntry;
};

/** Stable JSON: object keys sorted, so key order never counts as a change. */
export function stableJson(value: unknown): string {
	return JSON.stringify(value, (_key, v: unknown) =>
		v && typeof v === 'object' && !Array.isArray(v)
			? Object.fromEntries(
					Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))
				)
			: v
	);
}

export function contentAspect(
	resource: string,
	previous: ContentState,
	current: ContentState
): ContentAspect | null {
	return previous.body === current.body
		? null
		: { aspect: 'content', entry: { code: 'content_updated', params: { resource } } };
}

/** One aspect: its own description; several: "Updated <resource> <a>, <b> and <c>". */
export function combineAspects(resource: string, aspects: (ContentAspect | null)[]): ChangeSummary {
	const found = aspects.filter((a): a is ContentAspect => a !== null);
	if (found.length === 0) return summary({ code: 'fallback', params: { resource } });
	if (found.length === 1) return summary(found[0].entry);
	return summary({
		code: 'updated_aspects',
		params: { resource, aspects: [...new Set(found.map((a) => a.aspect))] }
	});
}
