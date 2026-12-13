/**
 * Shared types for version management: automatic change summaries and optional comments.
 *
 * A change summary says *what* changed and is generated when a version is saved; a comment says
 * *why* and is written by the user, optionally and at any time later. Both are stored on the
 * version (`change_summary`, `comment`), see supabase/migrations/*_version_summaries_and_comments.sql.
 */

/** Every kind of resource that can have versions. */
export const RESOURCE_TYPES = [
	'data_model',
	'template',
	'snippet',
	'style',
	'media',
	'attachment'
] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

/**
 * Resources that are versioned today. Media and attachments are not built yet; their summary
 * functions exist so they plug in when they are, after which they are added here (and to
 * set_version_comment() in the database).
 */
export const VERSIONED_RESOURCES = ['data_model', 'template', 'snippet', 'style'] as const;
export type VersionedResource = (typeof VERSIONED_RESOURCES)[number];

export function isVersionedResource(value: unknown): value is VersionedResource {
	return (VERSIONED_RESOURCES as readonly unknown[]).includes(value);
}

export type SummaryParam = string | number | boolean | string[];

/**
 * One statement of a summary, e.g. `{ code: 'field_renamed', params: { from: 'name', to:
 * 'fullName' } }`. Codes are turned into text in the reader's language by format.ts, so the
 * stored summary never depends on the language of whoever saved. Params hold names of fields or
 * groups and type keys, never content, sample data or other values.
 */
export type SummaryEntry = { code: string; params?: Record<string, SummaryParam> };

/** What is stored in `change_summary`. `v` is the format version of this structure. */
export type ChangeSummary = { v: 1; entries: SummaryEntry[] };

/** Extra information a comparison may need, e.g. the language used for group titles. */
export type SummaryContext = { defaultLocale?: string };

/** A resource-specific comparison: previous and current saved states to a summary. */
export type SummaryGenerator<T> = (
	previous: T,
	current: T,
	context: SummaryContext
) => ChangeSummary;

export const summary = (...entries: SummaryEntry[]): ChangeSummary => ({ v: 1, entries });

export function parseChangeSummary(raw: unknown): ChangeSummary | null {
	if (!raw || typeof raw !== 'object') return null;
	const r = raw as { v?: unknown; entries?: unknown };
	if (r.v !== 1 || !Array.isArray(r.entries)) return null;
	const entries = r.entries.filter(
		(e): e is SummaryEntry =>
			!!e && typeof e === 'object' && typeof (e as SummaryEntry).code === 'string'
	);
	return entries.length ? { v: 1, entries } : null;
}

/** Longest comment a version can have (also enforced by the database). */
export const MAX_COMMENT_LENGTH = 1000;
