import { historyActions, historyLoad } from '#lib/server/content/pages.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => historyLoad('snippet', event);
export const actions = historyActions('snippet') satisfies Actions;
