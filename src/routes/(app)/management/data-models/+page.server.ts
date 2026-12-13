import { fail, redirect } from '@sveltejs/kit';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { createFolder, deleteFolder, moveFolder, renameFolder } from '#lib/server/folders.js';
import { templateCountsByModel } from '#lib/server/data-models/usage.js';
import { userNames } from '#lib/server/data-models/load.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, url }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');

	const [{ data: folders, error: foldersError }, { data: models, error: modelsError }] =
		await Promise.all([
			locals.supabase
				.from('folders')
				.select('id, parent_id, name, description')
				.eq('tenant_id', tenant.id)
				.eq('kind', 'data_model'),
			locals.supabase
				.from('data_models')
				.select(
					'id, name, description, folder_id, updated_at, latest:data_model_versions!data_models_latest_version_fkey (version_no, definition, created_by, created_at)'
				)
				.eq('tenant_id', tenant.id)
				.eq('archived', false)
				.order('name')
		]);
	if (foldersError) throw foldersError;
	if (modelsError) throw modelsError;

	const usage = await templateCountsByModel(
		locals.supabase,
		(models ?? []).map((m) => m.id)
	);
	const names = await userNames(
		locals.supabase,
		(models ?? []).map((m) => m.latest?.created_by ?? null)
	);

	const rows = (models ?? []).map((m) => {
		const def = m.latest?.definition as { fields?: unknown[] } | undefined;
		return {
			id: m.id,
			name: m.name,
			description: m.description,
			folderId: m.folder_id,
			fieldCount: Array.isArray(def?.fields) ? def.fields.length : 0,
			versionNo: m.latest?.version_no ?? null,
			savedAt: m.latest?.created_at ?? m.updated_at,
			savedBy: m.latest?.created_by ? (names[m.latest.created_by] ?? null) : null,
			templateCount: usage[m.id] ?? 0
		};
	});

	const folderParam = url.searchParams.get('folder');
	const currentFolderId = (folders ?? []).some((f) => f.id === folderParam) ? folderParam : null;

	return { folders: folders ?? [], models: rows, currentFolderId };
};

function str(form: FormData, key: string) {
	const v = form.get(key);
	return typeof v === 'string' ? v.trim() : '';
}

export const actions = {
	createFolder: async ({ locals, cookies, request }) => {
		const { tenant, user } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
		return createFolder(
			locals.supabase,
			tenant.id,
			user.id,
			'data_model',
			await request.formData()
		);
	},
	renameFolder: async ({ locals, cookies, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
		return renameFolder(locals.supabase, tenant.id, await request.formData());
	},
	moveFolder: async ({ locals, cookies, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
		return moveFolder(locals.supabase, tenant.id, await request.formData());
	},
	deleteFolder: async ({ locals, cookies, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
		return deleteFolder(locals.supabase, tenant.id, await request.formData());
	},
	createModel: async ({ locals, cookies, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
		const form = await request.formData();
		const name = str(form, 'name');
		const description = str(form, 'description');
		const folderId = str(form, 'folderId') || null;
		if (!name) return fail(400, { action: 'model' as const, error: 'model_name_missing', name });

		const { data: id, error } = await locals.supabase.rpc('create_data_model', {
			p_tenant_id: tenant.id,
			p_name: name,
			p_description: description,
			p_folder_id: folderId
		});
		if (error) {
			return fail(400, {
				action: 'model' as const,
				error: error.code === '23505' ? 'model_name_taken' : 'unexpected',
				name,
				detail: error.message
			});
		}
		redirect(303, `/management/data-models/${id}`);
	}
} satisfies Actions;
