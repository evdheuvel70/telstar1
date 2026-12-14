import { Editor, Node, mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import type { Formatting } from '#lib/content/areas.js';

/**
 * TipTap set-up for content area text (docs/interactive-content.md, 3.4): the formatting
 * profile decides which nodes and marks exist, so pasted content is reduced to what the area
 * allows. Data fields are inline chips that cannot be partly edited.
 */

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		fieldChip: { insertField: (expr: string) => ReturnType };
	}
}

export const FieldChip = Node.create<{ label: (expr: string) => string }>({
	name: 'fieldChip',
	group: 'inline',
	inline: true,
	atom: true,
	selectable: true,
	addOptions() {
		return { label: (expr: string) => expr };
	},
	addAttributes() {
		return {
			expr: {
				default: '',
				parseHTML: (el) => el.getAttribute('data-field') ?? '',
				renderHTML: (attrs) => ({ 'data-field': attrs.expr as string })
			}
		};
	},
	parseHTML() {
		return [{ tag: 'span[data-field]' }];
	},
	// Stored form: an empty span; the label is only shown in the editor.
	renderHTML({ HTMLAttributes }) {
		return ['span', mergeAttributes(HTMLAttributes)];
	},
	renderText() {
		return '';
	},
	addNodeView() {
		return ({ node }) => {
			const dom = document.createElement('span');
			dom.className = 'field-chip';
			dom.contentEditable = 'false';
			dom.textContent = this.options.label(node.attrs.expr as string);
			return { dom };
		};
	},
	addCommands() {
		return {
			insertField:
				(expr: string) =>
				({ commands }) =>
					commands.insertContent({ type: this.name, attrs: { expr } })
		};
	}
});

export type AreaEditorOptions = {
	element: HTMLElement;
	formatting: Formatting;
	/** Stored form (see rich-text.ts). */
	content: string;
	label: (expr: string) => string;
	ariaLabel: string;
	onUpdate: (html: string) => void;
	onTransaction: () => void;
};

export function createAreaEditor(o: AreaEditorOptions): Editor {
	const basic = o.formatting !== 'plain';
	const extended = o.formatting === 'extended';
	return new Editor({
		element: o.element,
		content: o.content,
		extensions: [
			StarterKit.configure({
				bold: basic ? {} : false,
				italic: basic ? {} : false,
				underline: basic ? {} : false,
				bulletList: basic ? {} : false,
				orderedList: basic ? {} : false,
				listItem: basic ? {} : false,
				listKeymap: basic ? {} : false,
				heading: extended ? { levels: [3, 4] } : false,
				link: extended ? { openOnClick: false, autolink: true } : false,
				code: false,
				codeBlock: false,
				blockquote: false,
				strike: false,
				horizontalRule: false,
				trailingNode: false
			}),
			...(extended ? [TableKit.configure({ table: { resizable: false } })] : []),
			FieldChip.configure({ label: o.label })
		],
		editorProps: {
			attributes: {
				class: 'area-editor-content',
				'aria-label': o.ariaLabel,
				'aria-multiline': 'true',
				role: 'textbox'
			}
		},
		onUpdate: ({ editor }) => o.onUpdate(editor.isEmpty ? '' : editor.getHTML()),
		onTransaction: () => o.onTransaction()
	});
}
