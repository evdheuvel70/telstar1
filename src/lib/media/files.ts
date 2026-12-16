import { appPath } from '#lib/paths.js';

/**
 * Media library files: logos, signature images, letterhead/stationery images and stationery
 * PDFs (page backgrounds, see docs/page-backgrounds.md) used by templates. Stored in the private "media" storage bucket (see the media library migration).
 */

/** Same limit as the bucket's file_size_limit. */
export const MEDIA_MAX_BYTES = 10 * 1024 * 1024;

/** Accepted types and the extension used for the stored object. */
export const MEDIA_TYPES = {
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/webp': 'webp',
	'image/gif': 'gif',
	'image/svg+xml': 'svg',
	'application/pdf': 'pdf'
} as const;

export type MediaType = keyof typeof MEDIA_TYPES;

/** For the file input's `accept` attribute. */
export const MEDIA_ACCEPT = Object.keys(MEDIA_TYPES).join(',');

/** Short type label for lists, e.g. "PNG", "SVG". */
export function mediaTypeLabel(mime: string): string {
	return mime in MEDIA_TYPES
		? MEDIA_TYPES[mime as MediaType].toUpperCase().replace('JPG', 'JPEG')
		: mime;
}

/** File size in the reader's locale, e.g. "45 KB", "1,2 MB". */
export function formatFileSize(bytes: number, locale: string): string {
	const units = ['B', 'KB', 'MB', 'GB'];
	let value = bytes;
	let unit = 0;
	while (value >= 1024 && unit < units.length - 1) {
		value /= 1024;
		unit++;
	}
	const digits = unit === 0 || value >= 10 ? 0 : 1;
	return `${value.toLocaleString(locale, { maximumFractionDigits: digits })} ${units[unit]}`;
}

export const isPdf = (mime: string) => mime === 'application/pdf';

/**
 * What is known about a PDF from its file: page count and the size of its first page in mm, and
 * the size of its trim box (the finished page, without bleed and crop marks) when it has one.
 * Stored in file_versions.meta.
 */
export type PdfMeta = {
	pages: number;
	widthMm: number;
	heightMm: number;
	trimWidthMm?: number;
	trimHeightMm?: number;
};

export function pdfMeta(meta: unknown): PdfMeta | null {
	const m = meta as Partial<PdfMeta> | null;
	if (
		typeof m?.pages !== 'number' ||
		typeof m.widthMm !== 'number' ||
		typeof m.heightMm !== 'number'
	) {
		return null;
	}
	const trim =
		typeof m.trimWidthMm === 'number' && typeof m.trimHeightMm === 'number'
			? { trimWidthMm: m.trimWidthMm, trimHeightMm: m.trimHeightMm }
			: {};
	return { pages: m.pages, widthMm: m.widthMm, heightMm: m.heightMm, ...trim };
}

/** "1200 × 400" when the dimensions are known. */
export function formatDimensions(meta: unknown): string | null {
	const m = meta as { width?: unknown; height?: unknown } | null;
	return typeof m?.width === 'number' && typeof m?.height === 'number'
		? `${m.width} × ${m.height}`
		: null;
}

/** Name suggested for an upload: the file name without its extension. */
export function nameFromFileName(fileName: string): string {
	return fileName.replace(/\.[^.]+$/, '').slice(0, 120);
}

export const mediaPaths = {
	list: (folderId?: string | null) =>
		appPath('/management/media') + (folderId ? `?folder=${folderId}` : ''),
	detail: (id: string) => appPath(`/management/media/${id}`),
	/** The file itself. With a version number the URL never changes content, so it is cached. */
	file: (id: string, versionNo?: number) =>
		appPath(`/management/media/${id}/file`) + (versionNo ? `?v=${versionNo}` : '')
};
