import type { Component } from 'svelte';

/** One breadcrumb level. Only the first item shows an icon (the sidebar item's icon). */
export type Crumb = { label: string; href?: string; icon?: Component };
