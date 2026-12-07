# Telstar1

Correspondence management portal for personalised print (PDF) and email
communications. Multi-tenant, EU hosted.

Stack: SvelteKit (Svelte 5, TypeScript, Node adapter), shadcn-svelte, Tailwind CSS 4,
Paraglide (English and Dutch), Supabase. Local development runs in Docker containers.

## Documentation

- [Product requirements](docs/requirements.md)
- [Database schema (first cut)](docs/database-schema.md)
- [Build plan](docs/build-plan.md)
- [Data models](docs/data-models.md)

## What runs where (local development)

| Part                                  | Runs in                                        | URL                        |
| ------------------------------------- | ---------------------------------------------- | -------------------------- |
| Telstar1 web app                      | Node on your PC (`npm run dev`)                | http://localhost:5173      |
| Supabase (Postgres, Auth, Storage, …) | Docker containers, started by the Supabase CLI | API http://127.0.0.1:54321 |
| Supabase Studio (database admin UI)   | Docker                                         | http://127.0.0.1:54323     |
| Mailpit (catches all outgoing e-mail) | Docker                                         | http://127.0.0.1:54324     |
| Gotenberg (HTML to PDF, for later)    | Docker, via `docker compose`                   | http://127.0.0.1:3001      |

Nothing leaves your PC: e-mails from the local auth server land in Mailpit.

## First-time setup on Windows

You need:

1. **Docker Desktop** for Windows, using the WSL 2 backend (the default).
   Start Docker Desktop and wait until it says "Engine running".
2. **Node.js 22 LTS** or newer, from https://nodejs.org (the Windows installer adds `node` and `npm`).
3. **Git** for Windows, from https://git-scm.com.
4. Optional: **VS Code**. Open the folder and accept the recommended extensions.

Then open **PowerShell** and run:

```powershell
cd C:\Users\evdhe\Documents\Telstar1
git clone https://github.com/evdheuvel70/telstar1 source
cd source

npm install          # installs the app and the Supabase CLI (no global install needed)
npm run db:start     # first run downloads the Supabase images (a few GB, takes a while)
npm run env:local    # writes .env with the local Supabase URL and key
npm run services:up  # starts Gotenberg
npm run dev          # starts the app on http://localhost:5173
```

`npm run db:start` applies the migrations in `supabase/migrations` and loads `supabase/seed.sql`.

### Demo accounts (local only)

All passwords are `Telstar1!dev`.

| E-mail                 | Tenant         | Notes                                  |
| ---------------------- | -------------- | -------------------------------------- |
| `admin@telstar1.local` | Demo Insurance | Super admin (sees all tenants)         |
| `erik@demo.local`      | Demo Insurance | Regular member                         |
| `other@acme.local`     | Acme Housing   | Use to check that tenants are isolated |

## Daily use

```powershell
# Start Docker Desktop first, then:
npm run db:start      # if not running yet
npm run services:up
npm run dev
```

When you are done: `npm run db:stop` and `npm run services:down` (data is kept in Docker volumes).

## Useful commands

| Command               | What it does                                                      |
| --------------------- | ----------------------------------------------------------------- |
| `npm run dev`         | Start the app with hot reload                                     |
| `npm run check`       | Type-check the project                                            |
| `npm run lint`        | Check formatting (Prettier) and code (ESLint)                     |
| `npm run format`      | Fix formatting                                                    |
| `npm run build`       | Production build (Node server in `build/`, run with `node build`) |
| `npm run db:start`    | Start the local Supabase containers                               |
| `npm run db:stop`     | Stop them (data is kept)                                          |
| `npm run db:reset`    | Wipe the local database, re-run all migrations and the seed       |
| `npm run db:status`   | Show local URLs and keys                                          |
| `npm run db:types`    | Regenerate `src/lib/database.types.ts` from the local database    |
| `npm run env:local`   | (Re)write `.env` from the running Supabase stack                  |
| `npm run services:up` | Start Gotenberg (`docker-compose.yml`)                            |

New database change: `npx supabase migration new <name>`, write the SQL in the new file under
`supabase/migrations`, then `npm run db:reset` and `npm run db:types`.

## Troubleshooting (Windows)

- **"Cannot connect to the Docker daemon"**: Docker Desktop is not running. Start it and wait for "Engine running".
- **Port already in use (54321–54327, 3001, 5173)**: another program or an old stack uses it. `npm run db:stop`, or change the port in `supabase/config.jsonc` / `docker-compose.yml`.
- **`npm run env:local` fails**: the Supabase stack is not running. Run `npm run db:start` first.
- **App shows "PUBLIC_SUPABASE_URL is not set"**: there is no `.env`. Run `npm run env:local`, then restart `npm run dev`.
- **Slow first start**: the first `db:start` downloads the images. Later starts take seconds.
- The Supabase log collector (`analytics`) is switched off in `supabase/config.jsonc`, because on Windows it needs the Docker daemon exposed over TCP.

## Project layout

```
src/
  env.ts                    environment variables (validated at startup)
  hooks.server.ts           Supabase session per request, login guard, language
  lib/
    auth/privileges.ts      privilege list and checks (roles = sets of privileges)
    navigation.ts           sidebar sections and items, each with its privilege
    components/app-sidebar.svelte
    components/ui/          shadcn-svelte components
    server/supabase.ts      server-side Supabase client (runs as the signed-in user)
    database.types.ts       database types for the Supabase client
  routes/
    login/, logout/         sign in and out
    (app)/                  everything behind login: shell, dashboard, account
    (app)/[section]/[page]  placeholder for sidebar pages that are not built yet
messages/en.json, nl.json   UI texts (Paraglide)
supabase/
  config.jsonc              local Supabase settings
  migrations/               database schema, versioned
  seed.sql                  local demo data
docker-compose.yml          extra local services (Gotenberg)
```

### Notes

- **Tenant isolation** is enforced in the database with Row Level Security. The app's privilege checks only hide
  menu items and pages; they are not the security boundary.
- **Privileges** are stubbed: every tenant member gets all tenant privileges, and super admins also get
  `tenants.manage`. Roles and privileges tables come in a later step.
- **Language**: the UI language is stored in a cookie (falls back to the browser language, then English).
  Add or change texts in `messages/en.json` and `messages/nl.json`.
- **UI components**: `src/lib/components/ui` holds shadcn-svelte components. Add more with
  `npx shadcn-svelte@latest add <component>`. The sidebar was hand-ported because the component registry
  was not reachable when scaffolding; `npx shadcn-svelte@latest add sidebar --overwrite` replaces it with
  the official version.
