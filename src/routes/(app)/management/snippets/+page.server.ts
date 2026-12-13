import { listActions, listLoad } from '#lib/server/content/pages.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => listLoad('snippet', event);
export const actions = listActions('snippet') satisfies Actions;
