import { compareLoad } from '#lib/server/content/pages.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => compareLoad('template', event);
