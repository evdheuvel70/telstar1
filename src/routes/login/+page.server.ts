import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';

/** Only allow redirects to paths within this app. */
function safeRedirect(target: FormDataEntryValue | null): string {
	const value = typeof target === 'string' ? target : '';
	return value.startsWith('/') && !value.startsWith('//') ? value : '/';
}

export const actions = {
	default: async ({ request, locals }) => {
		const form = await request.formData();
		const emailValue = form.get('email');
		const passwordValue = form.get('password');
		const email = typeof emailValue === 'string' ? emailValue.trim() : '';
		const password = typeof passwordValue === 'string' ? passwordValue : '';

		if (!email || !password) return fail(400, { email, error: 'missing' as const });

		const { error } = await locals.supabase.auth.signInWithPassword({ email, password });
		if (error) return fail(400, { email, error: 'invalid' as const });

		redirect(303, safeRedirect(form.get('redirectTo')));
	}
} satisfies Actions;
