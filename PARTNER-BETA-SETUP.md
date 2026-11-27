# Partner workspace beta

The owner can add a verified authentication account after the person signs in once to create a profile, register a company, and grant specific tool/action/project permissions. Only active partner company memberships enter the dedicated partner workspace. Legacy owner routes render the partner interface instead of owner content. A partner does not acquire platform ownership from the role label. All data reads and writes still require database RLS; browser grant checks are a usability aid, not security enforcement.

## Acceptance before deployment
- In isolated staging, sign in as owner and two disposable partners. Create two companies and separate projects, then verify no membership, suspended membership, active membership without grants, view-only and project-scoped grants. Test company switching, direct navigation to old owner routes, account switching and sign-out. Check permission removal while a session is open; data can remain on screen until refetch, and data already seen cannot be recalled. Verify direct database requests are denied immediately by RLS. Test browser cache and back navigation.
- Verify create/edit/delete of allowed wing records, including rejected changes to unauthorized project scopes. The partner interface requires view permission in addition to write permission, and does not offer project reassignment for existing records.
- Verify assigned service requests are visible only with grants, and a permitted partner may update status but not assignment or coordination notes. Partner tender display is read-only; tender writes/import/export UI is not included in this beta.
- Verify no AI calls or payments can be made as partner or anonymous visitor. The founder-only AI migration must be reviewed/applied before AI activation.
- Verify all CI checks against the latest revision; the previous AI code revision a76b59c passed CI run 45865041528. Live browser acceptance is still pending.

Public registration with verified email and phone, pricing, payment gateway, paid document exports and partner AI activation remain pending. Do not enable public signup or charge customers until identity, entitlement, privacy, tax and payment-webhook controls have been verified. No production deployment or new spend was authorized by this change.
