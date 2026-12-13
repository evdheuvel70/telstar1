import { error } from '@sveltejs/kit';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadItem, loadVersion } from '#lib/server/content/load.js';
import type { RequestHandler } from './$types';

/** The latest CSS of a style, for the template preview. */
export const GET: RequestHandler = async ({ locals, cookies, params }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'templates.manage');
	const item = await loadItem(locals.supabase, tenant.id, 'style', params.id);
	const version = await loadVersion(locals.supabase, item.id);
	if (!version) error(404);
	return new Response(version.body, {
		headers: { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'no-store' }
	});
};
