import { error } from '@sveltejs/kit';
import { getLocale } from '#lib/paraglide/runtime.js';
import { loadHelpIndex, loadHelpPage } from '#lib/server/help.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const locale = getLocale();
	const page = loadHelpPage(params.topic, locale);
	if (!page) error(404, 'Help topic not found');
	return { page, index: loadHelpIndex(locale) };
};
