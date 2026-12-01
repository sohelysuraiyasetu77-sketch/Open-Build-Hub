# Phase 5 security and delivery notes

## Current implementation in this phase

- Domain registration issues a random DNS TXT challenge. The authenticated owner must publish `_openbuild-verify.<hostname>` and point a CNAME to configured `APP_DOMAIN_TARGET`; verification requires both plus a successful HTTPS check before `active` is stored. No domain is claimed active without checks. OpenBuild subdomains are not available until the platform owns/configures a base domain and host routing.
- Admin moderation API verifies the caller token and server-side role. Publishing is blocked unless a pending APK release is marked scan-clean and signature-verified. There is no scanner or signing verifier configured in this repository, so the safe default remains deny.
- Download-rate limiter is database-backed and keyed to app+release, without IP collection. It allows up to 30 requests per minute for a given release. Apply migration 0004 before using the endpoints.
- Owner analytics aggregates download events over the last 30 days, without country or visitor identifiers.
- The secure download handler must call the migration's `consume_app_download_rate_limit` RPC before creating a signed URL; confirm this patch exists in the handler before enabling distribution.

## Not provided

This repository has no Android Gradle project, APK/AAB builder, signing worker, malware scanner, certificate verifier, DNS provider integration, TLS provisioning, or GitHub Actions artifact workflow. An APK build or downloadable GitHub Actions artifact cannot be truthfully produced from this web-only project. Do not add signing secrets to GitHub files. Configure a separate isolated worker and protected GitHub environment secrets, then integrate only after threat-model review.

The existing upload component performs browser-side extension/size checking and SHA-256 calculation only. It does not establish APK validity, signature trust, malware cleanliness, icon/screenshot hosting, or prove artifact provenance. Public download stays blocked until a trusted external verifier updates release verification fields through a separately protected service.

## Operations

Review and manually apply `supabase/migrations/0004_domains_moderation_rate_limits.sql` to a non-production Supabase project. Set `APP_DOMAIN_TARGET`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` on the server. Keep service keys private. Test DNS with a domain you own and valid TLS. No production migration or deployment was performed.

This repository-writing session cannot run npm or the deployment runtime. Typecheck, lint, test, production build, database integration tests, and DNS/TLS verification are not reported as passing.
