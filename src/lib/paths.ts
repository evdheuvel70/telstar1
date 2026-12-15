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

/** The new-communication flow. Drafts live under /communications/drafts. */
export const communicationPaths = {
	new: () => appPath('/communications/new'),
	drafts: () => appPath('/communications/drafts'),
	draft: (id: string) => appPath(`/communications/drafts/${id}`),
	data: (id: string) => appPath(`/communications/drafts/${id}/data`),
	sampleCsv: (id: string, delimiter: 'comma' | 'semicolon') =>
		appPath(`/communications/drafts/${id}/data/sample.csv`) + `?delimiter=${delimiter}`,
	mapping: (id: string) => appPath(`/communications/drafts/${id}/mapping`),
	fields: (id: string) => appPath(`/communications/drafts/${id}/fields`),
	submit: (id: string) => appPath(`/communications/drafts/${id}/submit`),
	view: (id: string) => appPath(`/communications/${id}`),
	list: (href: string) => appPath(href)
};

/** Where a communication opens: its draft pages while it can be changed, else its overview. */
export const communicationHref = (c: { id: string; status: string }) =>
	c.status === 'draft' || c.status === 'rejected'
		? communicationPaths.draft(c.id)
		: communicationPaths.view(c.id);
