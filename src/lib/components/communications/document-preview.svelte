<!--
	Read-only document preview of the Fill in fields step. Content areas (rendered with their
	data-area-id, see expandAreas with preview: true) get a dashed blue outline and a round blue
	badge on the upper right corner: a pencil for editable text, a checklist for multiple choice,
	a radio dot for single choice, a switch for an optional paragraph. Clicking an area, or
	pressing Enter on it, selects it. The page is updated in place, so typing does not reload the
	frame or lose its scroll position. No scripts run inside the frame.
-->
<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { AreaDescription } from './fill-types.js';

	type Props = {
		/** The whole document (doctype, head with styles, body). */
		html: string;
		selected: string | null;
		describe: (areaId: string) => AreaDescription | null;
		onselect: (areaId: string) => void;
		class?: string;
	};
	let { html, selected, describe, onselect, class: className }: Props = $props();

	let frame: HTMLIFrameElement | undefined = $state();
	let loadedHead = $state('');
	/** Bumped on every load of the frame, so the effects below run against the new document. */
	let loads = $state(0);

	const svg = (body: string) =>
		`url("data:image/svg+xml,${encodeURIComponent(
			`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'>${body}</svg>`
		)}")`;
	const ICONS = {
		editable: svg(
			"<path d='M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z'/>"
		),
		'choice-multiple': svg(
			"<path d='M13 5h8M13 12h8M13 19h8'/><path d='m3 17 2 2 4-4'/><path d='m3 7 2 2 4-4'/>"
		),
		'choice-single': svg(
			"<circle cx='12' cy='12' r='9'/><circle cx='12' cy='12' r='2.5' fill='white'/>"
		),
		'choice-optional': svg(
			"<rect x='2' y='6' width='20' height='12' rx='6'/><circle cx='16' cy='12' r='2.5'/>"
		)
	};

	/** Styles for the areas, added to the document's head. */
	const AREA_CSS = `
[data-area-id] { position: relative; outline: 1.5px dashed #2563eb; outline-offset: 5px;
	border-radius: 1px; cursor: pointer; }
[data-area-id]:hover { outline-style: solid; }
[data-area-id][data-selected] { outline: 2px solid #2563eb; background: rgb(37 99 235 / 0.06); }
[data-area-id]:focus-visible { outline: 3px solid #1d4ed8; }
[data-area-id]::after { content: ''; position: absolute; top: -16px; right: -16px; width: 22px;
	height: 22px; border-radius: 999px; background: #2563eb center / 13px no-repeat;
	box-shadow: 0 0 0 2px #fff; pointer-events: none; }
[data-area-id][data-selected]::after { background-color: #1d4ed8; }
${Object.entries(ICONS)
	.map(([type, url]) => `[data-area-type="${type}"]::after { background-image: ${url}; }`)
	.join('\n')}
[data-area-id]:empty { min-height: 1.4em; }
[data-area-id]:empty::before { content: attr(data-area-placeholder); font-style: italic;
	color: #6b7280; }
[data-area-id][data-problem] { outline-color: #dc2626; }
[data-area-id][data-problem]::after { background-color: #dc2626; }
[data-area-id][data-problem]:empty::before { color: #dc2626; }
`;

	function split(doc: string): { head: string; body: string } {
		const parsed = new DOMParser().parseFromString(doc, 'text/html');
		return { head: parsed.head.innerHTML, body: parsed.body.innerHTML };
	}

	const parts = $derived(split(html));
	// The frame is loaded once per head (template styles); body changes are applied in place.
	const srcdoc = $derived(
		`<!doctype html><html><head>${parts.head}<style>${AREA_CSS}</style></head><body></body></html>`
	);
	$effect(() => {
		if (srcdoc !== loadedHead) loadedHead = srcdoc;
	});

	/** The frame's document once it shows our page (not the initial blank one). */
	function doc(): Document | null {
		void loads;
		const d = frame?.contentDocument;
		return d && loadedHead && d.head.innerHTML.includes('data-area-id') ? d : null;
	}

	function decorate(d: Document) {
		for (const el of d.querySelectorAll<HTMLElement>('[data-area-id]')) {
			const id = el.dataset.areaId!;
			const info = describe(id);
			el.tabIndex = 0;
			el.setAttribute('role', 'button');
			if (info) {
				el.setAttribute('aria-label', info.action);
				el.title = info.hint;
				el.dataset.areaPlaceholder = info.placeholder;
				el.toggleAttribute('data-problem', info.problem);
			}
			el.toggleAttribute('data-selected', id === selected);
			el.removeAttribute('data-area-label');
		}
	}

	// Body updates: replace the content, keep the scroll position, mark areas.
	$effect(() => {
		const d = doc();
		const body = parts.body;
		void describe;
		if (!d) return;
		if (d.body.innerHTML !== body) d.body.innerHTML = body;
		decorate(d);
	});

	// Bring the selected area into view when it changes.
	$effect(() => {
		const d = doc();
		if (!d || !selected) return;
		d.querySelector(`[data-area-id="${CSS.escape(selected)}"]`)?.scrollIntoView({
			block: 'nearest',
			behavior: 'smooth'
		});
	});

	function onload() {
		const d = frame?.contentDocument;
		if (!d) return;
		const pick = (target: EventTarget | null) =>
			(target as Element | null)?.closest?.('[data-area-id]') as HTMLElement | null;
		d.addEventListener('click', (e) => {
			const el = pick(e.target);
			// Links in the letter are not followed: the preview is read-only.
			if ((e.target as Element | null)?.closest?.('a')) e.preventDefault();
			if (el) {
				e.preventDefault();
				onselect(el.dataset.areaId!);
			}
		});
		d.addEventListener('keydown', (e) => {
			const el = pick(e.target);
			if (el && (e.key === 'Enter' || e.key === ' ')) {
				e.preventDefault();
				onselect(el.dataset.areaId!);
			}
		});
		loads++;
	}
</script>

<!-- allow-same-origin (without allow-scripts) lets this page reach the frame's document. -->
<iframe
	bind:this={frame}
	title={m.fill_preview()}
	sandbox="allow-same-origin"
	srcdoc={loadedHead}
	{onload}
	class={className}
></iframe>
