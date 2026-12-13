import { resolve } from '$app/paths';

/**
 * resolve() for paths inside the app, typed as a plain string function. The generated route
 * types are a large union; once the app has enough routes TypeScript can no longer match a
 * dynamic path against it, so the cast lives here, in one place.
 */
const resolvePath = resolve as unknown as (path: string) => string;

export function appPath(path: string): string {
	return resolvePath(path);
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
