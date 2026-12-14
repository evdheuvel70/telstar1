import { error, json } from '@sveltejs/kit';
import { isLocale } from '#lib/paraglide/runtime.js';
import { setLocaleCookie } from '#lib/server/locale.js';
import type { RequestHandler } from './$types';

/**
 * Save the interface language on the user's profile and in the language cookie.
 * Body: { locale }. Used by the language switch in the sidebar's user menu, so that the
 * choice sticks at the next login, the same as choosing it on the profile page.
 */
export const POST: RequestHandler = async ({ locals, cookies, request }) => {
	const user = locals.user;
	if (!user) error(401);

	let locale: unknown;
	try {
		({ locale } = (await request.json()) as { locale?: unknown });
	} catch {
		error(400, 'Invalid request');
	}
	if (typeof locale !== 'string' || !isLocale(locale)) error(400, 'Invalid request');

	const { error: err } = await locals.supabase
		.from('profiles')
		.update({ locale })
		.eq('id', user.id);
	if (err) error(500, err.message);

	setLocaleCookie(cookies, locale);
	return json({ locale });
};
