/**
 * Help topics: one Markdown page per screen or subject, in help/<locale>/<slug>.md (see
 * help/README.md). This list decides the order on the help index and which topic the Help
 * button opens on each screen. Titles and summaries come from the Markdown files themselves.
 */
export type HelpGroup = 'communications' | 'management' | 'designer' | 'settings';

export type HelpTopic = {
	slug: string;
	group: HelpGroup;
	/**
	 * Route ids (as in `page.route.id`) this topic explains. The Help button opens the topic
	 * with the longest matching prefix, so `/(app)/management/templates` also covers the
	 * template editor, its history and compare pages.
	 */
	routes: string[];
};

export const HELP_GROUPS: HelpGroup[] = ['communications', 'management', 'designer', 'settings'];

export const HELP_TOPICS: HelpTopic[] = [
	// Using Telstar1: creating and following communications.
	{ slug: 'getting-started', group: 'communications', routes: ['/(app)', '/(app)/help'] },
	{
		slug: 'new-communication',
		group: 'communications',
		routes: ['/(app)/communications/new', '/(app)/communications/drafts/[id]']
	},
	{
		slug: 'communication-status',
		group: 'communications',
		routes: [
			'/(app)/communications/drafts',
			'/(app)/communications/pending',
			'/(app)/communications/submitted',
			'/(app)/communications/archive',
			'/(app)/communications/[id]'
		]
	},
	{ slug: 'approvals', group: 'communications', routes: ['/(app)/communications/approvals'] },
	{ slug: 'profile', group: 'communications', routes: ['/(app)/account'] },

	// Management: the building blocks of templates.
	{ slug: 'folders-and-versions', group: 'management', routes: [] },
	{ slug: 'data-models', group: 'management', routes: ['/(app)/management/data-models'] },
	{ slug: 'templates', group: 'management', routes: ['/(app)/management/templates'] },
	{
		slug: 'snippets-and-styles',
		group: 'management',
		routes: ['/(app)/management/snippets', '/(app)/management/styles']
	},
	{ slug: 'media-library', group: 'management', routes: ['/(app)/management/media'] },

	// Designer reference: HTML, CSS and Handlebars for template authors.
	{ slug: 'template-css', group: 'designer', routes: [] },
	{ slug: 'page-backgrounds', group: 'designer', routes: [] },
	{ slug: 'handlebars', group: 'designer', routes: [] },
	{ slug: 'content-areas', group: 'designer', routes: [] },

	// System settings.
	{ slug: 'tenant-settings', group: 'settings', routes: ['/(app)/settings/tenant'] }
];

export const DEFAULT_HELP_TOPIC = 'getting-started';

export const isHelpTopic = (slug: string) => HELP_TOPICS.some((t) => t.slug === slug);

/** The topic for a screen: the one with the longest route prefix that matches, or the default. */
export function topicForRoute(routeId: string | null | undefined): string {
	let best: { slug: string; length: number } | null = null;
	for (const topic of HELP_TOPICS) {
		for (const route of topic.routes) {
			const matches = routeId === route || routeId?.startsWith(`${route}/`);
			if (matches && (!best || route.length > best.length)) {
				best = { slug: topic.slug, length: route.length };
			}
		}
	}
	return best?.slug ?? DEFAULT_HELP_TOPIC;
}
