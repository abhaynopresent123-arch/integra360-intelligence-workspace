# Roadmap

## Done
- [x] Tender CSV import: upload, column mapping, row check, save; matching rows update the existing tender. Checked in the preview as a temporary test user.

## Secure beta (requested 26 Nov 2026) — security and owner access first; never publish, purchase, simulate features or claim tests not run
1. [ ] Audit current repo and migrations; write findings
2. [ ] Remove first-login/first-user admin bootstrap; require explicitly provisioned immutable owner identity; block self-promotion and cross-tenant access (before any public signup)
3. [ ] Owner model: owner uses private workspace alone or with partners; create partner orgs; grant/edit/revoke wing/tool/project/action permissions; deny by default; server enforcement
4. [ ] Owner-only mobile-friendly access control UI
5. [ ] Audit log, session revocation, safe account recovery
6. [ ] Org-scoped partner records: HR/manpower, legal, finance, engineering; civil workspace private; preserve tender functions
7. [ ] Manual/labour services enquiries with owner assignment
8. [ ] Real server-only AI provider: authenticated quota, rate limits, spend cap, fail closed; HR basic AI free, legal read-only AI free, finance AI paid; exports paid but disabled until payments configured
9. [ ] Public verified email+phone signup — built but kept OFF until founder provisioning verified and security tests pass
10. [ ] Tests: build, adversarial authorization, revocation, signup, cross-tenant
11. [ ] Docs: exact pending owner actions, billing/secret setup, what is genuinely implemented
12. [ ] Launch checklist: 2000 INR/month ad budget separate from prior 10000 INR technology budget; organic YouTube Shorts/Instagram/Facebook/LinkedIn educational content; no auto spend/publish
