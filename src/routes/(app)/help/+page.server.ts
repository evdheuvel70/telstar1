import { getLocale } from '#lib/paraglide/runtime.js';
import { loadHelpIndex } from '#lib/server/help.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ index: loadHelpIndex(getLocale()) });
