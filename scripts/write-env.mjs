// Writes .env from the running local Supabase stack (`npm run db:start` first).
// Cross-platform (Windows PowerShell, macOS, Linux): `npm run env:local`.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

/** @type {Record<string, string | undefined>} */
let status;
try {
	const raw = execSync('npx supabase status -o json', { encoding: 'utf8' });
	// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- JSON from the CLI
	status = /** @type {Record<string, string | undefined>} */ (
		/** @type {unknown} */ (JSON.parse(raw))
	);
} catch {
	console.error(
		'Could not read `supabase status`. Is the local stack running? Try `npm run db:start`.'
	);
	process.exit(1);
}

const values = {
	PUBLIC_SUPABASE_URL: status.API_URL,
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY ?? status.ANON_KEY,
	GOTENBERG_URL: 'http://127.0.0.1:3001'
};

// Keep any other variables already in .env.
const lines = existsSync('.env') ? readFileSync('.env', 'utf8').split(/\r?\n/) : [];
const kept = lines.filter((l) => l && !Object.keys(values).some((k) => l.startsWith(`${k}=`)));
const out =
	[...kept, ...Object.entries(values).map(([k, v]) => `${k}=${v ?? ''}`)].join('\n') + '\n';
writeFileSync('.env', out);
console.log('Wrote .env with', Object.keys(values).join(', '));
