/** How the preview describes a content area (see document-preview.svelte). */
export type AreaDescription = {
	/** Accessible name, e.g. "Edit Introduction". */
	action: string;
	/** Hover text, e.g. "Policy conditions · choose up to 3". */
	hint: string;
	/** Shown in an empty area, e.g. "Closing text: choose one". */
	placeholder: string;
	/** The area needs attention (required and empty, or invalid). */
	problem: boolean;
};

/** A row of the Text areas list (see text-area-list.svelte). */
export type AreaRow = {
	key: string;
	label: string;
	type: 'editable' | 'choice-single' | 'choice-multiple' | 'choice-optional';
	/** e.g. "editable", "choose up to 3". */
	hint: string;
	status: { text: string; tone: 'neutral' | 'modified' | 'problem' };
};
