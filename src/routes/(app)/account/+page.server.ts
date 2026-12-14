import { error, fail } from '@sveltejs/kit';
import { isLocale } from '#lib/paraglide/runtime.js';
import {
	SIGNATURE_MAX_BYTES,
	signatureObjectPath,
	sniffSignatureType
} from '#lib/profile/signature.js';
import { setLocaleCookie } from '#lib/server/locale.js';
import type { Actions, PageServerLoad } from './$types';

const MAX_TEXT = 200;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const load: PageServerLoad = async ({ locals }) => {
	const user = locals.user;
	if (!user) error(401);

	const { data: profile, error: err } = await locals.supabase
		.from('profiles')
		.select('full_name, job_title, email, phone, signature_path, locale')
		.eq('id', user.id)
		.single();
	if (err) error(500, err.message);

	let signatureUrl: string | null = null;
	if (profile.signature_path) {
		const { data } = await locals.supabase.storage
			.from('signatures')
			.createSignedUrl(profile.signature_path, 60 * 60);
		signatureUrl = data?.signedUrl ?? null;
	}

	return {
		details: {
			fullName: profile.full_name,
			jobTitle: profile.job_title,
			email: profile.email,
			phone: profile.phone
		},
		loginEmail: user.email ?? '',
		locale: profile.locale,
		signatureUrl
	};
};

function text(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === 'string' ? value.trim() : '';
}

export const actions = {
	/** Name, job title, email and phone: the data the sender field shows on correspondence. */
	details: async ({ locals, request }) => {
		const user = locals.user;
		if (!user) error(401);

		const form = await request.formData();
		const values = {
			fullName: text(form, 'fullName'),
			jobTitle: text(form, 'jobTitle'),
			email: text(form, 'email'),
			phone: text(form, 'phone')
		};

		const errors: Partial<Record<keyof typeof values, 'required' | 'invalid' | 'too_long'>> = {};
		if (!values.fullName) errors.fullName = 'required';
		if (!values.email) errors.email = 'required';
		else if (!EMAIL_PATTERN.test(values.email)) errors.email = 'invalid';
		if (values.phone && !/^[0-9+()\-./ ]+$/.test(values.phone)) errors.phone = 'invalid';
		for (const key of Object.keys(values) as (keyof typeof values)[]) {
			if (values[key].length > MAX_TEXT) errors[key] = 'too_long';
		}
		if (Object.keys(errors).length > 0) {
			return fail(400, { action: 'details' as const, values, errors });
		}

		const { error: err } = await locals.supabase
			.from('profiles')
			.update({
				full_name: values.fullName,
				job_title: values.jobTitle,
				email: values.email,
				phone: values.phone
			})
			.eq('id', user.id);
		if (err) error(500, err.message);

		return { action: 'details' as const, saved: true };
	},

	/** Interface language: kept on the profile and in the language cookie. */
	locale: async ({ locals, request, cookies }) => {
		const user = locals.user;
		if (!user) error(401);

		// 'auto' clears the choice: the browser's language applies again.
		const value = text(await request.formData(), 'locale');
		const locale = value === 'auto' ? null : value;
		if (locale !== null && !isLocale(locale)) {
			return fail(400, { action: 'locale' as const, error: 'invalid' });
		}

		const { error: err } = await locals.supabase
			.from('profiles')
			.update({ locale })
			.eq('id', user.id);
		if (err) error(500, err.message);

		setLocaleCookie(cookies, locale);
		return { action: 'locale' as const, locale };
	},

	uploadSignature: async ({ locals, request }) => {
		const user = locals.user;
		if (!user) error(401);

		const file = (await request.formData()).get('signature');
		if (!(file instanceof File) || file.size === 0) {
			return fail(400, { action: 'signature' as const, error: 'missing' as const });
		}
		if (file.size > SIGNATURE_MAX_BYTES) {
			return fail(400, { action: 'signature' as const, error: 'too_large' as const });
		}
		const bytes = new Uint8Array(await file.arrayBuffer());
		const type = sniffSignatureType(bytes);
		if (!type) return fail(400, { action: 'signature' as const, error: 'type' as const });

		const { data: current } = await locals.supabase
			.from('profiles')
			.select('signature_path')
			.eq('id', user.id)
			.single();

		const path = signatureObjectPath(user.id, type);
		const { error: uploadError } = await locals.supabase.storage
			.from('signatures')
			.upload(path, bytes, { contentType: type, upsert: false });
		if (uploadError) error(500, uploadError.message);

		const { error: err } = await locals.supabase
			.from('profiles')
			.update({ signature_path: path })
			.eq('id', user.id);
		if (err) {
			await locals.supabase.storage.from('signatures').remove([path]);
			error(500, err.message);
		}

		// Signatures are not versioned (yet): documents rendered later use the current image.
		if (current?.signature_path && current.signature_path !== path) {
			await locals.supabase.storage.from('signatures').remove([current.signature_path]);
		}
		return { action: 'signature' as const, uploaded: true };
	},

	removeSignature: async ({ locals }) => {
		const user = locals.user;
		if (!user) error(401);

		const { data: current } = await locals.supabase
			.from('profiles')
			.select('signature_path')
			.eq('id', user.id)
			.single();

		const { error: err } = await locals.supabase
			.from('profiles')
			.update({ signature_path: null })
			.eq('id', user.id);
		if (err) error(500, err.message);

		if (current?.signature_path) {
			await locals.supabase.storage.from('signatures').remove([current.signature_path]);
		}
		return { action: 'signature' as const, removed: true };
	}
} satisfies Actions;
