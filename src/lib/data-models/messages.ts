import { m } from '#lib/paraglide/messages.js';
import type { FieldSource, FieldType } from './definition.js';
import type { ValidationIssue } from './definition.js';

export const fieldTypeLabel: Record<FieldType, () => string> = {
	text: m.dm_type_text,
	number: m.dm_type_number,
	date: m.dm_type_date,
	boolean: m.dm_type_boolean,
	email: m.dm_type_email,
	list: m.dm_type_list
};

export const fieldSourceLabel: Record<FieldSource, () => string> = {
	data: m.dm_source_data,
	userinput: m.dm_source_userinput
};

const inputTypeLabels: Record<string, () => string> = {
	plain: m.dm_input_plain,
	multiline: m.dm_input_multiline,
	richtext: m.dm_input_richtext,
	number: m.dm_input_number,
	date: m.dm_input_date,
	checkbox: m.dm_input_checkbox,
	email: m.dm_input_email,
	select: m.dm_input_select,
	radio: m.dm_input_radio
};

export function inputTypeLabel(key: string): string {
	return inputTypeLabels[key]?.() ?? key;
}

/** Messages for error codes returned by form actions. */
export function actionErrorMessage(code: string | undefined, detail?: string): string {
	switch (code) {
		case 'folder_name_missing':
			return m.folder_error_name_missing();
		case 'folder_name_taken':
			return m.folder_error_name_taken();
		case 'folder_not_empty':
			return m.folder_error_not_empty();
		case 'folder_invalid_parent':
			return m.folder_error_invalid_parent();
		case 'model_name_missing':
			return m.dm_error_name_missing();
		case 'model_name_taken':
			return m.dm_error_name_taken();
		case 'conflict':
			return m.dm_error_conflict();
		case 'invalid_definition':
			return m.dm_error_invalid();
		case 'in_use':
			return m.dm_error_in_use();
		case undefined:
			return '';
		default:
			return detail ? `${m.common_error_unexpected()} (${detail})` : m.common_error_unexpected();
	}
}

export function issueMessage(issue: ValidationIssue): string {
	const name = issue.detail ?? '';
	switch (issue.code) {
		case 'name_missing':
			return m.dm_issue_name_missing();
		case 'name_invalid':
			return m.dm_issue_name_invalid({ name });
		case 'name_duplicate':
			return m.dm_issue_name_duplicate({ name });
		case 'label_missing':
			return m.dm_issue_label_missing();
		case 'options_missing':
			return m.dm_issue_options_missing();
		case 'option_value_missing':
			return m.dm_issue_option_value_missing();
		case 'option_value_duplicate':
			return m.dm_issue_option_value_duplicate({ value: name });
		case 'group_title_missing':
			return m.dm_issue_group_title_missing();
		case 'pattern_invalid':
			return m.dm_issue_pattern_invalid();
		case 'range_invalid':
			return m.dm_issue_range_invalid();
		case 'default_invalid':
			return m.dm_issue_default_invalid();
	}
}

export function formatDateTime(iso: string, locale: string): string {
	return new Intl.DateTimeFormat(locale === 'nl' ? 'nl-NL' : 'en-GB', {
		dateStyle: 'medium',
		timeStyle: 'short'
	}).format(new Date(iso));
}

/** Error message from a form action result (`form` prop), or '' when there is none. */
export function formErrorMessage(form: unknown, action?: string): string {
	const f = form as { action?: string; error?: string; detail?: string } | null | undefined;
	if (!f?.error || (action && f.action !== action)) return '';
	return actionErrorMessage(f.error, f.detail);
}
