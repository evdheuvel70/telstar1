import { error, fail, redirect } from '@sveltejs/kit';
import { droppedFieldNames } from '#lib/data-models/compare.js';
import { parseDefinition, sortFields, validateDefinition } from '#lib/data-models/definition.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadModel, loadVersion, userNames } from '#lib/server/data-models/load.js';
import { templatesUsingModel } from '#lib/server/data-models/usage.js';
import { summaryForSave } from '#lib/server/versioning.js';
import type { Json } from '#lib/database.types.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, params }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
	const model = await loadModel(locals.supabase, tenant.id, params.id);

	const [version, folders, usage] = await Promise.all([
		loadVersion(locals.supabase, model.id),
		locals.supabase
			.from('folders')
			.select('id, parent_id, name')
			.eq('tenant_id', tenant.id)
			.eq('kind', 'data_model'),
		templatesUsingModel(locals.supabase, model.id)
	]);
	if (!version) error(500, 'Data model has no versions');
	if (folders.error) error(500, folders.error.message);
	const names = await userNames(locals.supabase, [version.created_by]);

	return {
		model,
		version: {
			versionNo: version.version_no,
			definition: version.definition,
			createdAt: version.created_at,
			createdBy: version.created_by ? (names[version.created_by] ?? null) : null
		},
		folders: folders.data,
		usage,
		defaultLocale: tenant.defaultLocale
	};
};

function str(form: FormData, key: string) {
	const v = form.get(key);
	return typeof v === 'string' ? v.trim() : '';
}

export const actions = {
	/** Save the editor contents as a new version. */
	save: async ({ locals, cookies, params, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
		const model = await loadModel(locals.supabase, tenant.id, params.id);
		const form = await request.formData();

		let raw: unknown;
		try {
			raw = JSON.parse(str(form, 'definition'));
		} catch {
			return fail(400, { action: 'save' as const, error: 'invalid_definition' });
		}
		const parsed = parseDefinition(raw);
		if (!parsed) return fail(400, { action: 'save' as const, error: 'invalid_definition' });
		const definition = sortFields(parsed);
		const issues = validateDefinition(definition, tenant.defaultLocale);
		if (issues.length) {
			return fail(400, { action: 'save' as const, error: 'invalid_definition', issues });
		}

		const baseVersionNo = Number(str(form, 'baseVersionNo'));
		const latest = await loadVersion(locals.supabase, model.id);

		// Removing or renaming a field that a template uses needs explicit confirmation.
		if (latest && form.get('confirmDropped') !== '1') {
			const used = new Set(
				(await templatesUsingModel(locals.supabase, model.id)).flatMap((u) =>
					u.fieldNames.map((n) => n.toLowerCase())
				)
			);
			const dropped = droppedFieldNames(latest.definition, definition).filter((n) =>
				used.has(n.toLowerCase())
			);
			if (dropped.length) {
				return fail(409, { action: 'save' as const, error: 'in_use', dropped });
			}
		}

		// What changed since the latest version (the one the editor started from; if someone else
		// saved meanwhile, the save below is refused as a conflict anyway).
		const changeSummary = summaryForSave(
			'data_model',
			latest ? sortFields(latest.definition) : null,
			definition,
			{ defaultLocale: tenant.defaultLocale }
		);

		const { data, error: err } = await locals.supabase.rpc('save_data_model_version', {
			p_model_id: model.id,
			p_definition: definition as unknown as Json,
			p_base_version_no: baseVersionNo,
			p_change_summary: changeSummary,
			// Only set when the save follows a JSON import ("Imported from <file>").
			p_comment: str(form, 'comment').slice(0, 1000)
		});
		if (err) {
			if (err.code === '40001') return fail(409, { action: 'save' as const, error: 'conflict' });
			return fail(400, { action: 'save' as const, error: 'unexpected', detail: err.message });
		}
		return { action: 'save' as const, savedVersionNo: data.version_no };
	},

	/** Name, description and folder. Not versioned. */
	details: async ({ locals, cookies, params, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
		const model = await loadModel(locals.supabase, tenant.id, params.id);
		const form = await request.formData();
		const name = str(form, 'name');
		if (!name) return fail(400, { action: 'details' as const, error: 'model_name_missing' });

		const { error: err } = await locals.supabase
			.from('data_models')
			.update({
				name,
				description: str(form, 'description'),
				folder_id: str(form, 'folderId') || null
			})
			.eq('id', model.id);
		if (err) {
			return fail(400, {
				action: 'details' as const,
				error: err.code === '23505' ? 'model_name_taken' : 'unexpected',
				detail: err.message
			});
		}
		return { action: 'details' as const };
	},

	/** Move to another folder (or the root). Not versioned. */
	move: async ({ locals, cookies, params, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
		const model = await loadModel(locals.supabase, tenant.id, params.id);
		const form = await request.formData();
		const { error: err } = await locals.supabase
			.from('data_models')
			.update({ folder_id: str(form, 'folderId') || null })
			.eq('id', model.id);
		if (err) {
			return fail(400, {
				action: 'move' as const,
				error: err.code === '23505' ? 'model_name_taken' : 'unexpected',
				detail: err.message
			});
		}
		return { action: 'move' as const };
	},

	delete: async ({ locals, cookies, params }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'data_models.manage');
		const model = await loadModel(locals.supabase, tenant.id, params.id);
		if ((await templatesUsingModel(locals.supabase, model.id)).length) {
			return fail(409, { action: 'delete' as const, error: 'in_use' });
		}
		const { error: err } = await locals.supabase.from('data_models').delete().eq('id', model.id);
		if (err)
			return fail(400, { action: 'delete' as const, error: 'unexpected', detail: err.message });
		redirect(
			303,
			model.folder_id
				? `/management/data-models?folder=${model.folder_id}`
				: '/management/data-models'
		);
	}
} satisfies Actions;
