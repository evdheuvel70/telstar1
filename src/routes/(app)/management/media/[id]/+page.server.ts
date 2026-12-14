import { detailActions, detailLoad } from '#lib/server/media/pages.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => detailLoad(event);
export const actions = detailActions satisfies Actions;
