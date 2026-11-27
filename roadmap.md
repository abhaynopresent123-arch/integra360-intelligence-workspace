# Roadmap

## Done
- [x] Tender CSV import: upload, column mapping, row check, save; matching rows update the existing tender. Checked in the preview as a temporary test user.
- [x] Agent integrations: read-only tender tools for external assistants (sign-in required, caller's own permissions) plus list/filter tools on the tenders page. Not live until published. Not tested with a real assistant or signed-in approval.

## Secure beta (requested 26 Nov 2026) — security and owner access first; never publish, purchase, simulate features or claim tests not run

STATE WHEN WORK PAUSED (credits ran out, 26 Nov 2026): database rules are applied (migration 0002) but NOT yet tested, and the screens still use the old role model. Nobody has workspace access until the owner is provisioned. Public registration is still off.

1. [x] Audit of repo and migrations (findings: first-sign-in admin claim; any org admin could read website enquiries; org admins could promote others)
2. [x] Database: first-user admin claim removed; immutable owner record; owner-only membership; deny-by-default permission grants; projects; org records; service enquiries with assignment; audit log; sign-out-everywhere; AI quota/limits (AI off). UNTESTED.
3. [ ] BLOCKED on user: owner's email address, to provision the owner record (one-time, cannot be changed afterwards)
4. [ ] Adversarial tests: self-promotion, cross-tenant, revocation (incl. whether auth sessions are really deleted), signup refused, AI quota
5. [ ] Workspace screens on the new permission model (workspace loader, tenders/dashboard use grants instead of roles; team page still old and non-functional)
6. [ ] Owner-only mobile-friendly console: organisations, people, permissions, projects, sign-out everywhere, AI settings, audit log; server function to add people
7. [ ] Records screens (engineering, HR/manpower, legal, finance); service enquiry public form + owner assignment screen
8. [ ] Real server-only AI (Lovable AI): HR basic free, legal read-only free, finance paid; needs AI key provisioned; exports stay disabled until payments
9. [ ] Public email+phone signup: closed page only; SMS provider not configured; stays OFF until founder provisioning verified and tests pass
10. [ ] Account screen: sign out of all devices; enable leaked-password check
11. [ ] Docs: SETUP.md is now out of date (still describes first-admin rule); pending owner actions, billing/secret setup, what is genuinely implemented
12. [ ] Launch checklist: 2000 INR/month ad budget separate from the earlier 10000 INR technology budget; organic YouTube Shorts/Instagram/Facebook/LinkedIn educational content; no auto spend/publish
