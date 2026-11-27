# Owner beta acceptance checklist

Owner identity was provisioned and independently verified in the live database on 26 November 2026. CI run 45863960197 passed type checking, unit tests, production build and disposable database authorization tests at commit 0c8dc20. The newer ERP revision requires fresh CI and live browser acceptance; do not publish or enable signup. Do not run destructive tests against the sole real owner identity.

## Before merge
- Run npm ci or bun install --frozen-lockfile with the existing lockfile, TypeScript no-emit, npm test and npm run build; record outcomes.
- Test with an isolated test database and disposable owner and partner identities: signed-out requests rejected; nonowner cannot load console, grant access, create orgs, alter owner, or read audit. Verify cross-tenant denial and scoped grants; test company and member suspension and restoration, revocation from already open sessions, and global sign-out.
- Verify owner workspace selection including suspended organizations, existing tender CRUD and exports, duplicate grants, failed requests, mobile layouts, and no stale records after switching orgs.
- Verify direct API authorization independently of UI and that audit events appear. Verify public registration is disabled. Check account recovery and MFA before public launch.

## Scope
Owner can select an organization, use legacy tender workspace as owner, create partner companies and projects, add previously authenticated/profiled users, suspend/restore, grant/revoke supported actions, request session revocation, and see recent audit events. Partner workspace remains intentionally closed until the old role-based UI is replaced and authorization tests pass. No AI, payment, or registration activation. Owner authority is always determined by the database RPC and RLS, not the legacy UI role label. Existing user invitations remain disabled. No public deploy or ad spend.

## Pending
Permission-aware partner screens, real AI provider with quotas, specialized payroll/accounting/calculation workflows, service requests, secure onboarding, payments, social channels and content. Advertising ceiling INR 2,000/month, separate from INR 10,000 technology budget. No purchases authorized by this branch.

## Four-wing ERP beta
Owner-only business registers now use org_records for engineering, HR, legal and finance. Test create/edit/delete, project assignment, input validation, search/status filter and org switching. Records are manual registers, not statutory payroll, bookkeeping ledgers or AI. Up to 500 recent records per wing are shown. New regression SQL covers project and wing scoping; real partner browser access is still disabled. Re-run CI for the latest revision before merge.

## Physical service requests beta
Public contact page now includes a separate physical service request form; owner Enquiries includes assignment, status, shared coordination notes and filters. Test public form validation, insert-only access, owner allocation to active companies, cross-tenant visibility and status-only partner writes. Customer data and coordination notes are visible to authorized assignees; keep confidential owner notes elsewhere. Before public launch, implement effective server-side spam/rate controls and privacy/retention policy. Quotes, binding contract awards, invoicing and payments are not implemented by this module; use manual ERP registers for tracking only. Partner UI remains closed. CI run 45864288549 passed build/unit checks but failed due to SQL dollar-quote syntax in the expanded ERP test; corrected in commit 1a78636, rerun required. No production database changes or deployment.
