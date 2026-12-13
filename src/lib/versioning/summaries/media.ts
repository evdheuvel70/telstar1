import { summary, type ChangeSummary } from '../types.js';
import { combineAspects } from './content.js';
import { same, type FileState } from './file.js';

/**
 * Media versions (PENDING: media is not versioned yet; see file.ts for the expected shape).
 * Detects a replaced file (checksum), alternative text and other properties.
 */
export function generateMediaSummary(previous: FileState, current: FileState): ChangeSummary {
	const replaced = previous.checksum !== current.checksum;
	const image = (current.mimeType ?? '').startsWith('image/');
	const altText = !same(previous.altText, current.altText);
	const properties =
		previous.fileName !== current.fileName ||
		!same(previous.description, current.description) ||
		!same(previous.properties, current.properties);

	if (replaced) {
		return summary({
			code: altText || properties ? 'replaced_and_updated' : 'file_replaced',
			params: { resource: 'media', image }
		});
	}
	return combineAspects('media', [
		altText ? { aspect: 'alt_text', entry: { code: 'alt_text_updated' } } : null,
		properties
			? {
					aspect: 'properties',
					entry: { code: 'properties_updated', params: { resource: 'media' } }
				}
			: null
	]);
}
