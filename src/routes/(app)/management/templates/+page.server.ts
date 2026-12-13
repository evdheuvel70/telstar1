import { listActions, listLoad } from '#lib/server/content/pages.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => listLoad('template', event);
export const actions = listActions('template') satisfies Actions;
