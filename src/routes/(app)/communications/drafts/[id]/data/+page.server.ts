import { error, fail, redirect } from '@sveltejs/kit';
import {
	CSV_MAX_BYTES,
	CSV_MAX_COLUMNS,
	CSV_MAX_ROWS,
	decodeCsv,
	emptyCounts,
	parseCsv
} from '#lib/communications/csv.js';
import { autoMap, cleanMapping } from '#lib/communications/mapping.js';
import type { Json } from '#lib/database.types.js';
import { communicationPaths } from '#lib/paths.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadDraft } from '#lib/server/communications/load.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, params }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
	const draft = await loadDraft(locals.supabase, tenant.id, params.id);
	// Templates without database fields have no data file step.
	if (draft.fields.length === 0 || !draft.communication.editable) {
		redirect(303, communicationPaths.draft(draft.communication.id));
	}
	return {
		...draft,
		defaultLocale: tenant.defaultLocale,
		limits: { mb: CSV_MAX_BYTES / 1024 / 1024, rows: CSV_MAX_ROWS, columns: CSV_MAX_COLUMNS }
	};
};

export const actions = {
	/** Parse the CSV and store it as the draft's temporary data collection. */
	upload: async ({ locals, cookies, params, request }) => {
		const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
		const draft = await loadDraft(locals.supabase, tenant.id, params.id);
		if (!draft.communication.editable) return fail(409, { error: 'not_editable' as const });

		const file = (await request.formData()).get('file');
		if (!(file instanceof File) || file.size === 0) return fail(400, { error: 'missing' as const });
		if (file.size > CSV_MAX_BYTES) return fail(400, { error: 'too_large' as const });

		const parsed = parseCsv(decodeCsv(await file.arrayBuffer()));
		if (!parsed.ok) return fail(400, { error: parsed.error });
		const { csv } = parsed;

		// Suggest a mapping by name; keep choices from an earlier upload whose columns still exist.
		const mapping = {
			...autoMap(draft.fields, csv.columns),
			...cleanMapping(draft.dataFile?.mapping, draft.fields, csv.columns)
		};
		const fileName = file.name.slice(0, 200) || 'data.csv';

		const { error: err } = await locals.supabase.rpc('upload_communication_data', {
			p_communication_id: draft.communication.id,
			p_name: fileName,
			p_columns: csv.columns,
			p_rows: csv.rows as Json,
			p_source: { type: 'csv', fileName, delimiter: csv.delimiter, emptyCounts: emptyCounts(csv) },
			p_mapping: mapping
		});
		if (err) error(500, err.message);

		redirect(303, communicationPaths.mapping(draft.communication.id));
	}
} satisfies Actions;
