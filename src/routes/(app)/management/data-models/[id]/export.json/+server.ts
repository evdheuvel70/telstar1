import { error } from '@sveltejs/kit';
import { DATA_MODEL_EXPORT_FORMAT } from '#lib/data-models/export.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadModel, loadVersion } from '#lib/server/data-models/load.js';
import type { RequestHandler } from './$types';

/** The latest (or ?version=N) version of a data model as a JSON file, for Import JSON. */
export const GET: RequestHandler = async ({ locals, cookies, params, url }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
	const model = await loadModel(locals.supabase, tenant.id, params.id);
	const versionParam = Number(url.searchParams.get('version'));
	const version = await loadVersion(locals.supabase, model.id, versionParam || undefined);
	if (!version) error(404);

	const body = {
		format: DATA_MODEL_EXPORT_FORMAT,
		formatVersion: 1,
		name: model.name,
		description: model.description ?? '',
		versionNo: version.version_no,
		exportedAt: new Date().toISOString(),
		definition: version.definition
	};
	const slug =
		model.name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '') || 'data-model';
	return new Response(JSON.stringify(body, null, '\t') + '\n', {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'content-disposition': `attachment; filename="${slug}-v${version.version_no}.json"`,
			'cache-control': 'no-store'
		}
	});
};
