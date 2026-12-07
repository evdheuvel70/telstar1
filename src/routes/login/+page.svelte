<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	let submitting = $state(false);
</script>

<svelte:head><title>{m.login_title()} · Telstar1</title></svelte:head>

<div class="flex min-h-svh items-center justify-center bg-muted p-6">
	<Card.Root class="w-full max-w-sm">
		<Card.Header>
			<Card.Title class="text-2xl">{m.login_title()}</Card.Title>
			<Card.Description>{m.login_subtitle()}</Card.Description>
		</Card.Header>
		<Card.Content>
			<form
				method="POST"
				class="grid gap-4"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						await update();
						submitting = false;
					};
				}}
			>
				<input
					type="hidden"
					name="redirectTo"
					value={page.url.searchParams.get('redirectTo') ?? '/'}
				/>
				<div class="grid gap-2">
					<Label for="email">{m.login_email()}</Label>
					<Input
						id="email"
						name="email"
						type="email"
						autocomplete="username"
						required
						value={form?.email ?? ''}
					/>
				</div>
				<div class="grid gap-2">
					<Label for="password">{m.login_password()}</Label>
					<Input
						id="password"
						name="password"
						type="password"
						autocomplete="current-password"
						required
					/>
				</div>
				{#if form?.error}
					<p class="text-sm text-destructive" role="alert">
						{form.error === 'missing' ? m.login_missing() : m.login_error()}
					</p>
				{/if}
				<Button type="submit" class="w-full" disabled={submitting}>{m.login_submit()}</Button>
			</form>
		</Card.Content>
	</Card.Root>
</div>
