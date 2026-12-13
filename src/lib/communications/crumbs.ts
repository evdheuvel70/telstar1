import { sectionCrumbs } from '#lib/breadcrumbs.js';
import type { Crumb } from '#lib/components/page-header/types.js';
import { communicationPaths } from '#lib/paths.js';

/** [Drafts] / draft title / step. Without a step the title is the current page. */
export function draftCrumbs(draft: { id: string; title: string }, step?: string): Crumb[] {
	const start = sectionCrumbs({
		navHref: '/communications/drafts',
		folderHref: () => communicationPaths.drafts()
	});
	return step
		? [...start, { label: draft.title, href: communicationPaths.draft(draft.id) }, { label: step }]
		: [...start, { label: draft.title }];
}
