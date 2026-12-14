import { error } from '@sveltejs/kit';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ContentKind } from '#lib/content/kinds.js';
import type { Database } from '#lib/database.types.js';
import { parseTemplateMeta } from '#lib/content/template-meta.js';
import { folderPath } from '#lib/folders.js';
import type { SampleField } from '#lib/content/sample-data.js';
import { parseDefinition } from '#lib/data-models/definition.js';
import type { SnippetInfo, SnippetLibrary } from '#lib/content/snippet-library.js';

type Client = SupabaseClient<Database>;

export async function loadItem(supabase: Client, tenantId: string, kind: ContentKind, id: string) {
	if (!/^[0-9a-f-]{36}$/i.test(id)) error(404);
	const { data: item, error: err } = await supabase
		.from('content_items')
		.select('id, kind, name, description, folder_id, latest_version_id, created_at, updated_at')
		.eq('id', id)
		.eq('tenant_id', tenantId)
		.eq('kind', kind)
		.maybeSingle();
	if (err) error(500, err.message);
	if (!item) error(404);
	return item;
}

/** One version, or the latest when `versionNo` is left out. */
export async function loadVersion(supabase: Client, itemId: string, versionNo?: number) {
	let query = supabase
		.from('content_versions')
		.select('id, version_no, body, meta, comment, change_summary, created_by, created_at')
		.eq('item_id', itemId);
	query =
		versionNo === undefined
			? query.order('version_no', { ascending: false }).limit(1)
			: query.eq('version_no', versionNo);
	const { data, error: err } = await query.maybeSingle();
	if (err) error(500, err.message);
	return data;
}

export async function loadFolders(supabase: Client, tenantId: string, kind: ContentKind) {
	const { data, error: err } = await supabase
		.from('folders')
		.select('id, parent_id, name, description')
		.eq('tenant_id', tenantId)
		.eq('kind', kind);
	if (err) error(500, err.message);
	return data;
}

/** Templates with their latest version, for usage checks (styles, data models). */
export async function latestTemplates(supabase: Client, tenantId?: string) {
	let query = supabase
		.from('content_items')
		.select('id, name, latest:content_versions!content_items_latest_version_fkey (body, meta)')
		.eq('kind', 'template');
	if (tenantId) query = query.eq('tenant_id', tenantId);
	const { data, error: err } = await query;
	if (err) error(500, err.message);
	return data.map((t) => ({
		id: t.id,
		name: t.name,
		body: t.latest?.body ?? '',
		meta: parseTemplateMeta(t.latest?.meta)
	}));
}

/** Items of a section as picker options, labelled with their folder path, e.g. "Brand A / Letter". */
export async function itemOptions(
	supabase: Client,
	tenantId: string,
	table: 'content_items' | 'data_models',
	folderKind: 'style' | 'data_model'
) {
	const base =
		table === 'content_items'
			? supabase
					.from('content_items')
					.select('id, name, folder_id')
					.eq('tenant_id', tenantId)
					.eq('kind', 'style')
			: supabase.from('data_models').select('id, name, folder_id').eq('tenant_id', tenantId);
	const [{ data: rows, error: err }, folders] = await Promise.all([
		base.eq('archived', false),
		supabase
			.from('folders')
			.select('id, parent_id, name')
			.eq('tenant_id', tenantId)
			.eq('kind', folderKind)
	]);
	if (err) error(500, err.message);
	if (folders.error) error(500, folders.error.message);
	return rows
		.map((r) => ({
			id: r.id,
			label: [...folderPath(folders.data, r.folder_id).map((f) => f.name), r.name].join(' / ')
		}))
		.sort((a, b) => a.label.localeCompare(b.label));
}

/** The fields of every data model (latest version), for the template's Sample data tab. */
export async function dataModelSampleFields(supabase: Client, tenantId: string) {
	const { data, error: err } = await supabase
		.from('data_models')
		.select('id, latest:data_model_versions!data_models_latest_version_fkey (definition)')
		.eq('tenant_id', tenantId)
		.eq('archived', false);
	if (err) error(500, err.message);
	return Object.fromEntries(
		data.map((dm) => [
			dm.id,
			(parseDefinition(dm.latest?.definition)?.fields ?? []).map((f): SampleField => ({
				name: f.name,
				type: f.type,
				source: f.source,
				required: f.required,
				options: f.options?.map((o) => o.value)
			}))
		])
	);
}

/**
 * Snippets for content areas (see snippet-library.ts): all snippets with their latest text, and
 * the texts of the versions that `pinned` asks for.
 */
export async function snippetLibrary(
	supabase: Client,
	tenantId: string,
	pinned: { id: string; version: number }[] = []
): Promise<SnippetLibrary> {
	const [{ data: rows, error: err }, folders] = await Promise.all([
		supabase
			.from('content_items')
			.select(
				'id, name, description, folder_id, latest:content_versions!content_items_latest_version_fkey (version_no, body)'
			)
			.eq('tenant_id', tenantId)
			.eq('kind', 'snippet')
			.eq('archived', false),
		supabase
			.from('folders')
			.select('id, parent_id, name')
			.eq('tenant_id', tenantId)
			.eq('kind', 'snippet')
	]);
	if (err) error(500, err.message);
	if (folders.error) error(500, folders.error.message);
	const path = (folderId: string | null) => folderPath(folders.data, folderId).map((f) => f.name);

	const snippets: SnippetInfo[] = rows
		.map((r) => ({
			id: r.id,
			name: r.name,
			label: [...path(r.folder_id), r.name].join(' / '),
			description: r.description,
			folderId: r.folder_id,
			versionNo: r.latest?.version_no ?? 0,
			body: r.latest?.body ?? '',
			pinned: {}
		}))
		.sort((a, b) => a.label.localeCompare(b.label));

	const byId = new Map(snippets.map((s) => [s.id, s]));
	const wanted = pinned.filter(
		(p, i) =>
			byId.has(p.id) &&
			p.version !== byId.get(p.id)!.versionNo &&
			pinned.findIndex((q) => q.id === p.id && q.version === p.version) === i
	);
	await Promise.all(
		wanted.map(async (p) => {
			const v = await loadVersion(supabase, p.id, p.version);
			if (v) byId.get(p.id)!.pinned[String(p.version)] = v.body;
		})
	);

	return {
		snippets,
		folders: folders.data
			.map((f) => ({ id: f.id, label: [...path(f.id)].join(' / ') }))
			.sort((a, b) => a.label.localeCompare(b.label))
	};
}
