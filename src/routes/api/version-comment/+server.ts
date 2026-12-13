import { error, json } from '@sveltejs/kit';
import { requireTenantPrivilege } from '#lib/server/context.js';
import { loadItem } from '#lib/server/content/load.js';
import { loadModel } from '#lib/server/data-models/load.js';
import { setVersionComment, versionPrivilege } from '#lib/server/versioning.js';
import { isVersionedResource } from '#lib/versioning/types.js';
import type { RequestHandler } from './$types';

/**
 * Add or edit the comment of one saved version, for every versioned resource type.
 * Body: { resourceType, resourceId, versionNo, comment }. Used by the shared comment dialog.
 */
export const POST: RequestHandler = async ({ locals, cookies, request }) => {
	let body: Record<string, unknown>;
	try {
		body = (await request.json()) as Record<string, unknown>;
	} catch {
		error(400, 'Invalid request');
	}
	const { resourceType, resourceId, versionNo, comment } = body;
	if (
		!isVersionedResource(resourceType) ||
		typeof resourceId !== 'string' ||
		typeof versionNo !== 'number' ||
		!Number.isInteger(versionNo) ||
		versionNo < 1 ||
		typeof comment !== 'string'
	) {
		error(400, 'Invalid request');
	}

	const { tenant } = await requireTenantPrivilege(locals, cookies, versionPrivilege[resourceType]);
	// The resource must belong to the tenant the user is working in (404 otherwise).
	if (resourceType === 'data_model') await loadModel(locals.supabase, tenant.id, resourceId);
	else await loadItem(locals.supabase, tenant.id, resourceType, resourceId);

	const result = await setVersionComment(
		locals.supabase,
		resourceType,
		resourceId,
		versionNo,
		comment
	);
	if (!result.ok) error(result.status, 'The comment could not be saved');
	return json({ ok: true });
};
