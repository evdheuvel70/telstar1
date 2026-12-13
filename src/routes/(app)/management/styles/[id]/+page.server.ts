import { editorActions, editorLoad } from '#lib/server/content/pages.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => editorLoad('style', event);
export const actions = editorActions('style') satisfies Actions;
