import { error, json } from '@sveltejs/kit';
import { applyMapping } from '#lib/communications/mapping.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadDraft } from '#lib/server/communications/load.js';
import type { RequestHandler } from './$types';

/**
 * One recipient of the draft's data file, with the mapping applied, for the record browser under
 * the Fill in fields preview. `?n=` counts from 0, in file order.
 */
export const GET: RequestHandler = async ({ locals, cookies, params, url }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
	const draft = await loadDraft(locals.supabase, tenant.id, params.id);
	if (!draft.dataFile) error(404);
	const n = Number(url.searchParams.get('n'));
	if (!Number.isInteger(n) || n < 0 || n >= draft.dataFile.rowCount) error(404);

	const { data, error: err } = await locals.supabase
		.from('collection_records')
		.select('data')
		.eq('collection_id', draft.dataFile.id)
		.order('row_no')
		.range(n, n);
	if (err) error(500, err.message);
	const row = (data[0]?.data ?? null) as Record<string, string> | null;
	if (!row) error(404);
	return json(applyMapping(row, draft.dataFile.mapping), {
		headers: { 'cache-control': 'no-store' }
	});
};
