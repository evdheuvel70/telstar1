import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';
import {
	backgroundNames,
	backgroundPlan,
	pageBackgroundsFromCss,
	type BackgroundRef
} from '#lib/content/page-backgrounds.js';
import { pdfMeta } from '#lib/media/files.js';
import { loadMediaVersion } from '#lib/server/media/pages.js';
import type { PageBackground } from '#lib/server/gotenberg.js';

/**
 * Turns the --page-background rules of a document's CSS into the PDFs Gotenberg lays behind
 * the printed pages (see src/lib/content/page-backgrounds.ts). Media names are looked up in the
 * tenant's media library; the latest version is used (floating, like the other references for
 * now). Each background is cut down to the one page it uses.
 */

export type BackgroundProblem =
	| { code: 'background_not_found'; name: string }
	| { code: 'background_not_pdf'; name: string }
	| { code: 'background_page'; name: string; page: number; pages: number };

export type ResolvedBackgrounds =
	| {
			ok: true;
			backgrounds: PageBackground[];
			/** The media versions used, to record with generated documents later. */
			used: { itemId: string; name: string; versionNo: number; page: number }[];
	  }
	| ({ ok: false } & BackgroundProblem);

/** For ilike: match the name literally, ignoring case (names are unique case-insensitively). */
const likeLiteral = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export async function resolvePageBackgrounds(
	supabase: SupabaseClient<Database>,
	tenantId: string,
	css: string
): Promise<ResolvedBackgrounds> {
	const { rules } = pageBackgroundsFromCss(css);
	const plan = backgroundPlan(rules);
	if (!plan.length) return { ok: true, backgrounds: [], used: [] };

	// Each name once: its item, latest version and file.
	const files = new Map<
		string,
		{ itemId: string; name: string; versionNo: number; bytes: Uint8Array }
	>();
	for (const name of backgroundNames(rules)) {
		const { data: item, error: err } = await supabase
			.from('file_items')
			.select('id, name')
			.eq('tenant_id', tenantId)
			.eq('kind', 'media')
			.ilike('name', likeLiteral(name))
			.maybeSingle();
		if (err) throw new Error(err.message);
		if (!item) return { ok: false, code: 'background_not_found', name };
		const version = await loadMediaVersion(supabase, item.id);
		if (!version) return { ok: false, code: 'background_not_found', name };
		if (version.mime_type !== 'application/pdf') {
			return { ok: false, code: 'background_not_pdf', name: item.name };
		}
		const { data, error: dlErr } = await supabase.storage.from('media').download(version.file_path);
		if (dlErr || !data) throw new Error(dlErr?.message ?? 'Download failed');
		files.set(name.toLowerCase(), {
			itemId: item.id,
			name: item.name,
			versionNo: version.version_no,
			bytes: new Uint8Array(await data.arrayBuffer())
		});
	}

	const { PDFDocument } = await import('pdf-lib');
	const backgrounds: PageBackground[] = [];
	const used: { itemId: string; name: string; versionNo: number; page: number }[] = [];
	for (const [i, { ref, pages }] of plan.entries()) {
		const file = files.get(ref.name.toLowerCase())!;
		const pdf = await singlePage(PDFDocument, file.bytes, ref);
		if (!pdf.ok)
			return {
				ok: false,
				code: 'background_page',
				name: file.name,
				page: ref.page,
				pages: pdf.pages
			};
		backgrounds.push({ pdf: pdf.bytes, pages, fileName: `background-${i + 1}.pdf` });
		used.push({ itemId: file.itemId, name: file.name, versionNo: file.versionNo, page: ref.page });
	}
	return { ok: true, backgrounds, used };
}

/** A PDF with only page `ref.page` of `bytes`. */
async function singlePage(
	PDFDocument: typeof import('pdf-lib').PDFDocument,
	bytes: Uint8Array,
	ref: BackgroundRef
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; pages: number }> {
	const source = await PDFDocument.load(bytes, { updateMetadata: false });
	const count = source.getPageCount();
	if (ref.page > count) return { ok: false, pages: count };
	if (count === 1) return { ok: true, bytes };
	const out = await PDFDocument.create({ updateMetadata: false });
	const [page] = await out.copyPages(source, [ref.page - 1]);
	out.addPage(page);
	return { ok: true, bytes: await out.save() };
}

/** The tenant's media library PDFs with their page counts, for the editor's checks. */
export async function mediaPdfs(
	supabase: SupabaseClient<Database>,
	tenantId: string
): Promise<{ name: string; pages: number | null }[]> {
	const { data, error: err } = await supabase
		.from('file_items')
		.select('name, latest:file_versions!file_items_latest_version_fkey (mime_type, meta)')
		.eq('tenant_id', tenantId)
		.eq('kind', 'media')
		.order('name');
	if (err) throw new Error(err.message);
	return (data ?? []).flatMap((i) =>
		i.latest?.mime_type === 'application/pdf'
			? [{ name: i.name, pages: pdfMeta(i.latest.meta)?.pages ?? null }]
			: []
	);
}
