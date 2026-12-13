import type { SupabaseClient } from '@supabase/supabase-js';
import type { Privilege } from '#lib/auth/privileges.js';
import type { Database, Json } from '#lib/database.types.js';
import { generateChangeSummary, type ResourceStates } from '#lib/versioning/summary.js';
import {
	MAX_COMMENT_LENGTH,
	type ChangeSummary,
	type ResourceType,
	type SummaryContext,
	type VersionedResource
} from '#lib/versioning/types.js';

type Client = SupabaseClient<Database>;

/** The privilege that saves versions of a resource, and therefore also edits their comments. */
export const versionPrivilege: Record<VersionedResource, Privilege> = {
	data_model: 'data_models.manage',
	template: 'templates.manage',
	snippet: 'snippets.manage',
	style: 'styles.manage'
};

/**
 * Change summary to store with a new version, as JSON for the save function. Never throws, so
 * a failing comparison cannot block a save (the resource's fallback summary is used instead).
 */
export function summaryForSave<R extends ResourceType>(
	resourceType: R,
	previous: ResourceStates[R] | null,
	current: ResourceStates[R],
	context: SummaryContext = {}
): Json {
	const result: ChangeSummary = generateChangeSummary(resourceType, previous, current, context);
	return JSON.parse(JSON.stringify(result)) as Json;
}

export type CommentResult = { ok: true } | { ok: false; status: 400 | 403 | 404 | 500 };

/**
 * Add, edit or clear the comment of a saved version. Does not create a version and does not
 * change the version's content, author or creation time (enforced in the database).
 */
export async function setVersionComment(
	supabase: Client,
	resourceType: VersionedResource,
	resourceId: string,
	versionNo: number,
	comment: string
): Promise<CommentResult> {
	const text = comment.replace(/\r\n/g, '\n').trim();
	if (text.length > MAX_COMMENT_LENGTH) return { ok: false, status: 400 };
	const { error } = await supabase.rpc('set_version_comment', {
		p_resource_type: resourceType,
		p_resource_id: resourceId,
		p_version_no: versionNo,
		p_comment: text
	});
	if (!error) return { ok: true };
	if (error.code === '42501') return { ok: false, status: 403 };
	if (error.code === 'P0002') return { ok: false, status: 404 };
	if (error.code === '22001' || error.code === '22023') return { ok: false, status: 400 };
	console.error('set_version_comment failed', error);
	return { ok: false, status: 500 };
}
