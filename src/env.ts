import { defineEnvVars } from '@sveltejs/kit/env';

// Environment variables. Locally these come from `.env` (see `.env.example` / `npm run env:local`).
export const variables = defineEnvVars({
	PUBLIC_SUPABASE_URL: {
		public: true,
		description: 'Supabase API URL. Local stack: http://127.0.0.1:54321',
		schema: (value) => {
			if (!value)
				throw new Error('PUBLIC_SUPABASE_URL is not set. Run `npm run env:local` (see README).');
			return value;
		}
	},
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: {
		public: true,
		description: 'Supabase publishable (anon) key, from `npx supabase status`.',
		schema: (value) => {
			if (!value)
				throw new Error(
					'PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set. Run `npm run env:local` (see README).'
				);
			return value;
		}
	},
	GOTENBERG_URL: {
		description: 'Gotenberg (HTML to PDF) base URL. Local: http://127.0.0.1:3001',
		schema: (value) => value || 'http://127.0.0.1:3001'
	}
});
