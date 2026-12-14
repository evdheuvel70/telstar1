import type { Database } from '#lib/database.types.js';
import type { BadgeVariant } from '#lib/components/ui/badge/index.js';
import { m } from '#lib/paraglide/messages.js';

/**
 * The communication lifecycle (docs/communications.md, "Lifecycle"). Status changes happen in the
 * database function transition_communication(); this module only names and groups them.
 */
export type CommStatus = Database['public']['Enums']['comm_status'];

export type CommAction =
	| 'submit'
	| 'withdraw'
	| 'approve'
	| 'reject'
	| 'queue'
	| 'start_production'
	| 'mark_sent'
	| 'archive';

export const COMM_ACTIONS: readonly CommAction[] = [
	'submit',
	'withdraw',
	'approve',
	'reject',
	'queue',
	'start_production',
	'mark_sent',
	'archive'
];

/** The creator can still change it. */
export const EDITABLE_STATUSES: readonly CommStatus[] = ['draft', 'rejected'];
export const isEditable = (s: CommStatus) => EDITABLE_STATUSES.includes(s);

/** Sidebar lists and the statuses they show. */
export type CommList = 'drafts' | 'pending' | 'submitted' | 'archive' | 'approvals';

export const LIST_STATUSES: Record<CommList, readonly CommStatus[]> = {
	drafts: ['draft'],
	pending: ['pending_approval', 'rejected'],
	submitted: ['waiting', 'queued', 'in_production', 'sent'],
	archive: ['archived'],
	approvals: ['pending_approval']
};

/** Sidebar href of each list. */
export const LIST_HREF: Record<CommList, string> = {
	drafts: '/communications/drafts',
	pending: '/communications/pending',
	submitted: '/communications/submitted',
	archive: '/communications/archive',
	approvals: '/communications/approvals'
};

/** The creator's list a communication appears in. */
export function listOf(status: CommStatus): Exclude<CommList, 'approvals'> {
	if (status === 'draft') return 'drafts';
	if (status === 'pending_approval' || status === 'rejected') return 'pending';
	if (status === 'archived') return 'archive';
	return 'submitted';
}

export const statusLabel: Record<CommStatus, () => string> = {
	draft: m.comm_status_draft,
	pending_approval: m.comm_status_pending_approval,
	rejected: m.comm_status_rejected,
	waiting: m.comm_status_waiting,
	queued: m.comm_status_queued,
	in_production: m.comm_status_in_production,
	sent: m.comm_status_sent,
	archived: m.comm_status_archived
};

export const statusVariant: Record<CommStatus, BadgeVariant> = {
	draft: 'outline',
	pending_approval: 'secondary',
	rejected: 'destructive',
	waiting: 'secondary',
	queued: 'secondary',
	in_production: 'secondary',
	sent: 'default',
	archived: 'outline'
};

/** History event names (communication_events.action). */
export const eventLabel: Record<string, () => string> = {
	created: m.comm_event_created,
	submitted: m.comm_event_submitted,
	withdrawn: m.comm_event_withdrawn,
	approved: m.comm_event_approved,
	rejected: m.comm_event_rejected,
	queued: m.comm_event_queued,
	production_started: m.comm_event_production_started,
	sent: m.comm_event_sent,
	archived: m.comm_event_archived
};

/** Which actions a user can take, given the communication and what the user may do. */
export function availableActions(opts: {
	status: CommStatus;
	isCreator: boolean;
	canApprove: boolean;
	canRunProduction: boolean;
}): CommAction[] {
	const { status, isCreator, canApprove, canRunProduction } = opts;
	const out: CommAction[] = [];
	if (status === 'pending_approval' && isCreator) out.push('withdraw');
	if (status === 'pending_approval' && canApprove) out.push('reject', 'approve');
	if (status === 'waiting' && canRunProduction) out.push('queue');
	if (status === 'queued' && canRunProduction) out.push('start_production');
	if (status === 'in_production' && canRunProduction) out.push('mark_sent');
	if (status === 'sent' && isCreator) out.push('archive');
	return out;
}
