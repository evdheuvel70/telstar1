import { error } from '@sveltejs/kit';
import { compareDefinitions } from '#lib/data-models/compare.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadModel, loadVersion, userNames } from '#lib/server/data-models/load.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, params, url }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
	const model = await loadModel(locals.supabase, tenant.id, params.id);

	const latest = await loadVersion(locals.supabase, model.id);
	if (!latest) error(404);
	const toNo = Number(url.searchParams.get('to')) || latest.version_no;
	const fromNo = Number(url.searchParams.get('from')) || Math.max(1, toNo - 1);

	const [from, to, folders] = await Promise.all([
		loadVersion(locals.supabase, model.id, fromNo),
		loadVersion(locals.supabase, model.id, toNo),
		locals.supabase
			.from('folders')
			.select('id, parent_id, name')
			.eq('tenant_id', tenant.id)
			.eq('kind', 'data_model')
	]);
	if (!from || !to) error(404);
	if (folders.error) error(500, folders.error.message);
	const names = await userNames(locals.supabase, [from.created_by, to.created_by]);
	const describe = (v: NonNullable<typeof from>) => ({
		versionNo: v.version_no,
		note: v.comment,
		createdAt: v.created_at,
		createdBy: v.created_by ? (names[v.created_by] ?? null) : null,
		definition: v.definition
	});

	return {
		model: { id: model.id, name: model.name, folderId: model.folder_id },
		folders: folders.data,
		latestNo: latest.version_no,
		from: describe(from),
		to: describe(to),
		diff: compareDefinitions(from.definition, to.definition),
		defaultLocale: tenant.defaultLocale
	};
};
