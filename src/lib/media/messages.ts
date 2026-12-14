import { actionErrorMessage } from '#lib/data-models/messages.js';
import { m } from '#lib/paraglide/messages.js';

/** Error message from a media page's form action result, or '' when there is none. */
export function mediaErrorMessage(form: unknown, action?: string): string {
	const f = form as { action?: string; error?: string; detail?: string } | null | undefined;
	if (!f?.error || (action && f.action !== action)) return '';
	switch (f.error) {
		case 'name_missing':
			return m.dm_error_name_missing();
		case 'name_taken':
			return m.med_error_name_taken();
		case 'file_missing':
			return m.med_error_file_missing();
		case 'file_too_large':
			return m.med_error_file_too_large();
		case 'file_type':
			return m.med_error_file_type();
		case 'conflict':
			return m.med_error_conflict();
		default:
			// Folder errors and unexpected ones are shared with the other sections.
			return actionErrorMessage(f.error, f.detail);
	}
}
