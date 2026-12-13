import { editorActions, editorLoad } from '#lib/server/content/pages.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => editorLoad('template', event);
export const actions = editorActions('template') satisfies Actions;
