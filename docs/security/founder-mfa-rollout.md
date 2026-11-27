# Founder MFA rollout — preflight only

Status: NOT authorized for production enforcement. This document is not a migration.
Baseline: PR #29, independent-hosting-preparation. Keep Cloudflare founder-only access, public registration closed, payments closed and paid AI disabled.

## Production preflight (2026-11-27)
Read-only inspection: 23 public business tables have RLS enabled. One platform owner exists; zero owners have a verified TOTP factor. These checks are necessary, not proof of isolation or MFA enforcement. Do not enable enforcement until the owner has verified enrollment, a new login and a recovery route.

Run `docs/security/founder-mfa-preflight.sql` as an authorized database administrator. Output is metadata and aggregate counts only. Do not paste credentials, authenticator setup keys, token contents, or user identifiers into tickets.

## Acceptance before enforcement
1. Confirm the independent host is running PR #29 or newer, still behind founder-only Cloudflare access. Confirm TOTP enrollment and verification enabled.
2. Founder enrolls privately, then tests a fresh browser session: wrong code denied, correct code grants access. Verify the existing administrative recovery route without removing the working factor; maintain a separately protected Supabase administrator login. If recovery cannot be demonstrated, stop.
3. Review actual permissive policies and all accessible views, RPCs, edge endpoints and storage paths. Do not use is_platform_owner() alone to identify accounts for MFA enforcement: it also checks session liveness, and other membership-based permissions can still permit access.
4. Design explicit server-side founder identification independent of session assurance, and enforce verified JWT aal2 on founder access to private data, using restrictive policies in addition to existing tenant policies. Missing assurance fails closed for in-scope founder requests. Existing public enquiry/catalogue behavior must remain intentionally available only as currently authorized; do not grant new permissions.
5. Review SECURITY DEFINER RPCs, especially bootstrap_session, revoke_user_sessions, has_access and individual_verification, as well as any service-role forwarding paths. Restrictive table RLS alone does not protect privileged execution. Verify session liveness, tenant isolation, and owner authority independently of AAL.
6. Implement in a separate reviewed migration with an exact versioned rollback, against a disposable staging database first. Use synthetic fixtures; do not export production data or MFA factors.

## Required staging tests
- Founder AAL1 and missing aal: cannot read or mutate private records, tenders, roles, access grants, business tasks, audit data, or protected settings through direct API or RPC.
- Founder AAL2: existing legitimate operations remain functional; revoked sessions still denied.
- Partner: no newly granted permissions or cross-organization access; founder-only endpoints remain denied. Existing partner access and public catalogue/enquiry workflows remain unchanged.
- Anonymous: no private reads or writes. Review storage and callable views and all privileged RPCs.
- No AI provider call, payment or registration during testing. Production AI release gate stays unchanged.
- Rollback removes only the new MFA restrictions / restores the exact prior function definitions. Repeat existing isolation regression tests after rollback.

## Release gate
Record verified founder enrollment, fresh-login and recovery evidence (no secrets), staging results, exact migration and rollback, reviewer sign-off and explicit production release approval. Keep the current protection in place until all checks pass. After applying, verify both AAL1 denial and AAL2 legitimate access; use the separate administrator route for rollback if the founder cannot sign in.

Reference: https://supabase.com/docs/guides/auth/auth-mfa
