import { actionErrorMessage } from '#lib/data-models/messages.js';
import { m } from '#lib/paraglide/messages.js';
import { contentKinds, type ContentKind } from './kinds.js';

/** Error message from a content page's form action result, or '' when there is none. */
export function contentErrorMessage(kind: ContentKind, form: unknown, action?: string): string {
	const f = form as { action?: string; error?: string; detail?: string } | null | undefined;
	if (!f?.error || (action && f.action !== action)) return '';
	switch (f.error) {
		case 'name_missing':
			return m.dm_error_name_missing();
		case 'name_taken':
			return contentKinds[kind].text.nameTaken();
		case 'conflict':
			return m.content_error_conflict();
		case 'too_large':
			return m.content_error_too_large();
		case 'sample_too_large':
			return m.tpl_sample_error_too_large();
		case 'css_too_large':
			return m.tpl_styles_error_too_large();
		case 'sample_invalid':
			return m.tpl_sample_error_cannot_save();
		case 'areas_invalid':
			return m.content_error_areas_invalid({ count: Number(f.detail) || 1 });
		case 'link_missing':
			return m.tpl_error_link_missing();
		case 'style_in_use':
			return m.sty_error_in_use({ templates: f.detail ?? '' });
		default:
			// Folder errors and unexpected ones are shared with the data model pages.
			return actionErrorMessage(f.error, f.detail);
	}
}

/** Number of lines, for the version history. An empty body has none. */
export function lineCount(body: string): number {
	return body ? body.split('\n').length : 0;
}
