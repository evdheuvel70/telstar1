import { listActions, listLoad } from '#lib/server/media/pages.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => listLoad(event);
export const actions = listActions satisfies Actions;
