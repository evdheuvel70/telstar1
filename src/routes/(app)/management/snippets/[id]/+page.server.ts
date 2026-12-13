import { editorActions, editorLoad } from '#lib/server/content/pages.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => editorLoad('snippet', event);
export const actions = editorActions('snippet') satisfies Actions;
