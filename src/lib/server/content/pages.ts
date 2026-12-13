import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { contentKinds, contentPaths, type ContentKind } from '#lib/content/kinds.js';
import { lineCount } from '#lib/content/messages.js';
import { diffLines } from '#lib/content/diff.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { userNames } from '#lib/server/data-models/load.js';
import { createFolder, deleteFolder, moveFolder, renameFolder } from '#lib/server/folders.js';
import { loadFolders, loadItem, loadVersion } from './load.js';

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
	const [version, folders] = await Promise.all([
		loadVersion(e.locals.supabase, item.id),
		loadFolders(e.locals.supabase, tenant.id, kind)
	]);
	if (!version) error(500, 'This item has no versions');
	return {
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
			const body = typeof raw === 'string' ? raw.replace(/\r\n/g, '\n') : '';
			if (body.length > MAX_BODY) return fail(400, { action: 'save', error: 'too_large' });

			const { data, error: err } = await e.locals.supabase.rpc('save_content_version', {
				p_item_id: item.id,
				p_body: body,
				p_note: str(form, 'note').slice(0, 500),
				p_base_version_no: Number(str(form, 'baseVersionNo'))
			});
			if (err) {
				if (err.code === '40001') return fail(409, { action: 'save', error: 'conflict' });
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

		/** Deletes the item and all its versions. Usage checks come with references. */
		delete: async (e: Event) => {
			const { tenant } = await context(kind, e);
			const item = await loadItem(e.locals.supabase, tenant.id, kind, e.params.id ?? '');
			const { error: err } = await e.locals.supabase
				.from('content_items')
				.delete()
				.eq('id', item.id);
			if (err) return fail(400, { action: 'delete', error: 'unexpected', detail: err.message });
			redirect(303, contentPaths(kind).list(item.folder_id));
		}
	};
}

// --------------------------------------------------------------------- history

export async function historyLoad(kind: ContentKind, e: LoadEvent) {
	const { tenant } = await context(kind, e);
	const item = await loadItem(e.locals.supabase, tenant.id, kind, e.params.id ?? '');
	const [{ data: versions, error: err }, folders] = await Promise.all([
		e.locals.supabase
			.from('content_versions')
			.select('version_no, body, note, created_by, created_at')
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
			note: v.note,
			createdAt: v.created_at,
			createdBy: v.created_by ? (names[v.created_by] ?? null) : null,
			lines: lineCount(v.body)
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
				p_note: `Restored from version ${versionNo}`,
				p_base_version_no: latest.version_no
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
		note: v.note,
		createdAt: v.created_at,
		createdBy: v.created_by ? (names[v.created_by] ?? null) : null
	});
	return {
		item: { id: item.id, name: item.name, folderId: item.folder_id },
		folders,
		latestNo: latest.version_no,
		from: describe(from),
		to: describe(to),
		diff: diffLines(from.body, to.body)
	};
}
