# OpenBuild Hub

OpenBuild Hub is a free-first workspace for planning and managing software projects. The current foundation provides a responsive dashboard, Supabase-backed account and project flows when configured, and an AI project-specification endpoint that works with an OpenAI-compatible provider. It does not claim to generate, run, test, or deploy application code.

## Requirements

- Node.js 20+
- npm
- Optional Supabase project (URL and anon key)
- Optional OpenAI-compatible AI endpoint, model name, and API key

## Run locally

```bash
cp .env.example .env.local
npm install
npm run dev
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to enable registration, sign-in, and persisted projects. Apply `supabase/migrations/0001_initial.sql` in the Supabase SQL editor or through your reviewed migration workflow. The migration is provided but is not applied automatically. Configure `AI_BASE_URL`, `AI_API_KEY` and `AI_MODEL` on the server to enable AI Studio; without them the endpoint returns a clear 503 response. Never put AI keys in `NEXT_PUBLIC_` variables.

## Current scope and security

This foundation includes email/password auth through Supabase Auth, a project dashboard backed by `projects` with owner-scoped RLS, and AI-assisted MVP specification planning. Admin navigation is only shown for a profile whose role is `admin` or `super_admin`; this initial release does not provide admin management or privileged admin APIs. Do not treat client-side role display as an authorization boundary. Project code execution, Monaco editing, uploads, team collaboration, deployment, Android packaging, and admin operations are not implemented yet.

The Supabase migration enables RLS and limits project writes to the authenticated owner. Review policies in your own Supabase environment before applying. Production migration, deployment, external provider usage, and signing are deliberately not performed here.

## Checks

```bash
npm run typecheck
npm run build
```
