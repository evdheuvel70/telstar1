import { error, fail } from '@sveltejs/kit';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';
import type { CommAction } from '#lib/communications/lifecycle.js';

type Client = SupabaseClient<Database>;

/**
 * Runs a lifecycle step through transition_communication(). Expected refusals (not allowed, wrong
 * status, missing notes) come back as a form failure; anything else is a server error.
 */
export async function runTransition(
	supabase: Client,
	communicationId: string,
	action: CommAction,
	notes?: string | null
) {
	const { data, error: err } = await supabase.rpc('transition_communication', {
		p_communication_id: communicationId,
		p_action: action,
		p_notes: notes ?? null
	});
	if (err) {
		if (err.code === '42501') return { failure: fail(403, { error: 'not_allowed' as const }) };
		if (err.code === '55000') return { failure: fail(409, { error: 'wrong_status' as const }) };
		if (err.code === '22023') return { failure: fail(400, { error: 'notes_required' as const }) };
		if (err.code === 'P0002') error(404);
		error(500, err.message);
	}
	return { status: data };
}

/** Text of an optional form field, trimmed and capped. */
export function formText(form: FormData, name: string, max = 4000): string {
	const raw = form.get(name);
	return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}
