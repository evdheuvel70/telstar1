import type { Cookies } from '@sveltejs/kit';
import { cookieMaxAge, cookieName } from '#lib/paraglide/runtime.js';

/**
 * Write the profile's interface language to Paraglide's cookie, or remove the cookie when no
 * language is chosen (the browser's language applies then).
 */
export function setLocaleCookie(cookies: Cookies, locale: string | null) {
	if (locale) {
		// Not httpOnly: Paraglide reads it in the browser too.
		cookies.set(cookieName, locale, {
			path: '/',
			maxAge: cookieMaxAge,
			httpOnly: false,
			sameSite: 'lax'
		});
	} else {
		cookies.delete(cookieName, { path: '/' });
	}
}
