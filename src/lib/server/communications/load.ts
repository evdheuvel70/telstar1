import { error } from '@sveltejs/kit';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';
import {
	emptyDefinition,
	parseDefinition,
	type DataModelDefinition,
	type FieldDefinition
} from '#lib/data-models/definition.js';
import { cleanMapping, unmappedRequired } from '#lib/communications/mapping.js';
import { validateValues, valueText } from '#lib/communications/field-values.js';
import { checkContentValues, parseContentValues } from '#lib/communications/content-values.js';
import { parseAreas } from '#lib/content/areas.js';
import { libraryResolver } from '#lib/content/snippet-library.js';
import { snippetLibrary } from '#lib/server/content/load.js';
import { parseTemplateMeta } from '#lib/content/template-meta.js';

type Client = SupabaseClient<Database>;

const isId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);

/**
 * Templates users can start a communication from. There is no publish step yet, so a template
 * counts as published once it has content: not archived, and its latest version has HTML.
 */
export async function publishedTemplates(supabase: Client, tenantId: string) {
	const { data, error: err } = await supabase
		.from('content_items')
		.select(
			'id, name, description, folder_id, latest:content_versions!content_items_latest_version_fkey (body)'
		)
		.eq('tenant_id', tenantId)
		.eq('kind', 'template')
		.eq('archived', false)
		.order('name');
	if (err) error(500, err.message);
	return data
		.filter((t) => (t.latest?.body ?? '').trim() !== '')
		.map((t) => ({ id: t.id, name: t.name, description: t.description, folderId: t.folder_id }));
}

/** A template with the data model it links to (latest versions of both). */
export async function templateWithModel(supabase: Client, tenantId: string, templateId: string) {
	if (!isId(templateId)) return null;
	const { data: template, error: err } = await supabase
		.from('content_items')
		.select('id, name, latest:content_versions!content_items_latest_version_fkey (body, meta)')
		.eq('id', templateId)
		.eq('tenant_id', tenantId)
		.eq('kind', 'template')
		.maybeSingle();
	if (err) error(500, err.message);
	if (!template) return null;

	const meta = (template.latest?.meta ?? {}) as Record<string, unknown>;
	const modelId = isId(meta.dataModelId) ? meta.dataModelId : null;
	let model: {
		id: string;
		name: string;
		fields: FieldDefinition[];
		definition: DataModelDefinition;
	} | null = null;
	if (modelId) {
		const { data, error: modelErr } = await supabase
			.from('data_models')
			.select('id, name, latest:data_model_versions!data_models_latest_version_fkey (definition)')
			.eq('id', modelId)
			.maybeSingle();
		if (modelErr) error(500, modelErr.message);
		if (data) {
			const definition = parseDefinition(data.latest?.definition) ?? emptyDefinition();
			model = { id: data.id, name: data.name, fields: definition.fields, definition };
		}
	}
	return {
		id: template.id,
		name: template.name,
		model,
		/** Latest HTML and properties, for content areas and the preview. */
		body: template.latest?.body ?? '',
		meta: parseTemplateMeta(template.latest?.meta)
	};
}

/** Database (recipient) fields of a model, in display order. */
export const databaseFields = (fields: FieldDefinition[] | undefined) =>
	(fields ?? []).filter((f) => f.source === 'data');

/**
 * A communication with its template and data file. Used by the draft steps (draft or rejected)
 * and by the overview of submitted communications; RLS decides who can read it.
 */
export async function loadDraft(supabase: Client, tenantId: string, id: string) {
	if (!isId(id)) error(404);
	const { data: comm, error: err } = await supabase
		.from('communications')
		.select(
			'id, title, status, template_item_id, recipient_source, field_values, content_values, created_by, recipient_count, submitted_at, locked_versions, copied_from_id, created_at, updated_at'
		)
		.eq('id', id)
		.eq('tenant_id', tenantId)
		.maybeSingle();
	if (err) error(500, err.message);
	if (!comm) error(404);

	const template = await templateWithModel(supabase, tenantId, comm.template_item_id);
	if (!template) error(404);
	const fields = databaseFields(template.model?.fields);

	const { data: collection, error: collErr } = await supabase
		.from('data_collections')
		.select('id, name, columns, mapping, mapping_confirmed_at, source, row_count, created_at')
		.eq('communication_id', comm.id)
		.eq('is_temporary', true)
		.maybeSingle();
	if (collErr) error(500, collErr.message);

	const source = (collection?.source ?? {}) as Record<string, unknown>;
	const emptyCounts =
		source.emptyCounts && typeof source.emptyCounts === 'object'
			? (source.emptyCounts as Record<string, number>)
			: {};

	const mapping = collection ? cleanMapping(collection.mapping, fields, collection.columns) : {};
	const definition = template.model?.definition ?? emptyDefinition();
	const fieldValues = (
		comm.field_values && typeof comm.field_values === 'object' && !Array.isArray(comm.field_values)
			? comm.field_values
			: {}
	) as Record<string, unknown>;
	const savedText = Object.fromEntries(
		Object.entries(fieldValues).map(([k, v]) => [k, valueText(v)])
	);
	// Content areas count for "Fill in fields" done too. Labels are not needed, so any locale.
	const areas = parseAreas(template.body, 'en');
	const contentValues = parseContentValues(comm.content_values);
	const areasDone =
		areas.length === 0 ||
		Object.keys(
			checkContentValues(
				areas,
				contentValues,
				libraryResolver(await snippetLibrary(supabase, tenantId)),
				true
			)
		).length === 0;

	return {
		/** Which steps are complete. */
		progress: {
			needsData: fields.length > 0,
			hasFile: !!collection,
			mappingDone:
				!!collection?.mapping_confirmed_at && unmappedRequired(fields, mapping).length === 0,
			fieldsDone:
				areasDone &&
				Object.keys(validateValues(definition.fields, savedText, true).errors).length === 0
		},
		communication: {
			id: comm.id,
			title: comm.title,
			status: comm.status,
			createdAt: comm.created_at,
			updatedAt: comm.updated_at,
			createdBy: comm.created_by,
			recipientCount: comm.recipient_count,
			submittedAt: comm.submitted_at,
			copiedFromId: comm.copied_from_id,
			lockedVersions: (comm.locked_versions ?? null) as LockedVersions | null,
			editable: comm.status === 'draft' || comm.status === 'rejected'
		},
		template: { id: template.id, name: template.name },
		model: template.model ? { id: template.model.id, name: template.model.name } : null,
		/** Fields the data file must supply. Empty when the template needs no recipient data. */
		fields,
		/** The model's groups and fields; the user input fields make the Fill in fields form. */
		definition,
		fieldValues,
		/** Edits and choices in the template's content areas. */
		contentValues,
		dataFile: collection
			? {
					id: collection.id,
					fileName: typeof source.fileName === 'string' ? source.fileName : collection.name,
					columns: collection.columns,
					rowCount: collection.row_count,
					mapping,
					mappingConfirmed: collection.mapping_confirmed_at !== null,
					emptyCounts,
					uploadedAt: collection.created_at
				}
			: null
	};
}

type LockedRef = { itemId: string; versionId: string; versionNo: number };
/** Versions fixed at approval (or submission), see transition_communication(). */
export type LockedVersions = {
	resolvedAt: string;
	template?: LockedRef;
	style?: LockedRef;
	dataModel?: LockedRef;
};

export type Draft = Awaited<ReturnType<typeof loadDraft>>;

/** First rows of a collection, for previews. */
export async function previewRows(supabase: Client, collectionId: string, limit = 5) {
	const { data, error: err } = await supabase
		.from('collection_records')
		.select('data')
		.eq('collection_id', collectionId)
		.order('row_no')
		.limit(limit);
	if (err) error(500, err.message);
	return data.map((r) => (r.data ?? {}) as Record<string, string>);
}

/** Every step before Submit is complete. */
export const readyToSubmit = (d: Draft) =>
	d.progress.fieldsDone && (!d.progress.needsData || d.progress.mappingDone);
