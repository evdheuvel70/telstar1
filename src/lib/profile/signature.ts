/**
 * Signature images: users upload their own on the profile page. Stored in the private
 * "signatures" storage bucket as `<user id>/<file name>`; readable by people in the same tenant
 * so "send on behalf of" output can show it.
 */

/** Same limit as the bucket's file_size_limit. */
export const SIGNATURE_MAX_BYTES = 2 * 1024 * 1024;

/** Accepted types. SVG is left out on purpose: it can carry scripts. */
export const SIGNATURE_TYPES = {
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/webp': 'webp'
} as const;

export type SignatureType = keyof typeof SIGNATURE_TYPES;

/** For the file input's `accept` attribute. */
export const SIGNATURE_ACCEPT = Object.keys(SIGNATURE_TYPES).join(',');

/**
 * The image type from the file's first bytes, so a renamed file of another kind is refused
 * whatever the browser claims its type is.
 */
export function sniffSignatureType(bytes: Uint8Array): SignatureType | null {
	const starts = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
	if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
	if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
	// RIFF....WEBP
	if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
	return null;
}

/** Object path for a new upload. A fresh name per upload avoids stale cached images. */
export function signatureObjectPath(userId: string, type: SignatureType, now = Date.now()): string {
	return `${userId}/signature-${now}.${SIGNATURE_TYPES[type]}`;
}
