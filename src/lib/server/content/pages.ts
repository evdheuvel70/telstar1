import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { contentKinds, contentPaths, type ContentKind } from '#lib/content/kinds.js';
import { lineCount } from '#lib/content/messages.js';
import { diffLines } from '#lib/content/diff.js';
import { MAX_TEMPLATE_CSS_BYTES, parseTemplateMeta } from '#lib/content/template-meta.js';
import type { Json } from '#lib/database.types.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { userNames } from '#lib/server/data-models/load.js';
import { createFolder, deleteFolder, moveFolder, renameFolder } from '#lib/server/folders.js';
import { summaryForSave } from '#lib/server/versioning.js';
import { restoredSummary } from '#lib/versioning/summary.js';
import {
	dataModelSampleFields,
	itemOptions,
	latestTemplates,
	loadFolders,
	loadItem,
	loadVersion,
	snippetLibrary
} from './load.js';
import { checkAreas, ensureAreaIds, parseAreas } from '#lib/content/areas.js';
import { MAX_SAMPLE_BYTES } from '#lib/content/sample-data.js';
import { mediaPdfs } from '#lib/server/page-backgrounds.js';

/**
 * Server side of the template, style and snippet pages. Each route file passes its kind, e.g.
 * `export const load: PageServerLoad = (e) => listLoad('template', e);`.
 */

type Event = Pick<RequestEvent, 'locals' | 'cookies' | 'url' | 'params' | 'request'>;
type LoadEvent = Omit<Event, 'request'>;

/** Content larger than this is refused (the database allows 2 MB of text). */
const MAX_BODY = 2_000_000;

function str(form: FormData, key: string) {
	const v = form.get(key);
	return typeof v === 'string' ? v.trim() : '';
}

const context = (kind: ContentKind, e: LoadEvent) =>
	requireTenantPrivilege(e.locals, e.cookies, contentKinds[kind].privilege);

function nameError(action: string, err: { code?: string; message: string }) {
	return fail(400, {
		action,
		error: err.code === '23505' ? 'name_taken' : 'unexpected',
		detail: err.message
	});
}

// ------------------------------------------------------------------------ list

export async function listLoad(kind: ContentKind, e: LoadEvent) {
	const { tenant } = await context(kind, e);
	const [folders, { data: items, error: err }] = await Promise.all([
		loadFolders(e.locals.supabase, tenant.id, kind),
		e.locals.supabase
			.from('content_items')
			.select(
				'id, name, description, folder_id, updated_at, latest:content_versions!content_items_latest_version_fkey (version_no, created_by, created_at)'
			)
			.eq('tenant_id', tenant.id)
			.eq('kind', kind)
			.eq('archived', false)
			.order('name')
	]);
	if (err) error(500, err.message);

	const names = await userNames(
		e.locals.supabase,
		items.map((i) => i.latest?.created_by ?? null)
	);
	const folderParam = e.url.searchParams.get('folder');
	return {
		folders,
		items: items.map((i) => ({
			id: i.id,
			name: i.name,
			description: i.description,
			folderId: i.folder_id,
			versionNo: i.latest?.version_no ?? null,
			savedAt: i.latest?.created_at ?? i.updated_at,
			savedBy: i.latest?.created_by ? (names[i.latest.created_by] ?? null) : null
		})),
		currentFolderId: folders.some((f) => f.id === folderParam) ? folderParam : null
	};
}

export function listActions(kind: ContentKind) {
	return {
		createFolder: async (e: Event) => {
			const { tenant, user } = await context(kind, e);
			return createFolder(e.locals.supabase, tenant.id, user.id, kind, await e.request.formData());
		},
		renameFolder: async (e: Event) => {
			const { tenant } = await context(kind, e);
			return renameFolder(e.locals.supabase, tenant.id, await e.request.formData());
		},
		moveFolder: async (e: Event) => {
			const { tenant } = await context(kind, e);
			return moveFolder(e.locals.supabase, tenant.id, await e.request.formData());
		},
		deleteFolder: async (e: Event) => {
			const { tenant } = await context(kind, e);
			return deleteFolder(e.locals.supabase, tenant.id, await e.request.formData());
		},
		createItem: async (e: Event) => {
			const { tenant } = await context(kind, e);
			const form = await e.request.formData();
			const name = str(form, 'name');
			if (!name) return fail(400, { action: 'create', error: 'name_missing', detail: '' });

			const { data: id, error: err } = await e.locals.supabase.rpc('create_content_item', {
				p_tenant_id: tenant.id,
				p_kind: kind,
				p_name: name,
				p_description: str(form, 'description').slice(0, 2000),
				p_folder_id: str(form, 'folderId') || null
			});
			if (err) return nameError('create', err);
			redirect(303, contentPaths(kind).editor(id));
		}
	};
}

// ---------------------------------------------------------------------- editor

export async function editorLoad(kind: ContentKind, e: LoadEvent) {
	const { tenant } = await context(kind, e);
	const item = await loadItem(e.locals.supabase, tenant.id, kind, e.params.id ?? '');
	const isTemplate = kind === 'template';
	const [version, folders, styles, dataModels, modelFields, backgroundPdfs] = await Promise.all([
		loadVersion(e.locals.supabase, item.id),
		loadFolders(e.locals.supabase, tenant.id, kind),
		isTemplate ? itemOptions(e.locals.supabase, tenant.id, 'content_items', 'style') : [],
		isTemplate ? itemOptions(e.locals.supabase, tenant.id, 'data_models', 'data_model') : [],
		isTemplate ? dataModelSampleFields(e.locals.supabase, tenant.id) : {},
		isTemplate ? mediaPdfs(e.locals.supabase, tenant.id) : []
	]);
	if (!version) error(500, 'This item has no versions');
	// Snippets for the content areas, with the texts of the versions the template pins.
	const snippets = isTemplate
		? await snippetLibrary(e.locals.supabase, tenant.id, pinnedSnippets(version.body, tenant))
		: null;
	return {
		// Template properties; null for styles and snippets.
		template:
			isTemplate && snippets
				? {
						meta: parseTemplateMeta(version.meta),
						styles,
						dataModels,
						modelFields,
						snippets,
						/** Media library PDFs, to check page backgrounds in the template styles. */
						mediaPdfs: backgroundPdfs,
						defaultLocale: tenant.defaultLocale
					}
				: null,
		item: {
			id: item.id,
			name: item.name,
			description: item.description,
			folderId: item.folder_id
		},
		version: {
			versionNo: version.version_no,
			body: version.body,
			createdAt: version.created_at
		},
		folders
	};
}

export function editorActions(kind: ContentKind) {
	return {
		/** Save the content as a new version. */
		save: async (e: Event) => {
			const { tenant } = await context(kind, e);
			const item = await loadItem(e.locals.supabase, tenant.id, kind, e.params.id ?? '');
			const form = await e.request.formData();
			const raw = form.get('body');
			// Not trimmed: whitespace in code is the author's.
			let body = typeof raw === 'string' ? raw.replace(/\r\n/g, '\n') : '';
			if (body.length > MAX_BODY) return fail(400, { action: 'save', error: 'too_large' });

			let meta: Json = {};
			if (kind === 'template') {
				try {
					const parsed = parseTemplateMeta(JSON.parse(str(form, 'meta') || '{}'));
					parsed.css = parsed.css.replace(/\r\n/g, '\n');
					if (new Blob([parsed.css]).size > MAX_TEMPLATE_CSS_BYTES) {
						return fail(400, { action: 'save', error: 'css_too_large' });
					}
					meta = parsed as unknown as Json;
				} catch {
					return fail(400, { action: 'save', error: 'unexpected', detail: 'Invalid properties' });
				}
				const sample = (meta as { sampleData?: unknown }).sampleData;
				if (sample && JSON.stringify(sample).length > MAX_SAMPLE_BYTES) {
					return fail(400, { action: 'save', error: 'sample_too_large' });
				}
				// Content areas: every area keeps a stable id; problems block saving.
				body = ensureAreaIds(body, tenant.defaultLocale);
				const issues = await areaIssues(e, tenant.id, tenant.defaultLocale, body, meta);
				if (issues) return fail(400, { action: 'save', error: 'areas_invalid', detail: issues });
			}

			// What changed since the version the editor started from (the latest; if someone else
			// saved meanwhile, the save below is refused as a conflict anyway).
			const previous = await loadVersion(e.locals.supabase, item.id);
			const changeSummary = summaryForSave(
				kind,
				previous ? { body: previous.body, meta: previous.meta } : null,
				{ body, meta }
			);

			const { data, error: err } = await e.locals.supabase.rpc('save_content_version', {
				p_item_id: item.id,
				p_body: body,
				p_base_version_no: Number(str(form, 'baseVersionNo')),
				p_meta: meta,
				p_change_summary: changeSummary,
				p_comment: str(form, 'comment').slice(0, 1000)
			});
			if (err) {
				if (err.code === '40001') return fail(409, { action: 'save', error: 'conflict' });
				if (err.code === '23503') return fail(400, { action: 'save', error: 'link_missing' });
				return fail(400, { action: 'save', error: 'unexpected', detail: err.message });
			}
			return { action: 'save', savedVersionNo: data.version_no };
		},

		/** Name, description and folder. Not versioned. */
		details: async (e: Event) => {
			const { tenant } = await context(kind, e);
			const item = await loadItem(e.locals.supabase, tenant.id, kind, e.params.id ?? '');
			const form = await e.request.formData();
			const name = str(form, 'name');
			if (!name) return fail(400, { action: 'details', error: 'name_missing', detail: '' });
			const { error: err } = await e.locals.supabase
				.from('content_items')
				.update({
					name,
					description: str(form, 'description').slice(0, 2000),
					folder_id: str(form, 'folderId') || null
				})
				.eq('id', item.id);
			if (err) return nameError('details', err);
			return { action: 'details' };
		},

		/** Move to another folder (or the root). Not versioned. */
		move: async (e: Event) => {
			const { tenant } = await context(kind, e);
			const item = await loadItem(e.locals.supabase, tenant.id, kind, e.params.id ?? '');
			const form = await e.request.formData();
			const { error: err } = await e.locals.supabase
				.from('content_items')
				.update({ folder_id: str(form, 'folderId') || null })
				.eq('id', item.id);
			if (err) return nameError('move', err);
			return { action: 'move' };
		},

		/** Deletes the item and all its versions. A style that templates link to is refused. */
		delete: async (e: Event) => {
			const { tenant } = await context(kind, e);
			const item = await loadItem(e.locals.supabase, tenant.id, kind, e.params.id ?? '');
			if (kind === 'style') {
				const users = (await latestTemplates(e.locals.supabase, tenant.id)).filter(
					(t) => t.meta.styleId === item.id
				);
				if (users.length) {
					return fail(409, {
						action: 'delete',
						error: 'style_in_use',
						detail: users.map((t) => t.name).join(', ')
					});
				}
			}
			const { error: err } = await e.locals.supabase
				.from('content_items')
				.delete()
				.eq('id', item.id);
			if (err) return fail(400, { action: 'delete', error: 'unexpected', detail: err.message });
			redirect(303, contentPaths(kind).list(item.folder_id));
		}
	};
}

/** Snippet versions that the template's content areas pin. */
function pinnedSnippets(body: string, tenant: { defaultLocale: string }) {
	return parseAreas(body, tenant.defaultLocale).flatMap((a) =>
		[a, ...a.options].flatMap((r) =>
			r.snippetId && r.version !== null && Number.isInteger(r.version)
				? [{ id: r.snippetId, version: r.version }]
				: []
		)
	);
}

/** The number of content area problems (see checkAreas), as text; '' when there are none. */
async function areaIssues(
	e: Event,
	tenantId: string,
	defaultLocale: string,
	body: string,
	meta: Json
): Promise<string> {
	const areas = parseAreas(body, defaultLocale);
	if (!areas.length) return '';
	const dataModelId = (meta as { dataModelId?: string | null }).dataModelId;
	const [library, fields] = await Promise.all([
		snippetLibrary(e.locals.supabase, tenantId),
		dataModelId ? dataModelSampleFields(e.locals.supabase, tenantId) : null
	]);
	const issues = checkAreas(areas, {
		fieldNames: dataModelId ? (fields?.[dataModelId] ?? []).map((f) => f.name) : null,
		snippets: new Map(library.snippets.map((s) => [s.id, { versionNo: s.versionNo }])),
		folderIds: new Set(library.folders.map((f) => f.id))
	});
	return issues.length ? String(issues.length) : '';
}

// --------------------------------------------------------------------- history

export async function historyLoad(kind: ContentKind, e: LoadEvent) {
	const { tenant } = await context(kind, e);
	const item = await loadItem(e.locals.supabase, tenant.id, kind, e.params.id ?? '');
	const [{ data: versions, error: err }, folders] = await Promise.all([
		e.locals.supabase
			.from('content_versions')
			.select('version_no, body, comment, change_summary, created_by, created_at')
			.eq('item_id', item.id)
			.order('version_no', { ascending: false }),
		loadFolders(e.locals.supabase, tenant.id, kind)
	]);
	if (err) error(500, err.message);
	const names = await userNames(
		e.locals.supabase,
		versions.map((v) => v.created_by)
	);
	return {
		item: { id: item.id, name: item.name, folderId: item.folder_id },
		folders,
		versions: versions.map((v) => ({
			versionNo: v.version_no,
			changeSummary: v.change_summary,
			comment: v.comment,
			createdAt: v.created_at,
			createdBy: v.created_by ? (names[v.created_by] ?? null) : null,
			count: lineCount(v.body)
		}))
	};
}

export function historyActions(kind: ContentKind) {
	return {
		/** Save an older version's content as a new version. History is never rewritten. */
		restore: async (e: Event) => {
			const { tenant } = await context(kind, e);
			const item = await loadItem(e.locals.supabase, tenant.id, kind, e.params.id ?? '');
			const versionNo = Number((await e.request.formData()).get('versionNo'));
			const [source, latest] = await Promise.all([
				loadVersion(e.locals.supabase, item.id, versionNo),
				loadVersion(e.locals.supabase, item.id)
			]);
			if (!source || !latest) return fail(404, { action: 'restore', error: 'unexpected' });

			const { error: err } = await e.locals.supabase.rpc('save_content_version', {
				p_item_id: item.id,
				p_body: source.body,
				p_base_version_no: latest.version_no,
				p_meta: source.meta,
				p_change_summary: restoredSummary(versionNo) as unknown as Json
			});
			if (err) {
				return fail(400, {
					action: 'restore',
					error: err.code === '40001' ? 'conflict' : 'unexpected',
					detail: err.message
				});
			}
			redirect(303, contentPaths(kind).editor(item.id));
		}
	};
}

// --------------------------------------------------------------------- compare

export async function compareLoad(kind: ContentKind, e: LoadEvent) {
	const { tenant } = await context(kind, e);
	const item = await loadItem(e.locals.supabase, tenant.id, kind, e.params.id ?? '');
	const latest = await loadVersion(e.locals.supabase, item.id);
	if (!latest) error(404);
	const toNo = Number(e.url.searchParams.get('to')) || latest.version_no;
	const fromNo = Number(e.url.searchParams.get('from')) || Math.max(1, toNo - 1);

	const [from, to, folders] = await Promise.all([
		loadVersion(e.locals.supabase, item.id, fromNo),
		loadVersion(e.locals.supabase, item.id, toNo),
		loadFolders(e.locals.supabase, tenant.id, kind)
	]);
	if (!from || !to) error(404);
	const names = await userNames(e.locals.supabase, [from.created_by, to.created_by]);
	const describe = (v: NonNullable<typeof from>) => ({
		versionNo: v.version_no,
		note: v.comment,
		createdAt: v.created_at,
		createdBy: v.created_by ? (names[v.created_by] ?? null) : null
	});
	return {
		item: { id: item.id, name: item.name, folderId: item.folder_id },
		folders,
		latestNo: latest.version_no,
		from: describe(from),
		to: describe(to),
		diff: diffLines(from.body, to.body),
		/** Template styles (CSS) diff; empty when they are the same or for styles and snippets. */
		stylesDiff: kind === 'template' ? templateStylesDiff(from.meta, to.meta) : [],
		properties:
			kind === 'template' ? await templatePropertyChanges(e, tenant.id, from.meta, to.meta) : []
	};
}

function templateStylesDiff(fromRaw: unknown, toRaw: unknown) {
	const a = parseTemplateMeta(fromRaw).css;
	const b = parseTemplateMeta(toRaw).css;
	return a === b ? [] : diffLines(a, b);
}

/** Template properties that differ between two versions, with names instead of ids. */
async function templatePropertyChanges(
	e: LoadEvent,
	tenantId: string,
	fromRaw: unknown,
	toRaw: unknown
) {
	const a = parseTemplateMeta(fromRaw);
	const b = parseTemplateMeta(toRaw);
	const [styles, models] = await Promise.all([
		itemOptions(e.locals.supabase, tenantId, 'content_items', 'style'),
		itemOptions(e.locals.supabase, tenantId, 'data_models', 'data_model')
	]);
	const label = (list: { id: string; label: string }[], id: string | null) =>
		id ? (list.find((o) => o.id === id)?.label ?? id) : null;
	const rows: { property: 'style' | 'dataModel'; from: string | null; to: string | null }[] = [
		{ property: 'style', from: label(styles, a.styleId), to: label(styles, b.styleId) },
		{ property: 'dataModel', from: label(models, a.dataModelId), to: label(models, b.dataModelId) }
	];
	return rows.filter((r) => r.from !== r.to);
}
