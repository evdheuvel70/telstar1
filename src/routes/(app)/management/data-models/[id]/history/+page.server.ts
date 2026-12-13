import { error, fail, redirect } from '@sveltejs/kit';
import { parseDefinition } from '#lib/data-models/definition.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadModel, loadVersion, userNames } from '#lib/server/data-models/load.js';
import type { Json } from '#lib/database.types.js';
import { restoredSummary } from '#lib/versioning/summary.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, params }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
	const model = await loadModel(locals.supabase, tenant.id, params.id);

	const [{ data: versions, error: err }, folders] = await Promise.all([
		locals.supabase
			.from('data_model_versions')
			.select('version_no, definition, comment, change_summary, created_by, created_at')
			.eq('model_id', model.id)
			.order('version_no', { ascending: false }),
		locals.supabase
			.from('folders')
			.select('id, parent_id, name')
			.eq('tenant_id', tenant.id)
			.eq('kind', 'data_model')
	]);
	if (err) error(500, err.message);
	if (folders.error) error(500, folders.error.message);

	const names = await userNames(
		locals.supabase,
		versions.map((v) => v.created_by)
	);
	return {
		model: { id: model.id, name: model.name, folderId: model.folder_id },
		folders: folders.data,
		versions: versions.map((v) => ({
			versionNo: v.version_no,
			changeSummary: v.change_summary,
			comment: v.comment,
			createdAt: v.created_at,
			createdBy: v.created_by ? (names[v.created_by] ?? null) : null,
			count: parseDefinition(v.definition)?.fields.length ?? 0
		}))
	};
};

export const actions = {
	/** Save an older version's contents as a new version. History is never rewritten. */
	restore: async ({ locals, cookies, params, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
		const model = await loadModel(locals.supabase, tenant.id, params.id);
		const form = await request.formData();
		const versionNo = Number(form.get('versionNo'));
		const [source, latest] = await Promise.all([
			loadVersion(locals.supabase, model.id, versionNo),
			loadVersion(locals.supabase, model.id)
		]);
		if (!source || !latest) return fail(404, { error: 'unexpected' });

		const { error: err } = await locals.supabase.rpc('save_data_model_version', {
			p_model_id: model.id,
			p_definition: source.definition as unknown as Json,
			p_base_version_no: latest.version_no,
			p_change_summary: restoredSummary(versionNo) as unknown as Json
		});
		if (err)
			return fail(400, {
				error: err.code === '40001' ? 'conflict' : 'unexpected',
				detail: err.message
			});
		redirect(303, `/management/data-models/${model.id}`);
	}
} satisfies Actions;
