import { error } from '@sveltejs/kit';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';
import { LIST_STATUSES, type CommList, type CommStatus } from '#lib/communications/lifecycle.js';

type Client = SupabaseClient<Database>;

export type CommunicationRow = {
	id: string;
	title: string;
	status: CommStatus;
	templateName: string;
	recipients: number | null;
	updatedAt: string;
	submittedAt: string | null;
	createdBy: string;
	createdByName: string;
	/** Someone else changed it since the user last opened it. */
	unseen: boolean;
};

/** Names of users, for "created by" and history. Profiles are readable within the tenant. */
export async function profileNames(supabase: Client, ids: (string | null)[]) {
	const wanted = [...new Set(ids.filter((id): id is string => !!id))];
	if (wanted.length === 0) return new Map<string, string>();
	const { data, error: err } = await supabase
		.from('profiles')
		.select('id, full_name, email')
		.in('id', wanted);
	if (err) error(500, err.message);
	return new Map(data.map((p) => [p.id, p.full_name || p.email || '']));
}

/**
 * Communications for a sidebar list. Every list but approvals shows the user's own
 * communications; approvals shows everything pending approval in the tenant (RLS limits it to
 * approvers).
 */
export async function listCommunications(
	supabase: Client,
	tenantId: string,
	userId: string,
	list: CommList,
	opts: { page?: number; pageSize?: number } = {}
): Promise<{ rows: CommunicationRow[]; total: number; page: number; pageSize: number }> {
	const pageSize = opts.pageSize ?? PAGE_SIZE;
	const page = Math.max(1, Math.floor(opts.page ?? 1));
	const from = (page - 1) * pageSize;
	let query = supabase
		.from('communications')
		.select(
			'id, title, status, updated_at, submitted_at, recipient_count, created_by, template:content_items!communications_template_item_id_fkey (name), data_collections (row_count, is_temporary)',
			{ count: 'exact' }
		)
		.eq('tenant_id', tenantId)
		.in('status', [...LIST_STATUSES[list]])
		.order('updated_at', { ascending: false });
	if (list !== 'approvals') query = query.eq('created_by', userId);
	const { data, error: err, count } = await query.range(from, from + pageSize - 1);
	// Past the last page PostgREST answers 416; show an empty page instead.
	if (err?.code === 'PGRST103') return { rows: [], total: count ?? 0, page, pageSize };
	if (err) error(500, err.message);

	const [names, unseen] = await Promise.all([
		profileNames(
			supabase,
			data.map((c) => c.created_by)
		),
		unseenIds(
			supabase,
			data.map((c) => c.id)
		)
	]);

	const rows = data.map((c) => ({
		id: c.id,
		title: c.title,
		status: c.status,
		templateName: c.template?.name ?? '',
		recipients:
			c.recipient_count ?? c.data_collections.find((d) => d.is_temporary)?.row_count ?? null,
		updatedAt: c.updated_at,
		submittedAt: c.submitted_at,
		createdBy: c.created_by,
		createdByName: names.get(c.created_by) ?? '',
		unseen: unseen.has(c.id)
	}));
	return { rows, total: count ?? rows.length, page, pageSize };
}

/** Rows per page in the communication lists. */
export const PAGE_SIZE = 50;

/** The `?page=` of a list URL (1 when missing or invalid). */
export function pageParam(url: URL): number {
	const n = Number(url.searchParams.get('page'));
	return Number.isInteger(n) && n > 0 ? n : 1;
}

async function unseenIds(supabase: Client, ids: string[]) {
	if (ids.length === 0) return new Set<string>();
	const { data, error: err } = await supabase.rpc('unseen_communication_ids', { p_ids: ids });
	if (err) error(500, err.message);
	return new Set(data ?? []);
}

/** Number of unseen communications per sidebar list, for the red dots. */
export async function unseenCounts(
	supabase: Client,
	tenantId: string
): Promise<Partial<Record<CommList, number>>> {
	const { data, error: err } = await supabase.rpc('unseen_communications', {
		p_tenant_id: tenantId
	});
	// The dots are a hint: a failure must not break every page.
	if (err) {
		console.error('unseen_communications failed', err.message);
		return {};
	}
	return Object.fromEntries((data ?? []).map((r) => [r.list, r.unseen]));
}

export async function markSeen(supabase: Client, communicationId: string) {
	const { error: err } = await supabase.rpc('mark_communication_seen', {
		p_communication_id: communicationId
	});
	if (err) console.error('mark_communication_seen failed', err.message);
}

/** Tenant settings for the communication flow. */
export async function communicationSettings(supabase: Client, tenantId: string) {
	const { data, error: err } = await supabase
		.from('tenants')
		.select('settings')
		.eq('id', tenantId)
		.single();
	if (err) error(500, err.message);
	const s = (data.settings ?? {}) as Record<string, unknown>;
	return {
		approvalEnabled: s.approval_enabled === true,
		lockContentAtApproval: s.lock_content_at_approval !== false
	};
}

export type HistoryEvent = {
	id: number;
	action: string;
	fromStatus: CommStatus | null;
	toStatus: CommStatus;
	actorName: string;
	notes: string | null;
	createdAt: string;
	details: Record<string, unknown>;
};

/** The communication's history, oldest first. */
export async function communicationHistory(
	supabase: Client,
	communicationId: string
): Promise<HistoryEvent[]> {
	const { data, error: err } = await supabase
		.from('communication_events')
		.select('id, action, from_status, to_status, actor_id, notes, details, created_at')
		.eq('communication_id', communicationId)
		.order('id');
	if (err) error(500, err.message);
	const names = await profileNames(
		supabase,
		data.map((e) => e.actor_id)
	);
	return data.map((e) => ({
		id: e.id,
		action: e.action,
		fromStatus: e.from_status,
		toStatus: e.to_status,
		actorName: (e.actor_id && names.get(e.actor_id)) || '',
		notes: e.notes,
		createdAt: e.created_at,
		details: (e.details ?? {}) as Record<string, unknown>
	}));
}

/** The latest rejection (reviewer, time and notes), shown while a communication is rejected. */
export async function lastRejection(supabase: Client, communicationId: string) {
	const { data, error: err } = await supabase
		.from('communication_events')
		.select('actor_id, notes, created_at')
		.eq('communication_id', communicationId)
		.eq('action', 'rejected')
		.order('id', { ascending: false })
		.limit(1)
		.maybeSingle();
	if (err) error(500, err.message);
	if (!data) return null;
	const names = await profileNames(supabase, [data.actor_id]);
	return {
		reviewer: (data.actor_id && names.get(data.actor_id)) || '',
		notes: data.notes,
		at: data.created_at
	};
}
