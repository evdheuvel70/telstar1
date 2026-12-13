import { combineAspects, contentAspect, stableJson, type ContentState } from './content.js';

/**
 * Stylesheet versions: CSS content, compared as text (no CSS parser), and settings (meta, empty
 * for now). Name and description are not versioned.
 */
export function generateStyleSummary(previous: ContentState, current: ContentState) {
	return combineAspects('style', [
		contentAspect('style', previous, current),
		stableJson(previous.meta ?? {}) === stableJson(current.meta ?? {})
			? null
			: {
					aspect: 'configuration',
					entry: { code: 'config_updated', params: { resource: 'style' } }
				}
	]);
}
