import { error, fail, redirect } from '@sveltejs/kit';
import {
	checkContentValues,
	normaliseContentValues,
	type AreaValueError
} from '#lib/communications/content-values.js';
import { readFormValues, validateValues } from '#lib/communications/field-values.js';
import { applyMapping } from '#lib/communications/mapping.js';
import { parseAreas } from '#lib/content/areas.js';
import { combineCss } from '#lib/content/template-meta.js';
import { libraryResolver } from '#lib/content/snippet-library.js';
import { communicationPaths } from '#lib/paths.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadDraft, previewRows, templateWithModel } from '#lib/server/communications/load.js';
import { loadItem, loadVersion, snippetLibrary } from '#lib/server/content/load.js';
import type { Actions, PageServerLoad, RequestEvent } from './$types';

export const load: PageServerLoad = async ({ locals, cookies, params }) => {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
	const draft = await loadDraft(locals.supabase, tenant.id, params.id);
	if (!draft.communication.editable)
		redirect(303, communicationPaths.draft(draft.communication.id));

	// Everything the live preview needs: the template, its stylesheet, the snippets of its
	// content areas and the first recipient (the record navigator comes later).
	const template = (await templateWithModel(locals.supabase, tenant.id, draft.template.id))!;
	const [library, styleCss, firstRows] = await Promise.all([
		snippetLibrary(locals.supabase, tenant.id),
		template.meta.styleId ? styleBody(locals, tenant.id, template.meta.styleId) : '',
		draft.dataFile ? previewRows(locals.supabase, draft.dataFile.id, 1) : []
	]);
	const recipient =
		firstRows[0] && draft.dataFile ? applyMapping(firstRows[0], draft.dataFile.mapping) : null;

	return {
		...draft,
		defaultLocale: tenant.defaultLocale,
		preview: {
			body: template.body,
			// Linked stylesheet first, then the template's own CSS (as in the template editor).
			css: combineCss({ linked: styleCss, template: template.meta.css }),
			library,
			recipient,
			recipientCount: draft.dataFile?.rowCount ?? 0
		}
	};
};

async function styleBody(locals: App.Locals, tenantId: string, styleId: string) {
	try {
		const item = await loadItem(locals.supabase, tenantId, 'style', styleId);
		return (await loadVersion(locals.supabase, item.id))?.body ?? '';
	} catch {
		return ''; // A missing stylesheet only affects the preview.
	}
}

/**
 * Save draft: store what is filled in (filled-in values must be valid, required ones may be
 * empty). Continue: everything must be valid, then go to the Submit step. The content areas are
 * sent as JSON in `contentValues`.
 */
async function save({ locals, cookies, params, request }: RequestEvent, requireAll: boolean) {
	const { tenant } = await requireTenantPrivilege(locals, cookies, 'communications.create');
	const draft = await loadDraft(locals.supabase, tenant.id, params.id);
	if (!draft.communication.editable) return fail(409, { error: 'not_editable' as const });

	const formData = await request.formData();
	const raw = readFormValues(draft.definition.fields, formData);
	const { values, errors } = validateValues(draft.definition.fields, raw, requireAll);

	const template = (await templateWithModel(locals.supabase, tenant.id, draft.template.id))!;
	const areas = parseAreas(template.body, tenant.defaultLocale);
	let contentValues = draft.contentValues;
	let areaErrors: Record<string, AreaValueError> = {};
	if (areas.length) {
		const library = await snippetLibrary(locals.supabase, tenant.id);
		const resolver = libraryResolver(library);
		const text = formData.get('contentValues');
		let submitted: unknown;
		try {
			submitted = JSON.parse(typeof text === 'string' ? text : '{}');
		} catch {
			return fail(400, { error: 'invalid' as const, errors, raw, areaErrors });
		}
		contentValues = normaliseContentValues(
			areas,
			submitted,
			resolver,
			(id) => library.snippets.find((s) => s.id === id)?.versionNo ?? null
		);
		areaErrors = checkContentValues(areas, contentValues, resolver, requireAll);
	}

	if (Object.keys(errors).length || Object.keys(areaErrors).length) {
		return fail(400, { error: 'invalid' as const, errors, raw, areaErrors });
	}

	const { error: err } = await locals.supabase
		.from('communications')
		.update({ field_values: values, content_values: contentValues })
		.eq('id', draft.communication.id);
	if (err) error(500, err.message);

	if (requireAll) redirect(303, communicationPaths.submit(draft.communication.id));
	return { saved: true };
}

export const actions = {
	save: (event) => save(event, false),
	continue: (event) => save(event, true)
} satisfies Actions;
