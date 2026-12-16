import { m } from '#lib/paraglide/messages.js';
import type { HelpGroup } from './topics.js';

export function helpGroupLabel(group: HelpGroup): string {
	switch (group) {
		case 'communications':
			return m.help_group_communications();
		case 'management':
			return m.help_group_management();
		case 'designer':
			return m.help_group_designer();
		case 'settings':
			return m.help_group_settings();
	}
}
