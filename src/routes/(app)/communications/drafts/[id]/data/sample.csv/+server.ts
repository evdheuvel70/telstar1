import { error } from '@sveltejs/kit';
import { sampleCsvDelimiter, sampleCsvResponse } from '#lib/data-models/sample-csv.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadDraft } from '#lib/server/communications/load.js';
import type { RequestHandler } from './$types';

/**
 * Sample CSV for the Upload data file step: the database fields of the data model the draft's
 * template uses, as headers, with two example rows. Same file as the data model editor's
 * Download sample data, but only needs the right to create communications.
 */
export const GET: RequestHandler = async ({ locals, cookies, params, url }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
	const draft = await loadDraft(locals.supabase, tenant.id, params.id);
	if (!draft.model || draft.fields.length === 0) error(404);

	return sampleCsvResponse(
		draft.definition,
		draft.model.name,
		'data',
		sampleCsvDelimiter(url.searchParams.get('delimiter'))
	);
};
