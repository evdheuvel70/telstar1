import { stableJson } from './content.js';

/**
 * Saved state of a file-based resource (media, attachments). PROVISIONAL: media and attachments
 * are not built yet, so this is the shape their versions are expected to have. Adjust it to the
 * real tables when they exist. `checksum` (e.g. SHA-256 of the file) tells whether the file
 * itself was replaced; the file contents are never compared or quoted.
 */
export type FileState = {
	checksum: string;
	fileName: string;
	mimeType?: string;
	/** Media only. */
	altText?: Record<string, string> | string;
	description?: Record<string, string> | string;
	/** Any other settings, e.g. dimensions or usage restrictions. */
	properties?: Record<string, unknown>;
};

export const same = (a: unknown, b: unknown) => stableJson(a ?? null) === stableJson(b ?? null);
