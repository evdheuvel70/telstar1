<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { appPath } from '#lib/paths.js';
	import { page } from '$app/state';
	import type { Privilege } from '#lib/auth/privileges.js';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import { dashboardItem, visibleSections, type NavItem } from '#lib/navigation.js';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, locales, setLocale, type Locale } from '#lib/paraglide/runtime.js';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import Languages from '@lucide/svelte/icons/languages';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Rocket from '@lucide/svelte/icons/rocket';
	import UserRound from '@lucide/svelte/icons/user-round';

	type Props = {
		profile: { full_name: string; email: string };
		currentTenant: { name: string } | null;
		privileges: Privilege[];
		/** Hrefs of items with changes the user has not seen yet (red dot). */
		unseen?: string[];
	};
	let { profile, currentTenant, privileges, unseen = [] }: Props = $props();

	const sidebar = Sidebar.useSidebar();
	const homeHref = appPath('/');
	const accountHref = appPath('/account');
	const sections = $derived(visibleSections(privileges));
	const initials = $derived(
		(profile.full_name || profile.email)
			.split(/\s+/)
			.map((p) => p[0])
			.slice(0, 2)
			.join('')
			.toUpperCase()
	);
	const languageNames: Record<Locale, () => string> = { en: m.lang_en, nl: m.lang_nl };

	let logoutForm: HTMLFormElement | undefined = $state();

	afterNavigate(() => sidebar.setOpenMobile(false));

	/** Switch the interface language and keep the choice on the profile, as the profile page does. */
	async function switchLocale(locale: Locale) {
		try {
			await fetch('/api/locale', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ locale })
			});
		} catch {
			// The switch still applies to this browser through the cookie.
		}
		void setLocale(locale);
	}

	function isActive(item: NavItem) {
		const path = page.url.pathname;
		return item.href === '/'
			? path === '/'
			: path === item.href || path.startsWith(`${item.href}/`);
	}
</script>

{#snippet navLink(item: NavItem)}
	<Sidebar.MenuItem>
		<Sidebar.MenuButton isActive={isActive(item)} tooltipContent={item.label()}>
			{#snippet child({ props })}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
				<a href={appPath(item.href)} {...props}>
					<item.icon />
					<span>{item.label()}</span>
					{#if unseen.includes(item.href)}
						<span
							class="ml-auto size-2 shrink-0 rounded-full bg-red-500"
							role="img"
							aria-label={m.comm_unseen()}
						></span>
					{/if}
				</a>
			{/snippet}
		</Sidebar.MenuButton>
	</Sidebar.MenuItem>
{/snippet}

<Sidebar.Root>
	<Sidebar.Header>
		<Sidebar.Menu>
			<Sidebar.MenuItem>
				<Sidebar.MenuButton size="lg">
					{#snippet child({ props })}
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
						<a href={homeHref} {...props}>
							<div
								class="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground"
							>
								<Rocket class="size-4" />
							</div>
							<div class="grid flex-1 text-left text-sm leading-tight">
								<span class="truncate font-semibold">{m.app_name()}</span>
								<span class="truncate text-xs text-muted-foreground">
									{currentTenant?.name ?? ''}
								</span>
							</div>
						</a>
					{/snippet}
				</Sidebar.MenuButton>
			</Sidebar.MenuItem>
		</Sidebar.Menu>
	</Sidebar.Header>

	<Sidebar.Content>
		<Sidebar.Group>
			<Sidebar.Menu>
				{@render navLink(dashboardItem)}
			</Sidebar.Menu>
		</Sidebar.Group>
		{#each sections as section (section.id)}
			<Sidebar.Group>
				<Sidebar.GroupLabel>{section.label()}</Sidebar.GroupLabel>
				<Sidebar.Menu>
					{#each section.items as item (item.href)}
						{@render navLink(item)}
					{/each}
				</Sidebar.Menu>
			</Sidebar.Group>
		{/each}
	</Sidebar.Content>

	<Sidebar.Footer>
		<Sidebar.Menu>
			<Sidebar.MenuItem>
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Sidebar.MenuButton
								size="lg"
								class="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
								{...props}
							>
								<Avatar.Root class="size-8 rounded-lg">
									<Avatar.Fallback class="rounded-lg">{initials}</Avatar.Fallback>
								</Avatar.Root>
								<div class="grid flex-1 text-left text-sm leading-tight">
									<span class="truncate font-medium">{profile.full_name || profile.email}</span>
									<span class="truncate text-xs text-muted-foreground">{profile.email}</span>
								</div>
								<ChevronsUpDown class="ml-auto size-4" />
							</Sidebar.MenuButton>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content
						class="w-(--bits-dropdown-menu-anchor-width) min-w-56 rounded-lg"
						side={sidebar.isMobile ? 'bottom' : 'right'}
						align="end"
					>
						<DropdownMenu.Label class="text-xs font-normal text-muted-foreground">
							{profile.email}
						</DropdownMenu.Label>
						<DropdownMenu.Separator />
						<DropdownMenu.Item>
							{#snippet child({ props })}
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
								<a href={accountHref} {...props}>
									<UserRound />
									{m.user_menu_account()}
								</a>
							{/snippet}
						</DropdownMenu.Item>
						<DropdownMenu.Separator />
						<DropdownMenu.Label
							class="flex items-center gap-2 text-xs font-normal text-muted-foreground"
						>
							<Languages class="size-3.5" />
							{m.user_menu_language()}
						</DropdownMenu.Label>
						{#each locales as locale (locale)}
							<DropdownMenu.Item
								onSelect={() => switchLocale(locale)}
								disabled={locale === getLocale()}
							>
								<span class="pl-6">{languageNames[locale]()}</span>
							</DropdownMenu.Item>
						{/each}
						<DropdownMenu.Separator />
						<DropdownMenu.Item onSelect={() => logoutForm?.requestSubmit()}>
							<LogOut />
							{m.logout()}
						</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
				<form method="POST" action="/logout" bind:this={logoutForm} class="hidden"></form>
			</Sidebar.MenuItem>
		</Sidebar.Menu>
	</Sidebar.Footer>
</Sidebar.Root>
