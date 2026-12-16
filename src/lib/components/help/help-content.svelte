<script lang="ts">
	/**
	 * A rendered help page (HTML from help/<locale>/<slug>.md, made on the server from our own
	 * Markdown files, so it is trusted). Clicks on links to other help topics go to `onTopic`
	 * when given, so the Help sheet can show them in place.
	 */
	type Props = {
		html: string;
		onTopic?: (slug: string, hash: string) => void;
		class?: string;
	};
	let { html, onTopic, class: className = '' }: Props = $props();

	function click(event: MouseEvent) {
		if (!onTopic || event.defaultPrevented || event.button !== 0) return;
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-help-topic]');
		if (!link) return;
		event.preventDefault();
		onTopic(link.dataset.helpTopic ?? '', link.dataset.helpHash ?? '');
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="help-prose {className}" onclick={click}>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- trusted: rendered from our own help files -->
	{@html html}
</div>

<style>
	.help-prose {
		font-size: 0.875rem;
		line-height: 1.6;
	}
	.help-prose :global(h2) {
		margin: 1.75rem 0 0.5rem;
		font-size: 1.125rem;
		font-weight: 600;
		scroll-margin-top: 1rem;
	}
	.help-prose :global(h3) {
		margin: 1.25rem 0 0.375rem;
		font-size: 1rem;
		font-weight: 600;
		scroll-margin-top: 1rem;
	}
	.help-prose :global(h2:first-child),
	.help-prose :global(h3:first-child) {
		margin-top: 0;
	}
	.help-prose :global(p),
	.help-prose :global(ul),
	.help-prose :global(ol),
	.help-prose :global(pre),
	.help-prose :global(table),
	.help-prose :global(blockquote) {
		margin: 0 0 0.75rem;
	}
	.help-prose :global(ul) {
		list-style: disc;
		padding-left: 1.25rem;
	}
	.help-prose :global(ol) {
		list-style: decimal;
		padding-left: 1.25rem;
	}
	.help-prose :global(li) {
		margin: 0.125rem 0;
	}
	.help-prose :global(li > ul),
	.help-prose :global(li > ol) {
		margin: 0.125rem 0 0;
	}
	.help-prose :global(a) {
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	.help-prose :global(strong) {
		font-weight: 600;
	}
	.help-prose :global(code) {
		border-radius: 0.25rem;
		background: var(--muted);
		padding: 0.05rem 0.3rem;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 0.8125rem;
	}
	.help-prose :global(pre) {
		overflow-x: auto;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--muted);
		padding: 0.75rem 1rem;
		line-height: 1.5;
		tab-size: 4;
	}
	.help-prose :global(pre code) {
		background: none;
		padding: 0;
	}
	.help-prose :global(table) {
		display: block;
		overflow-x: auto;
		border-collapse: collapse;
	}
	.help-prose :global(th),
	.help-prose :global(td) {
		border: 1px solid var(--border);
		padding: 0.375rem 0.625rem;
		text-align: left;
		vertical-align: top;
	}
	.help-prose :global(th) {
		background: var(--muted);
		font-weight: 600;
	}
	.help-prose :global(blockquote) {
		border-left: 3px solid var(--border);
		padding-left: 0.875rem;
		color: var(--muted-foreground);
	}
	.help-prose :global(hr) {
		margin: 1.5rem 0;
		border-color: var(--border);
	}
</style>
