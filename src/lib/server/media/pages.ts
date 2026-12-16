import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '#lib/database.types.js';
import { MEDIA_MAX_BYTES, MEDIA_TYPES, mediaPaths, type MediaType } from '#lib/media/files.js';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { userNames } from '#lib/server/data-models/load.js';
import { createFolder, deleteFolder, moveFolder, renameFolder } from '#lib/server/folders.js';
import { summaryForSave } from '#lib/server/versioning.js';
import { inspectImage, inspectPdf, looksLikePdf } from './inspect.js';

/**
 * Server side of the media library pages: the folder overview with upload, and the page of
 * one file (details, replace file, move, delete).
 */

type Client = SupabaseClient<Database>;
type Event = Pick<RequestEvent, 'locals' | 'cookies' | 'url' | 'params' | 'request'>;
type LoadEvent = Omit<Event, 'request'>;

const BUCKET = 'media';

const context = (e: LoadEvent) => requireTenantPrivilege(e.locals, e.cookies, 'media.manage');

function str(form: FormData, key: string) {
	const v = form.get(key);
	return typeof v === 'string' ? v.trim() : '';
}

function nameError(action: string, err: { code?: string; message: string }) {
	return fail(400, {
		action,
		error: err.code === '23505' ? 'name_taken' : 'unexpected',
		detail: err.message
	});
}

export async function loadFolders(supabase: Client, tenantId: string) {
	const { data, error: err } = await supabase
		.from('folders')
		.select('id, parent_id, name, description')
		.eq('tenant_id', tenantId)
		.eq('kind', 'media');
	if (err) error(500, err.message);
	return data;
}

export async function loadMediaItem(supabase: Client, tenantId: string, id: string) {
	if (!/^[0-9a-f-]{36}$/i.test(id)) error(404);
	const { data, error: err } = await supabase
		.from('file_items')
		.select('id, name, description, folder_id, created_at, updated_at')
		.eq('id', id)
		.eq('tenant_id', tenantId)
		.eq('kind', 'media')
		.maybeSingle();
	if (err) error(500, err.message);
	if (!data) error(404);
	return data;
}

const VERSION_COLUMNS =
	'version_no, file_path, file_name, mime_type, file_size, checksum, meta, created_by, created_at';

/** One version, or the latest when `versionNo` is left out. */
export async function loadMediaVersion(supabase: Client, itemId: string, versionNo?: number) {
	let query = supabase.from('file_versions').select(VERSION_COLUMNS).eq('item_id', itemId);
	query =
		versionNo === undefined
			? query.order('version_no', { ascending: false }).limit(1)
			: query.eq('version_no', versionNo);
	const { data, error: err } = await query.maybeSingle();
	if (err) error(500, err.message);
	return data;
}

// ---------------------------------------------------------------------- upload

type StoredFile = {
	path: string;
	fileName: string;
	mimeType: string;
	size: number;
	checksum: string;
	meta: Record<string, number>;
};

/**
 * Check an uploaded file and put it in storage under a fresh name. Objects are never
 * overwritten: every version keeps its own file.
 */
async function storeFile(
	supabase: Client,
	tenantId: string,
	file: FormDataEntryValue | null
): Promise<
	| StoredFile
	| { error: 'file_missing' | 'file_too_large' | 'file_type' | 'unexpected'; detail?: string }
> {
	if (!(file instanceof File) || file.size === 0) return { error: 'file_missing' };
	if (file.size > MEDIA_MAX_BYTES) return { error: 'file_too_large' };

	const bytes = new Uint8Array(await file.arrayBuffer());
	let inspected: { type: MediaType; width?: number; height?: number } | null;
	let meta: Record<string, number> = {};
	if (looksLikePdf(bytes)) {
		const pdf = await inspectPdf(bytes);
		inspected = pdf ? { type: 'application/pdf' } : null;
		if (pdf) meta = pdf;
	} else {
		inspected = inspectImage(bytes);
		if (inspected?.width && inspected.height) {
			meta = { width: inspected.width, height: inspected.height };
		}
	}
	if (!inspected) return { error: 'file_type' };

	const digest = await crypto.subtle.digest('SHA-256', bytes);
	const checksum = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join(
		''
	);
	const path = `${tenantId}/${crypto.randomUUID()}.${MEDIA_TYPES[inspected.type]}`;
	const { error: err } = await supabase.storage.from(BUCKET).upload(path, bytes, {
		contentType: inspected.type,
		upsert: false
	});
	if (err) return { error: 'unexpected', detail: err.message };

	return {
		path,
		fileName: (file.name || 'file').slice(0, 255),
		mimeType: inspected.type,
		size: file.size,
		checksum,
		meta
	};
}

async function removeObjects(supabase: Client, paths: string[]) {
	if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
}

// ------------------------------------------------------------------------ list

export async function listLoad(e: LoadEvent) {
	const { tenant } = await context(e);
	const [folders, { data: items, error: err }] = await Promise.all([
		loadFolders(e.locals.supabase, tenant.id),
		e.locals.supabase
			.from('file_items')
			.select(
				`id, name, description, folder_id, updated_at, latest:file_versions!file_items_latest_version_fkey (${VERSION_COLUMNS})`
			)
			.eq('tenant_id', tenant.id)
			.eq('kind', 'media')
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
			mimeType: i.latest?.mime_type ?? '',
			fileSize: i.latest?.file_size ?? 0,
			meta: i.latest?.meta ?? {},
			savedAt: i.latest?.created_at ?? i.updated_at,
			savedBy: i.latest?.created_by ? (names[i.latest.created_by] ?? null) : null
		})),
		currentFolderId: folders.some((f) => f.id === folderParam) ? folderParam : null
	};
}

export const listActions = {
	createFolder: async (e: Event) => {
		const { tenant, user } = await context(e);
		return createFolder(e.locals.supabase, tenant.id, user.id, 'media', await e.request.formData());
	},
	renameFolder: async (e: Event) => {
		const { tenant } = await context(e);
		return renameFolder(e.locals.supabase, tenant.id, await e.request.formData());
	},
	moveFolder: async (e: Event) => {
		const { tenant } = await context(e);
		return moveFolder(e.locals.supabase, tenant.id, await e.request.formData());
	},
	deleteFolder: async (e: Event) => {
		const { tenant } = await context(e);
		return deleteFolder(e.locals.supabase, tenant.id, await e.request.formData());
	},

	/** Upload a file as a new media item, in the folder the user is in. */
	upload: async (e: Event) => {
		const { tenant } = await context(e);
		const form = await e.request.formData();
		const name = str(form, 'name');
		if (!name) return fail(400, { action: 'upload', error: 'name_missing', detail: '' });

		const stored = await storeFile(e.locals.supabase, tenant.id, form.get('file'));
		if ('error' in stored) {
			return fail(400, { action: 'upload', error: stored.error, detail: stored.detail ?? '' });
		}
		const { error: err } = await e.locals.supabase.rpc('create_file_item', {
			p_tenant_id: tenant.id,
			p_kind: 'media',
			p_name: name,
			p_description: str(form, 'description').slice(0, 2000),
			p_folder_id: str(form, 'folderId') || null,
			p_file_path: stored.path,
			p_file_name: stored.fileName,
			p_mime_type: stored.mimeType,
			p_file_size: stored.size,
			p_checksum: stored.checksum,
			p_meta: stored.meta
		});
		if (err) {
			await removeObjects(e.locals.supabase, [stored.path]);
			return nameError('upload', err);
		}
		return { action: 'upload' };
	}
};

// ---------------------------------------------------------------------- detail

export async function detailLoad(e: LoadEvent) {
	const { tenant } = await context(e);
	const item = await loadMediaItem(e.locals.supabase, tenant.id, e.params.id ?? '');
	const [version, folders] = await Promise.all([
		loadMediaVersion(e.locals.supabase, item.id),
		loadFolders(e.locals.supabase, tenant.id)
	]);
	if (!version) error(500, 'This file has no versions');
	const names = await userNames(e.locals.supabase, [version.created_by]);
	return {
		item: {
			id: item.id,
			name: item.name,
			description: item.description,
			folderId: item.folder_id
		},
		version: {
			versionNo: version.version_no,
			fileName: version.file_name,
			mimeType: version.mime_type,
			fileSize: version.file_size,
			meta: version.meta,
			createdAt: version.created_at,
			createdBy: version.created_by ? (names[version.created_by] ?? null) : null
		},
		folders
	};
}

export const detailActions = {
	/** Name, description and folder. Not versioned. */
	details: async (e: Event) => {
		const { tenant } = await context(e);
		const item = await loadMediaItem(e.locals.supabase, tenant.id, e.params.id ?? '');
		const form = await e.request.formData();
		const name = str(form, 'name');
		if (!name) return fail(400, { action: 'details', error: 'name_missing', detail: '' });
		const { error: err } = await e.locals.supabase
			.from('file_items')
			.update({
				name,
				description: str(form, 'description').slice(0, 2000),
				folder_id: str(form, 'folderId') || null
			})
			.eq('id', item.id);
		if (err) return nameError('details', err);
		return { action: 'details' };
	},

	move: async (e: Event) => {
		const { tenant } = await context(e);
		const item = await loadMediaItem(e.locals.supabase, tenant.id, e.params.id ?? '');
		const form = await e.request.formData();
		const { error: err } = await e.locals.supabase
			.from('file_items')
			.update({ folder_id: str(form, 'folderId') || null })
			.eq('id', item.id);
		if (err) return nameError('move', err);
		return { action: 'move' };
	},

	/** Upload a new file as the next version. Templates using the file get it automatically. */
	replace: async (e: Event) => {
		const { tenant } = await context(e);
		const item = await loadMediaItem(e.locals.supabase, tenant.id, e.params.id ?? '');
		const form = await e.request.formData();
		const previous = await loadMediaVersion(e.locals.supabase, item.id);
		const stored = await storeFile(e.locals.supabase, tenant.id, form.get('file'));
		if ('error' in stored) {
			return fail(400, { action: 'replace', error: stored.error, detail: stored.detail ?? '' });
		}
		const state = (v: { checksum: string; fileName: string; mimeType: string; meta: unknown }) => ({
			checksum: v.checksum,
			fileName: v.fileName,
			mimeType: v.mimeType,
			description: item.description,
			properties: (v.meta ?? {}) as Record<string, unknown>
		});
		const changeSummary = summaryForSave(
			'media',
			previous
				? state({
						checksum: previous.checksum,
						fileName: previous.file_name,
						mimeType: previous.mime_type,
						meta: previous.meta
					})
				: null,
			state(stored)
		);
		const { error: err } = await e.locals.supabase.rpc('save_file_version', {
			p_item_id: item.id,
			p_base_version_no: Number(str(form, 'baseVersionNo')),
			p_file_path: stored.path,
			p_file_name: stored.fileName,
			p_mime_type: stored.mimeType,
			p_file_size: stored.size,
			p_checksum: stored.checksum,
			p_meta: stored.meta as Json,
			p_change_summary: changeSummary
		});
		if (err) {
			await removeObjects(e.locals.supabase, [stored.path]);
			return fail(400, {
				action: 'replace',
				error: err.code === '40001' ? 'conflict' : 'unexpected',
				detail: err.message
			});
		}
		return { action: 'replace' };
	},

	/** Deletes the item, all its versions and their files. */
	delete: async (e: Event) => {
		const { tenant } = await context(e);
		const item = await loadMediaItem(e.locals.supabase, tenant.id, e.params.id ?? '');
		const { data: versions } = await e.locals.supabase
			.from('file_versions')
			.select('file_path')
			.eq('item_id', item.id);
		const { error: err } = await e.locals.supabase.from('file_items').delete().eq('id', item.id);
		if (err) return fail(400, { action: 'delete', error: 'unexpected', detail: err.message });
		await removeObjects(
			e.locals.supabase,
			(versions ?? []).map((v) => v.file_path)
		);
		redirect(303, mediaPaths.list(item.folder_id));
	}
};

// ------------------------------------------------------------------------ file

/**
 * The file of the latest version, or of `?v=<version>`. Served by the app rather than through
 * a storage URL so access follows the app's checks, and SVGs are sandboxed (no scripts) when
 * opened on their own.
 */
export async function fileResponse(e: LoadEvent): Promise<Response> {
	const { tenant } = await context(e);
	const item = await loadMediaItem(e.locals.supabase, tenant.id, e.params.id ?? '');
	const v = Number(e.url.searchParams.get('v'));
	const version = await loadMediaVersion(
		e.locals.supabase,
		item.id,
		Number.isInteger(v) && v > 0 ? v : undefined
	);
	if (!version) error(404);

	const { data, error: err } = await e.locals.supabase.storage
		.from(BUCKET)
		.download(version.file_path);
	if (err || !data) error(404);

	const download = e.url.searchParams.has('download');
	const fileName = encodeURIComponent(version.file_name);
	return new Response(data, {
		headers: {
			'Content-Type': version.mime_type,
			'Content-Length': String(version.file_size),
			'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename*=UTF-8''${fileName}`,
			// Chromium's PDF viewer refuses sandboxed documents, so PDFs are served without it.
			'Content-Security-Policy':
				version.mime_type === 'application/pdf'
					? "frame-ancestors 'self'"
					: "default-src 'none'; style-src 'unsafe-inline'; sandbox",
			'X-Content-Type-Options': 'nosniff',
			// A numbered version never changes; the latest can.
			'Cache-Control': v ? 'private, max-age=31536000, immutable' : 'private, no-cache',
			ETag: `"${version.checksum}"`
		}
	});
}
