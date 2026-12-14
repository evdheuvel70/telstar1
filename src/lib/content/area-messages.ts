import type { Component } from 'svelte';
import CircleDot from '@lucide/svelte/icons/circle-dot';
import CircleHelp from '@lucide/svelte/icons/circle-help';
import ListChecks from '@lucide/svelte/icons/list-checks';
import Pencil from '@lucide/svelte/icons/pencil';
import ToggleRight from '@lucide/svelte/icons/toggle-right';
import { m } from '#lib/paraglide/messages.js';
import type { AreaIssue, ChoiceMode, ContentArea, Formatting } from './areas.js';

/** Icon of an area in lists: pencil for editable, by mode for choices (as in the preview badge). */
export function areaIcon(a: Pick<ContentArea, 'type' | 'mode'>): Component {
	if (a.type === 'editable') return Pencil;
	if (a.type !== 'choice') return CircleHelp;
	if (a.mode === 'multiple') return ListChecks;
	if (a.mode === 'optional') return ToggleRight;
	return CircleDot;
}

export function areaTypeLabel(a: Pick<ContentArea, 'type' | 'mode'>): string {
	if (a.type === 'editable') return m.ca_type_editable();
	if (a.type !== 'choice') return a.type || '?';
	return choiceModeLabel[a.mode as ChoiceMode]?.() ?? m.ca_type_choice();
}

export const choiceModeLabel: Record<ChoiceMode, () => string> = {
	single: m.ca_mode_single,
	multiple: m.ca_mode_multiple,
	optional: m.ca_mode_optional
};
export const choiceModeHint: Record<ChoiceMode, () => string> = {
	single: m.ca_mode_single_hint,
	multiple: m.ca_mode_multiple_hint,
	optional: m.ca_mode_optional_hint
};

export const formattingLabel: Record<Formatting, () => string> = {
	plain: m.ca_formatting_plain,
	basic: m.ca_formatting_basic,
	extended: m.ca_formatting_extended
};
export const formattingHint: Record<Formatting, () => string> = {
	plain: m.ca_formatting_plain_hint,
	basic: m.ca_formatting_basic_hint,
	extended: m.ca_formatting_extended_hint
};

export function areaIssueMessage(issue: AreaIssue): string {
	const option = issue.option ?? 0;
	switch (issue.code) {
		case 'name_missing':
			return m.ca_issue_name_missing();
		case 'name_invalid':
			return m.ca_issue_name_invalid();
		case 'name_duplicate':
			return m.ca_issue_name_duplicate();
		case 'name_is_field':
			return m.ca_issue_name_is_field();
		case 'type_unknown':
			return m.ca_issue_type_unknown();
		case 'mode_unknown':
			return m.ca_issue_mode_unknown();
		case 'formatting_unknown':
			return m.ca_issue_formatting_unknown();
		case 'number_invalid':
			return m.ca_issue_number_invalid();
		case 'min_max':
			return m.ca_issue_min_max();
		case 'snippet_missing':
			return option ? m.ca_issue_option_snippet_missing({ option }) : m.ca_issue_snippet_missing();
		case 'version_missing':
			return option ? m.ca_issue_option_version_missing({ option }) : m.ca_issue_version_missing();
		case 'folder_missing':
			return m.ca_issue_folder_missing();
		case 'no_options':
			return m.ca_issue_no_options();
		case 'option_empty':
			return m.ca_issue_option_empty({ option });
		case 'option_label_missing':
			return m.ca_issue_option_label_missing({ option });
		case 'inside_each':
			return m.ca_issue_inside_each({ block: '{{#each}}' });
		case 'nested':
			return m.ca_issue_nested();
		case 'no_end_tag':
			return m.ca_issue_no_end_tag();
	}
}
