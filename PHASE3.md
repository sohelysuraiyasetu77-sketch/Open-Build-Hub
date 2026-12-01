# Phase 3 continuation

This update adds repository metadata management, a read-only admin metrics page backed by a server-authorized endpoint, a persisted English/Bangla language selector for these new routes, and bounded/configuration-validated AI planning requests.

## Core integrations

- Repository CRUD uses the Supabase client and relies on migration 0002 RLS policies for authorization. The UI explicitly reports when the `repositories` table is missing; it does not use mock repository records.
- Admin metrics are fetched from `/api/admin/stats`. The endpoint validates a Supabase access token, checks the profile role with the server-only service role, and only then returns aggregate counts. Set `SUPABASE_SERVICE_ROLE_KEY` on the server; do not use a `NEXT_PUBLIC_` prefix. The dashboard is read-only.
- The AI planning route rejects invalid provider URLs, oversized bodies, and invalid idea fields. Provider credentials remain server-side. It produces an MVP specification only and does not generate application files.
- Browser editor files remain local drafts. No user code is executed.

## Migrations and environment

Both migrations in `supabase/migrations` remain unapplied by this code change. Apply them only after reviewing in a non-production environment. The second migration creates repository metadata and prevents profile role changes through the normal profile update path.

See `.env.example`. Required values by feature:

- Auth/projects/repositories: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Server admin metrics: `SUPABASE_SERVICE_ROLE_KEY` (server only).
- AI planning: `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` (server only).

## Checks

`npm run test` performs source-level assertions against the deployed branch content; it is not an endpoint integration test. The file-writing tool cannot run npm install, lint, typecheck, tests, or production builds. Those commands still need to run in Codespaces or another authorized Node environment. The tests require network access to GitHub raw content.
