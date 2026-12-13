import { GOTENBERG_URL } from '$app/env/private';
import { pageSizes, type Margins, type PageSize } from '#lib/content/template-meta.js';

/**
 * HTML to PDF with Gotenberg's Chromium route (https://gotenberg.dev/docs/routes). The HTML is a
 * complete document with its CSS inlined (see outputDocument); the page size and margins are
 * in its @page rule and are passed explicitly as well, so both agree.
 */
export type PdfResult =
	| { ok: true; pdf: ArrayBuffer }
	| { ok: false; code: 'gotenberg_unreachable' | 'gotenberg_failed'; detail: string };

export async function htmlToPdf(
	html: string,
	page: { size: PageSize; margins: Margins }
): Promise<PdfResult> {
	const { width, height } = pageSizes[page.size];
	const form = new FormData();
	form.append('files', new Blob([html], { type: 'text/html' }), 'index.html');
	form.append('preferCssPageSize', 'true');
	form.append('printBackground', 'true');
	form.append('paperWidth', `${width}mm`);
	form.append('paperHeight', `${height}mm`);
	form.append('marginTop', `${page.margins.top}mm`);
	form.append('marginRight', `${page.margins.right}mm`);
	form.append('marginBottom', `${page.margins.bottom}mm`);
	form.append('marginLeft', `${page.margins.left}mm`);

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
