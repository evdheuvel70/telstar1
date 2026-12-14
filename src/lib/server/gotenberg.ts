import { GOTENBERG_URL } from '$app/env/private';

/**
 * HTML to PDF with Gotenberg's Chromium route (https://gotenberg.dev/docs/routes). The HTML is a
 * complete document with its CSS inlined (see outputDocument). Page size and margins come from
 * its CSS @page rule (preferCssPageSize); without one the page is A4 with no margins, the same
 * as the editor's preview.
 */
export type PdfResult =
	| { ok: true; pdf: ArrayBuffer }
	| { ok: false; code: 'gotenberg_unreachable' | 'gotenberg_failed'; detail: string };

export async function htmlToPdf(html: string): Promise<PdfResult> {
	const form = new FormData();
	form.append('files', new Blob([html], { type: 'text/html' }), 'index.html');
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
