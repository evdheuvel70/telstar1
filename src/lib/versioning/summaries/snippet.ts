import { combineAspects, contentAspect, stableJson, type ContentState } from './content.js';

/**
 * Snippet versions: content (HTML with Handlebars) and settings (meta, empty for now). Field
 * and resource references are not stored separately from the content yet; when they are, add
 * an aspect here. Name and description are not versioned.
 */
export function generateSnippetSummary(previous: ContentState, current: ContentState) {
	return combineAspects('snippet', [
		contentAspect('snippet', previous, current),
		stableJson(previous.meta ?? {}) === stableJson(current.meta ?? {})
			? null
			: {
					aspect: 'configuration',
					entry: { code: 'config_updated', params: { resource: 'snippet' } }
				}
	]);
}
