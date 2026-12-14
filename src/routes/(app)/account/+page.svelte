<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import Building2 from '@lucide/svelte/icons/building-2';
	import ImageOff from '@lucide/svelte/icons/image-off';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Upload from '@lucide/svelte/icons/upload';
	import UserRound from '@lucide/svelte/icons/user-round';
	import { PageHeader } from '#lib/components/page-header/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { NativeSelect } from '#lib/components/ui/native-select/index.js';
	import { toast } from '#lib/components/ui/toast/index.js';
	import { m } from '#lib/paraglide/messages.js';
	import { locales, setLocale, type Locale } from '#lib/paraglide/runtime.js';
	import { SIGNATURE_ACCEPT, SIGNATURE_MAX_BYTES } from '#lib/profile/signature.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const crumbs = [{ label: m.account_title(), icon: UserRound }];
	const languageNames: Record<Locale, () => string> = { en: m.lang_en, nl: m.lang_nl };
	const maxMb = SIGNATURE_MAX_BYTES / 1024 / 1024;

	// svelte-ignore state_referenced_locally
	let details = $state({ ...data.details });
	// svelte-ignore state_referenced_locally
	let locale = $state(data.locale ?? 'auto');
	let savingDetails = $state(false);
	let savingLocale = $state(false);
	let uploading = $state(false);
	let signatureForm = $state<HTMLFormElement>();
	let fileInput = $state<HTMLInputElement>();

	type DetailErrors = Partial<Record<keyof typeof details, string>>;
	const errors: DetailErrors = $derived(
		(form?.action === 'details' && 'errors' in form ? form.errors : undefined) ?? {}
	);
	const dirty = $derived(
		(Object.keys(details) as (keyof typeof details)[]).some((k) => details[k] !== data.details[k])
	);

	function fieldError(code: string | undefined): string {
		switch (code) {
			case 'required':
				return m.account_error_required();
			case 'invalid':
				return m.account_error_invalid();
			case 'too_long':
				return m.account_error_too_long();
			default:
				return '';
		}
	}

	const signatureError = $derived.by(() => {
		if (form?.action !== 'signature' || !('error' in form)) return '';
		switch (form.error) {
			case 'too_large':
				return m.account_signature_too_large({ max: maxMb });
			case 'type':
				return m.account_signature_bad_type();
			default:
				return m.account_signature_missing();
		}
	});

	const saveDetails: SubmitFunction = () => {
		savingDetails = true;
		return async ({ result, update }) => {
			await update({ reset: false });
			savingDetails = false;
			if (result.type === 'success') {
				details = { ...data.details };
				toast.success(m.account_details_saved());
			}
		};
	};

	const saveLocale: SubmitFunction = () => {
		savingLocale = true;
		return ({ result }) => {
			savingLocale = false;
			if (result.type !== 'success') {
				toast.error(m.common_error_unexpected());
				return;
			}
			// The server set (or removed) the cookie. Reload so the whole app switches language.
			if (locale === 'auto') location.reload();
			else void setLocale(locale as Locale);
		};
	};

	const submitSignature: SubmitFunction = ({ formData, cancel }) => {
		const file = formData.get('signature');
		if (file instanceof File && file.size > SIGNATURE_MAX_BYTES) {
			cancel();
			toast.error(m.account_signature_too_large({ max: maxMb }));
			if (fileInput) fileInput.value = '';
			return;
		}
		uploading = true;
		return async ({ result, update }) => {
			await update();
			uploading = false;
			if (fileInput) fileInput.value = '';
			if (result.type === 'success') {
				const removed = result.data && 'removed' in result.data;
				toast.success(removed ? m.account_signature_removed() : m.account_signature_saved());
			}
		};
	};
</script>

<svelte:head><title>{m.account_title()} · Telstar1</title></svelte:head>

<div class="grid gap-6">
	<PageHeader {crumbs} title={m.account_title()} description={m.account_description()} />

	<div class="grid max-w-3xl gap-6">
		<Card.Root>
			<Card.Header>
				<Card.Title>{m.account_details_title()}</Card.Title>
				<Card.Description>{m.account_details_description()}</Card.Description>
			</Card.Header>
			<form method="POST" action="?/details" use:enhance={saveDetails} novalidate>
				<Card.Content class="grid gap-5 sm:grid-cols-2">
					<div class="grid content-start gap-2">
						<Label for="fullName">{m.account_name()}</Label>
						<Input
							id="fullName"
							name="fullName"
							autocomplete="name"
							required
							maxlength={200}
							bind:value={details.fullName}
							aria-invalid={!!errors.fullName}
						/>
						{#if errors.fullName}
							<p class="text-sm text-destructive">{fieldError(errors.fullName)}</p>
						{/if}
					</div>
					<div class="grid content-start gap-2">
						<Label for="jobTitle">{m.account_job_title()}</Label>
						<Input
							id="jobTitle"
							name="jobTitle"
							autocomplete="organization-title"
							maxlength={200}
							bind:value={details.jobTitle}
							aria-invalid={!!errors.jobTitle}
						/>
						{#if errors.jobTitle}
							<p class="text-sm text-destructive">{fieldError(errors.jobTitle)}</p>
						{/if}
					</div>
					<div class="grid content-start gap-2">
						<Label for="email">{m.account_email()}</Label>
						<Input
							id="email"
							name="email"
							type="email"
							autocomplete="email"
							required
							maxlength={200}
							bind:value={details.email}
							aria-invalid={!!errors.email}
							aria-describedby="email-help"
						/>
						{#if errors.email}
							<p class="text-sm text-destructive">{fieldError(errors.email)}</p>
						{/if}
						<p id="email-help" class="text-sm text-muted-foreground">
							{m.account_email_help({ login: data.loginEmail })}
						</p>
					</div>
					<div class="grid content-start gap-2">
						<Label for="phone">{m.account_phone()}</Label>
						<Input
							id="phone"
							name="phone"
							type="tel"
							autocomplete="tel"
							maxlength={200}
							bind:value={details.phone}
							aria-invalid={!!errors.phone}
						/>
						{#if errors.phone}
							<p class="text-sm text-destructive">{fieldError(errors.phone)}</p>
						{/if}
					</div>
				</Card.Content>
				<Card.Footer class="justify-end gap-2">
					{#if dirty}
						<Button type="button" variant="ghost" onclick={() => (details = { ...data.details })}>
							{m.common_cancel()}
						</Button>
					{/if}
					<Button type="submit" disabled={savingDetails || !dirty}>{m.common_save()}</Button>
				</Card.Footer>
			</form>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title>{m.account_signature()}</Card.Title>
				<Card.Description>{m.account_signature_description()}</Card.Description>
			</Card.Header>
			<Card.Content class="grid gap-4">
				<div
					class="flex h-36 items-center justify-center rounded-lg border bg-white p-4"
					class:border-dashed={!data.signatureUrl}
				>
					{#if data.signatureUrl}
						<img
							src={data.signatureUrl}
							alt={m.account_signature_alt()}
							class="max-h-full max-w-full object-contain"
						/>
					{:else}
						<div class="flex flex-col items-center gap-2 text-sm text-muted-foreground">
							<ImageOff class="size-6" />
							{m.account_signature_none()}
						</div>
					{/if}
				</div>
				{#if signatureError}
					<p class="text-sm text-destructive">{signatureError}</p>
				{/if}
				<div class="flex flex-wrap items-center gap-2">
					<form
						bind:this={signatureForm}
						method="POST"
						action="?/uploadSignature"
						enctype="multipart/form-data"
						use:enhance={submitSignature}
					>
						<input
							bind:this={fileInput}
							type="file"
							name="signature"
							accept={SIGNATURE_ACCEPT}
							class="hidden"
							onchange={() => signatureForm?.requestSubmit()}
						/>
						<Button
							type="button"
							variant="outline"
							disabled={uploading}
							onclick={() => fileInput?.click()}
						>
							<Upload />
							{data.signatureUrl ? m.account_signature_replace() : m.account_signature_upload()}
						</Button>
					</form>
					{#if data.signatureUrl}
						<form method="POST" action="?/removeSignature" use:enhance={submitSignature}>
							<Button type="submit" variant="ghost" disabled={uploading}>
								<Trash2 />
								{m.account_signature_remove()}
							</Button>
						</form>
					{/if}
					<p class="text-sm text-muted-foreground sm:ml-auto">
						{m.account_signature_formats({ max: maxMb })}
					</p>
				</div>
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title>{m.account_language_title()}</Card.Title>
				<Card.Description>{m.account_language_description()}</Card.Description>
			</Card.Header>
			<form method="POST" action="?/locale" use:enhance={saveLocale}>
				<Card.Content class="flex flex-wrap items-end gap-2">
					<div class="grid w-full max-w-xs gap-2">
						<Label for="locale">{m.account_language()}</Label>
						<NativeSelect id="locale" name="locale" bind:value={locale}>
							<option value="auto">{m.account_language_auto()}</option>
							{#each locales as l (l)}
								<option value={l}>{languageNames[l]()}</option>
							{/each}
						</NativeSelect>
					</div>
					<Button type="submit" disabled={savingLocale || locale === (data.locale ?? 'auto')}>
						{m.common_save()}
					</Button>
				</Card.Content>
			</form>
		</Card.Root>

		<Card.Root>
			<Card.Header>
				<Card.Title>{m.account_tenants()}</Card.Title>
				<Card.Description>{m.account_tenants_description()}</Card.Description>
			</Card.Header>
			<Card.Content>
				{#if data.tenants.length === 0}
					<p class="text-sm text-muted-foreground">{m.account_tenants_none()}</p>
				{:else}
					<ul class="grid gap-2">
						{#each data.tenants as tenant (tenant.id)}
							<li class="flex items-center gap-2 text-sm">
								<Building2 class="size-4 text-muted-foreground" />
								{tenant.name}
							</li>
						{/each}
					</ul>
				{/if}
			</Card.Content>
		</Card.Root>
	</div>
</div>
