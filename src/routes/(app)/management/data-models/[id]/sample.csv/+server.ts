import { error } from '@sveltejs/kit';
import { sampleCsv } from '#lib/data-models/sample-csv.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadModel, loadVersion } from '#lib/server/data-models/load.js';
import type { RequestHandler } from './$types';

/** Sample CSV with the recipient fields of the latest (or ?version=N) version. */
export const GET: RequestHandler = async ({ locals, cookies, params, url }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
	const model = await loadModel(locals.supabase, tenant.id, params.id);
	const versionParam = Number(url.searchParams.get('version'));
	const version = await loadVersion(locals.supabase, model.id, versionParam || undefined);
	if (!version) error(404);

	const delimiter = url.searchParams.get('delimiter') === 'semicolon' ? ';' : ',';
	const slug =
		model.name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '') || 'data-model';
	return new Response(sampleCsv(version.definition, delimiter), {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="${slug}-v${version.version_no}-sample.csv"`,
			'cache-control': 'no-store'
		}
	});
};
