import type { MediaType, PdfMeta } from '#lib/media/files.js';

/**
 * What an uploaded file really is, from its bytes (whatever its name or the browser claims),
 * and its pixel size when the format makes that easy to read.
 */
export type Inspected = { type: MediaType; width?: number; height?: number };

export function inspectImage(bytes: Uint8Array): Inspected | null {
	const at = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const size = (width: number, height: number) =>
		width > 0 && height > 0 ? { width, height } : {};

	try {
		if (at([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
			// IHDR is always the first chunk.
			return { type: 'image/png', ...size(view.getUint32(16), view.getUint32(20)) };
		}
		if (at([0x47, 0x49, 0x46, 0x38])) {
			return {
				type: 'image/gif',
				...size(view.getUint16(6, true), view.getUint16(8, true))
			};
		}
		if (at([0x52, 0x49, 0x46, 0x46]) && at([0x57, 0x45, 0x42, 0x50], 8)) {
			return { type: 'image/webp', ...webpSize(bytes, view) };
		}
		if (at([0xff, 0xd8, 0xff])) return { type: 'image/jpeg', ...jpegSize(bytes, view) };
	} catch {
		return null; // Truncated file.
	}
	return isSvg(bytes) ? { type: 'image/svg+xml', ...svgSize(bytes) } : null;
}

function webpSize(bytes: Uint8Array, view: DataView) {
	const chunk = String.fromCharCode(...bytes.subarray(12, 16));
	if (chunk === 'VP8X') {
		const w = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
		const h = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
		return { width: w, height: h };
	}
	if (chunk === 'VP8 ') {
		return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
	}
	if (chunk === 'VP8L') {
		const b = view.getUint32(21, true);
		return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
	}
	return {};
}

function jpegSize(bytes: Uint8Array, view: DataView) {
	let i = 2;
	while (i + 9 < bytes.length) {
		if (bytes[i] !== 0xff) return {};
		const marker = bytes[i + 1];
		// Start-of-frame markers (not DHT 0xc4, JPG 0xc8, DAC 0xcc).
		if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
			return { height: view.getUint16(i + 5), width: view.getUint16(i + 7) };
		}
		i += 2 + view.getUint16(i + 2);
	}
	return {};
}

function head(bytes: Uint8Array) {
	return new TextDecoder().decode(bytes.subarray(0, 4096));
}

function isSvg(bytes: Uint8Array): boolean {
	const text = head(bytes).trimStart(); // trimStart also drops a BOM
	// An XML declaration, comments or a doctype may come first; the root element must be <svg.
	return /^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*|<!DOCTYPE[^>]*>\s*)*<svg[\s>]/i.test(text);
}

/** width/height attributes in px (or unitless), else the viewBox size. */
function svgSize(bytes: Uint8Array) {
	const tag = /<svg[^>]*>/i.exec(head(bytes))?.[0] ?? '';
	const attr = (name: string) =>
		new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)?.[1];
	const px = (v?: string) => {
		const match = v ? /^\s*([\d.]+)\s*(px)?\s*$/.exec(v) : null;
		return match ? Math.round(Number(match[1])) : undefined;
	};
	const width = px(attr('width'));
	const height = px(attr('height'));
	if (width && height) return { width, height };
	const box = attr('viewBox')
		?.trim()
		.split(/[\s,]+/)
		.map(Number);
	if (box?.length === 4 && box[2] > 0 && box[3] > 0) {
		return { width: Math.round(box[2]), height: Math.round(box[3]) };
	}
	return {};
}

/** True when the bytes start like a PDF file. */
export function looksLikePdf(bytes: Uint8Array): boolean {
	return new TextDecoder().decode(bytes.subarray(0, 1024)).includes('%PDF-');
}

/**
 * Page count and first page size (mm) of a PDF, or null when it can't be read: damaged,
 * encrypted, or without pages. Encrypted PDFs are refused because they can't be used as page
 * backgrounds.
 */
export async function inspectPdf(bytes: Uint8Array): Promise<PdfMeta | null> {
	if (!looksLikePdf(bytes)) return null;
	try {
		const { PDFDocument, PDFName } = await import('pdf-lib');
		const doc = await PDFDocument.load(bytes, { updateMetadata: false });
		const pages = doc.getPageCount();
		if (!pages) return null;
		const page = doc.getPage(0);
		const mm = (pt: number) => Math.round((pt / 72) * 25.4 * 10) / 10;
		// The visible page (CropBox), and the finished page when the designer set a trim box.
		const crop = page.getCropBox();
		const meta: PdfMeta = { pages, widthMm: mm(crop.width), heightMm: mm(crop.height) };
		if (page.node.get(PDFName.of('TrimBox'))) {
			const trim = page.getTrimBox();
			if (Math.abs(trim.width - crop.width) > 0.5 || Math.abs(trim.height - crop.height) > 0.5) {
				meta.trimWidthMm = mm(trim.width);
				meta.trimHeightMm = mm(trim.height);
			}
		}
		return meta;
	} catch {
		return null;
	}
}
