import { resolve } from '$app/paths';
import type { Path } from '$app/types';

/**
 * resolve() for paths inside the app. The (app) route group makes svelte-check reject plain
 * pathnames (see app-sidebar.svelte), hence the cast in one place.
 */
export function appPath(path: string): string {
	return resolve(path as Path);
}

export const dataModelPaths = {
	list: (folderId?: string | null) =>
		appPath('/management/data-models') + (folderId ? `?folder=${folderId}` : ''),
	editor: (id: string) => appPath(`/management/data-models/${id}`),
	history: (id: string) => appPath(`/management/data-models/${id}/history`),
	compare: (id: string, from: number, to: number) =>
		appPath(`/management/data-models/${id}/compare`) + `?from=${from}&to=${to}`,
	sampleCsv: (id: string, delimiter: 'comma' | 'semicolon') =>
		appPath(`/management/data-models/${id}/sample.csv`) + `?delimiter=${delimiter}`,
	exportJson: (id: string) => appPath(`/management/data-models/${id}/export.json`)
};
