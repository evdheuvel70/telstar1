import { GOTENBERG_URL } from '$app/env/private';

/**
 * HTML to PDF with Gotenberg's Chromium route (https://gotenberg.dev/docs/routes). The HTML is a
 * complete document with its CSS inlined (see outputDocument). Page size and margins come from
 * its CSS @page rule (preferCssPageSize); without one the page is A4 with no margins, the same
 * as the editor's preview. Page backgrounds (stationery PDFs) are laid behind the pages
 * afterwards by Gotenberg (see PageBackground).
 */
export type PdfResult =
	| { ok: true; pdf: ArrayBuffer }
	| { ok: false; code: 'gotenberg_unreachable' | 'gotenberg_failed'; detail: string };

/**
 * A PDF laid behind the printed pages (stationery, see src/lib/server/page-backgrounds.ts):
 * `pages` is a page selection such as "1", "2-", "even" or "odd,!1"; "" means all pages.
 */
export type PageBackground = { pdf: Uint8Array; pages: string; fileName: string };

/**
 * pdfcpu watermark options (Gotenberg passes them on): fit the background to the page, centred,
 * not rotated, fully opaque. Watermarks go behind the page content and are tagged as artifacts,
 * so they don't get in the way of accessible (tagged) PDFs.
 */
const BACKGROUND_OPTIONS = JSON.stringify({ scale: '1 rel', rot: '0', pos: 'c', opacity: '1' });

/**
 * Backgrounds use Gotenberg's watermark fields, repeated once per background, which needs
 * Gotenberg 8.36 or later (docker-compose.yml pins 8.40).
 */
export async function htmlToPdf(
	html: string,
	backgrounds: PageBackground[] = []
): Promise<PdfResult> {
	const form = new FormData();
	form.append('files', new Blob([html], { type: 'text/html' }), 'index.html');
	for (const bg of backgrounds) {
		form.append('watermarkSource', 'pdf');
		form.append('watermarkPages', bg.pages);
		form.append('watermarkOptions', BACKGROUND_OPTIONS);
		form.append(
			'watermark',
			new Blob([bg.pdf as BlobPart], { type: 'application/pdf' }),
			bg.fileName
		);
	}
	form.append('preferCssPageSize', 'true');
	form.append('printBackground', 'true');
	form.append('paperWidth', '210mm');
	form.append('paperHeight', '297mm');
	for (const side of ['marginTop', 'marginRight', 'marginBottom', 'marginLeft']) {
		form.append(side, '0');
	}

	const url = `${GOTENBERG_URL.replace(/\/$/, '')}/forms/chromium/convert/html`;
	let response: Response;
	try {
		response = await fetch(url, {
			method: 'POST',
			body: form,
			signal: AbortSignal.timeout(60_000)
		});
	} catch (err) {
		return {
			ok: false,
			code: 'gotenberg_unreachable',
			detail: `${url}: ${err instanceof Error ? (err.cause instanceof Error ? err.cause.message : err.message) : String(err)}`
		};
	}
	if (!response.ok) {
		const text = (await response.text().catch(() => '')).slice(0, 2000);
		return {
			ok: false,
			code: 'gotenberg_failed',
			detail: `Gotenberg ${response.status}${text ? `: ${text}` : ''}`
		};
	}
	return { ok: true, pdf: await response.arrayBuffer() };
}
