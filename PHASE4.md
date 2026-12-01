# Phase 4: app distribution foundation

This phase adds Supabase-backed app listings and release records, a private APK/AAB upload center, a public listing route, and a short-lived signed APK download endpoint. No migrations are automatically applied. Review and apply `supabase/migrations/0003_app_distribution.sql` manually in a development Supabase project first.

## Required configuration

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for app records and authenticated uploads.
- `SUPABASE_SERVICE_ROLE_KEY` on the server only for signed download delivery. Never prefix it with `NEXT_PUBLIC_`.
- Apply migration 0003 to create tables, RLS policies and a private `app-artifacts` bucket (up to 100 MiB per artifact).
- Ensure Storage policies are compatible with your Supabase project version and existing policies.

## What's implemented

- `/publisher`: owner app draft creation, slug/package validation, APK/AAB upload into a private path, browser SHA-256 digest, release metadata and review request workflow.
- `/apps/[slug]`: public page renders only published apps and releases through anon RLS, shows release metadata, privacy/support links, history and Android installation instructions.
- `/api/apps/[slug]/download?release=<uuid>`: only allows a published APK where the release is marked published, scan clean and signature verified. Creates a 60-second signed object URL and records an aggregate download event. No IP or user identifier is recorded.
- Public downloads are denied by default. Upload validation is preliminary only; a matching filename and checksum do not validate Android package structure, signature, malware, or provenance. The current repository intentionally provides no mechanism to mark scan/signature as verified. A trusted scanner, cryptographic verification service and privileged review workflow must be deployed before real publishing.

## Not implemented / infrastructure blockers

- Domain registration, DNS ownership challenges, HTTPS provisioning, custom host routing, or OpenBuild subdomains.
- QR codes, icons/screenshots upload, language-specific app descriptions, Android minimum version display, in-app update API, country analytics, abuse reporting and moderation UI.
- Automated malware scanner, APK/AAB structural parser, signing certificate verification, APK build/sign system, or Play Console integration.
- Admin review/approval workflow. Do not directly alter release statuses in production until a secure privileged review API exists.
- Rate limiting and abuse prevention at the download endpoint. Add edge/provider rate limits before public exposure.

No dependency installation, automated tests, SQL execution, build, deployment, or artifact integrity integration test was run by the GitHub file-writing tool. Configure and test in a non-production environment before considering app distribution live.
