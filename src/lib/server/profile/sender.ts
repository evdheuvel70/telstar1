import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/database.types.js';

/**
 * Profile data as the "sender" field type will hand it to Handlebars (a sender partial renders
 * e.g. `{{sender.name}}`, `{{sender.jobTitle}}`, `<img src="{{sender.signature}}">`).
 * When a user sends on behalf of someone else, this is that other person's data.
 */
export type SenderProfile = {
	name: string;
	jobTitle: string;
	email: string;
	phone: string;
	/** Signature image as a data URI, so rendering (Gotenberg, email) needs no storage access. */
	signature: string | null;
};

/**
 * Sender data for a user. RLS limits this to the current user and people who share a tenant
 * with them; returns null when the profile cannot be read.
 */
export async function loadSenderProfile(
	supabase: SupabaseClient<Database>,
	userId: string
): Promise<SenderProfile | null> {
	const { data: profile } = await supabase
		.from('profiles')
		.select('full_name, job_title, email, phone, signature_path')
		.eq('id', userId)
		.maybeSingle();
	if (!profile) return null;

	let signature: string | null = null;
	if (profile.signature_path) {
		const { data: blob } = await supabase.storage
			.from('signatures')
			.download(profile.signature_path);
		if (blob) {
			const base64 = Buffer.from(await blob.arrayBuffer()).toString('base64');
			signature = `data:${blob.type || 'image/png'};base64,${base64}`;
		}
	}

	return {
		name: profile.full_name,
		jobTitle: profile.job_title,
		email: profile.email,
		phone: profile.phone,
		signature
	};
}
