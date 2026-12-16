import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';
import {
	backgroundNames,
	backgroundPlan,
	pageBackgroundsFromCss,
	type MediaPdfInfo,
	type ResolvedBackground
} from '#lib/content/page-backgrounds.js';
import { pdfMeta } from '#lib/media/files.js';
import { loadMediaVersion } from '#lib/server/media/pages.js';
import type { PageBackground } from '#lib/server/gotenberg.js';

/**
 * Turns the --page-background rules of a document's CSS into the PDFs Gotenberg lays behind
 * the printed pages (see src/lib/content/page-backgrounds.ts). Media names are looked up in the
 * tenant's media library; the latest version is used (floating, like the other references for
 * now). Each background is cut down to the one page it uses, and that page to its trim box
 * (or the --page-background-trim margins), so bleed and crop marks fall outside the page.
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

	const pdfLib = await import('pdf-lib');
	const backgrounds: PageBackground[] = [];
	const used: { itemId: string; name: string; versionNo: number; page: number }[] = [];
	for (const [i, bg] of plan.entries()) {
		const file = files.get(bg.ref.name.toLowerCase())!;
		const pdf = await backgroundPage(pdfLib, file.bytes, bg);
		if (!pdf.ok) {
			return {
				ok: false,
				code: 'background_page',
				name: file.name,
				page: bg.ref.page,
				pages: pdf.pages
			};
		}
		backgrounds.push({
			pdf: pdf.bytes,
			pages: bg.pages,
			size: bg.size,
			position: bg.position,
			fileName: `background-${i + 1}.pdf`
		});
		used.push({
			itemId: file.itemId,
			name: file.name,
			versionNo: file.versionNo,
			page: bg.ref.page
		});
	}
	return { ok: true, backgrounds, used };
}

const MM = 72 / 25.4;

/**
 * A PDF with only page `bg.ref.page` of `bytes`, cut to its trim box: the page's TrimBox when it
 * has one, else its visible area (CropBox), less the --page-background-trim margins when those
 * are set. Bleed and crop marks lie outside the trim box, so they are cut off.
 */
async function backgroundPage(
	{ PDFDocument, PDFName }: typeof import('pdf-lib'),
	bytes: Uint8Array,
	bg: ResolvedBackground
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; pages: number }> {
	const source = await PDFDocument.load(bytes, { updateMetadata: false });
	const count = source.getPageCount();
	if (bg.ref.page > count) return { ok: false, pages: count };
	const out = await PDFDocument.create({ updateMetadata: false });
	const [page] = await out.copyPages(source, [bg.ref.page - 1]);
	out.addPage(page);

	let box = page.getCropBox();
	if (bg.trim) {
		const [t, r, b, l] = bg.trim.map((mm) => mm * MM);
		box = { x: box.x + l, y: box.y + b, width: box.width - l - r, height: box.height - t - b };
	} else if (page.node.get(PDFName.of('TrimBox'))) {
		box = page.getTrimBox();
	}
	if (box.width > 1 && box.height > 1) {
		page.setMediaBox(box.x, box.y, box.width, box.height);
		page.setCropBox(box.x, box.y, box.width, box.height);
	}
	return { ok: true, bytes: await out.save() };
}

/** The tenant's media library PDFs with their page counts and sizes, for the editor's checks. */
export async function mediaPdfs(
	supabase: SupabaseClient<Database>,
	tenantId: string
): Promise<MediaPdfInfo[]> {
	const { data, error: err } = await supabase
		.from('file_items')
		.select('name, latest:file_versions!file_items_latest_version_fkey (mime_type, meta)')
		.eq('tenant_id', tenantId)
		.eq('kind', 'media')
		.order('name');
	if (err) throw new Error(err.message);
	return (data ?? []).flatMap((i) => {
		if (i.latest?.mime_type !== 'application/pdf') return [];
		const meta = pdfMeta(i.latest.meta);
		return [
			{
				name: i.name,
				pages: meta?.pages ?? null,
				widthMm: meta?.widthMm ?? null,
				heightMm: meta?.heightMm ?? null,
				trimWidthMm: meta?.trimWidthMm ?? null,
				trimHeightMm: meta?.trimHeightMm ?? null
			}
		];
	});
}
