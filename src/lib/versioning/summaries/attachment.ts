import { summary, type ChangeSummary } from '../types.js';
import { combineAspects } from './content.js';
import { same, type FileState } from './file.js';

/**
 * Attachment versions (PENDING: attachments are not versioned yet; see file.ts for the expected
 * shape). Detects a replaced file (checksum), a new file name, and other properties.
 */
export function generateAttachmentSummary(previous: FileState, current: FileState): ChangeSummary {
	const replaced = previous.checksum !== current.checksum;
	const renamed = previous.fileName !== current.fileName;
	const properties =
		!same(previous.description, current.description) ||
		!same(previous.properties, current.properties);

	if (replaced) {
		// A new file usually has a new name; that is part of replacing it.
		return summary({
			code: properties ? 'replaced_and_updated' : 'file_replaced',
			params: { resource: 'attachment', image: false }
		});
	}
	return combineAspects('attachment', [
		renamed ? { aspect: 'file_name', entry: { code: 'attachment_renamed' } } : null,
		properties
			? {
					aspect: 'properties',
					entry: { code: 'properties_updated', params: { resource: 'attachment' } }
				}
			: null
	]);
}
