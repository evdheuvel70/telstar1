import type { VersionedResource } from '#lib/versioning/types.js';
import { m } from '#lib/paraglide/messages.js';
import { toast } from '#lib/components/ui/toast/index.js';

/** The version a comment dialog is for. Captured when the dialog is opened, never derived later. */
export type VersionRef = {
	resourceType: VersionedResource;
	resourceId: string;
	versionNo: number;
};

export const commentDialog = $state<{ open: boolean; target: VersionRef | null; comment: string }>({
	open: false,
	target: null,
	comment: ''
});

/** Opens the shared Add/Edit version comment dialog (mounted once in the app layout). */
export function openVersionComment(target: VersionRef, comment = '') {
	commentDialog.target = { ...target };
	commentDialog.comment = comment;
	commentDialog.open = true;
}

/**
 * Confirmation after saving a version: "Version 7 saved successfully. Add comment". The action
 * keeps the resource and version it was shown for, even if more versions are saved meanwhile.
 */
export function notifyVersionSaved(target: VersionRef) {
	const ref = { ...target };
	toast.success(m.vs_saved_toast({ version: ref.versionNo }), {
		duration: 8000,
		action: { label: m.vs_add_comment(), onClick: () => openVersionComment(ref) }
	});
}
