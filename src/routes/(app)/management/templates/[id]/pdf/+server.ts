import { json } from '@sveltejs/kit';
import { loadItem } from '#lib/server/content/load.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { cssFromHtml } from '#lib/content/page-backgrounds.js';
import { htmlToPdf } from '#lib/server/gotenberg.js';
import { resolvePageBackgrounds } from '#lib/server/page-backgrounds.js';
import type { RequestHandler } from './$types';

/** Largest HTML document accepted for a test PDF. */
const MAX_HTML = 5_000_000;

/**
 * Test PDF for the template editor: the browser sends the personalized HTML (the editor's
 * current state, with its CSS inlined); Gotenberg prints it, with the page backgrounds that its
 * CSS sets (--page-background in @page rules).
 */
export const POST: RequestHandler = async ({ locals, cookies, params, request }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'templates.manage');
	await loadItem(locals.supabase, tenant.id, 'template', params.id);

	const raw = await request.text();
	if (raw.length > MAX_HTML) return json({ code: 'too_large' }, { status: 413 });
	let body: { html?: unknown };
	try {
		body = JSON.parse(raw) as typeof body;
	} catch {
		return json({ code: 'bad_request' }, { status: 400 });
	}
	if (typeof body.html !== 'string' || !body.html) {
		return json({ code: 'bad_request' }, { status: 400 });
	}
	const backgrounds = await resolvePageBackgrounds(
		locals.supabase,
		tenant.id,
		cssFromHtml(body.html)
	);
	// Unknown media name, not a PDF, or a page it doesn't have: the editor shows why.
	if (!backgrounds.ok) return json(backgrounds, { status: 422 });
	const result = await htmlToPdf(body.html, backgrounds.backgrounds);
	if (!result.ok) {
		return json(
			{ code: result.code, detail: result.detail },
			{ status: result.code === 'gotenberg_unreachable' ? 503 : 502 }
		);
	}
	return new Response(result.pdf, {
		headers: { 'content-type': 'application/pdf', 'cache-control': 'no-store' }
	});
};
