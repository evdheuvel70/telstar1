import { error, json } from '@sveltejs/kit';
import { getLocale } from '#lib/paraglide/runtime.js';
import { loadHelpPage } from '#lib/server/help.js';
import type { RequestHandler } from './$types';

/** One help page as HTML, in the user's language: what the Help sheet shows. */
export const GET: RequestHandler = ({ locals, params }) => {
	if (!locals.user) error(401);
	const page = loadHelpPage(params.topic, getLocale());
	if (!page) error(404, 'Help topic not found');
	return json(page);
};
