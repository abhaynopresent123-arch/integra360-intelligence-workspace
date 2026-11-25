# Integra360 Consulting & Intelligence: setup and testing notes (v1)

## What is in v1

- Public site: home, about, six divisions (Civil, Finance, HR, Legal, AI, Academy) with a detail page each, enquiry form.
- Private workspace for DJB CONSTRUCTIONS at `/workspace`: Tender Intelligence dashboard, tenders (add, edit, delete, filters, CSV export), team and invitations, website enquiries (admins), fictional examples, coming-soon modules.
- Not in v1 on purpose: live tender feeds, AI features, finance / HR / legal / project modules (shown as coming soon only).

## First-time setup (do this once)

1. In Lovable open **More → Users → Add user → Create new user** and create your own account (email + password).
2. Open the preview, choose **Partner sign in** and sign in.
3. The first confirmed account to sign in becomes the **admin** of DJB CONSTRUCTIONS. After that, nobody gets access without an invitation.
4. Invite colleagues from **Workspace → Team → Invite a person** and choose their role.

Public registration is switched off. Do not switch it back on: the first-admin rule in step 3 relies on it until the first admin exists.

## Roles

| Role | Tenders | Team and invitations | Website enquiries |
| --- | --- | --- | --- |
| Admin | view, add, edit, delete | manage | read, delete |
| Partner | view, add, edit, delete | view members | no access |
| Staff | view, add, edit | view members | no access |

An admin cannot change or remove their own role, so an organisation always keeps at least one admin.

## How access is enforced

- Every business table has row-level security in the database. A person only sees rows of an organisation they belong to; the browser cannot override this.
- Roles live in their own table (`user_roles`), never on the profile.
- Visitors who are not signed in can do exactly one thing with the database: submit an enquiry.
- The only privileged operation (sending an invitation email) runs on the server, after the database confirms the caller is an admin (`src/lib/team.functions.ts`).
- No secret keys are in browser code.

## Future AI

`src/lib/ai.functions.ts` holds the server-side entry points. They already check sign-in and organisation access and currently answer "not enabled". Add model calls only inside those handlers, with keys read on the server.

## Fictional examples

`src/lib/example-tenders.ts` is a static list shown only on **Workspace → Examples**, labelled fictional. It is never stored in the database, never exported and never counted on the dashboard.

## Testing

Automated: `bunx vitest run` (role rules, dashboard metrics, filters, time-zone conversion, CSV export).

Checked by hand on 25 Nov 2026 with a temporary test account:

- Signed-out visitor opening `/workspace` is sent to sign in.
- Signed-out requests to tenders, enquiries, roles, profiles, invitations and organisations return nothing.
- Enquiry form saves a message; an admin can read and delete it.
- Add, edit, filter, export and delete a tender; dashboard numbers follow the data.
- A staff member's delete request is refused by the database.

Not yet checked: delivery of invitation and password-reset emails, and the invited person's "set your password" step. Test these with a real colleague's address before relying on them. If an invitation email does not arrive, create the person under **More → Users → Add user**; they receive their role on first sign-in as long as the invitation is listed under Team.

## Before going public

- Review the division descriptions in `src/lib/divisions.ts`; they are drafts.
- Publishing has not been done and nothing has been purchased.


## Phase 2B — bulk tender CSV import (draft)

Open Workspace → Tenders → Import CSV. Download the blank template, or save an
Excel sheet as CSV UTF-8. Maximum 2 MB, 2,000 nonblank data records and 100
header columns. Map fields, inspect every relevant row and review the time zone
and official closing time. Dates without a time default to 23:59; use exact
notice deadlines instead. Only ready rows are saved; duplicate and invalid rows
are skipped. The displayed bid decisions and checklist values are supplied by
the uploader, not independently verified.

The existing 0001_tender_import_tracking migration must be present in the
target database. Its unique index covers organization_id, import_id and
import_row. SHA-256-derived file identity and conflict-ignore inserts prevent
a retry of the same file from overwriting a prior record. Matching references
(or title/deadline where no reference exists) are screened against the current
register and the file. This is not a global unique reference constraint:
simultaneous imports of different files or manual additions can still create
duplicates. Import is batched, not all-or-nothing; the dialog reports confirmed
saves on failure. Correct rejected records in a new file. No new schema changes
are introduced here.

Before merging or releasing:
- Run the project's typecheck, build and Vitest suite.
- Confirm the 0001 migration exists in a development/test database.
- Test CSV upload, column mapping, missing title, wrong timezone, duplicates,
  existing export reimport, invalid rows, and pagination with synthetic data.
- Test partial failure/retry and concurrent imports; confirm no overwrites.
- Test signed-out access, cross-organization reads/writes and staff permissions.
- Review invite-only configuration and initial administrator provisioning.
- Verify that the existing register/dashboard can handle the resulting volume;
  the current register query has a bounded range and may need pagination.

No automated tests or authenticated browser/database tests were executed for
this draft. No live feeds, external model calls, scraping or public deployment
are included.


## Phase 2C — Tender Radar (draft)

Workspace → Tenders → Tender Radar searches the European Union's Tenders
Electronic Daily (TED) public Search API, using the official anonymous
POST https://api.ted.europa.eu/v3/notices/search endpoint. Documentation:
https://docs.ted.europa.eu/api/latest/search.html and
https://docs.ted.europa.eu/ODS/latest/reuse/search-api.html .

Searches are authenticated and require organisation membership. Only public
sector, date and page parameters are transmitted upstream; no company data,
credentials or tender-register records are sent. Searches are user-triggered,
bounded to 50 results/page, 20 pages, 7/30/90 days and a 15-second request
timeout. Scope is active/latest versions, with selected competition notice
types and a future-or-current UTC date filter. This is not exhaustive coverage
of TED or the world. Current-page keyword and buyer-country filters do not
search the entire dataset. Buyer location is not the place of performance.

Opening a result for review prefills the official notice link, title, buyer,
reference and explanatory notes; value, project country, exact bid deadline,
eligibility and owner are not inferred. The team must check applicable lots,
amendments, time zone and bidder qualifications. Nothing is saved until the
existing form is submitted. Duplicate checks use the TED publication reference
in the current organisation, not a unique procurement identifier; different
versions and simultaneous saves can still create duplicates.

Before merge: verify actual TED API response fields and query syntax with a
live authenticated preview search, error/timeout handling, pagination,
multilingual titles, duplicate prevention, manual review and cross-org
access. Run the full build, typecheck and Vitest suite. Review production
rate limits and caching before enabling scheduled searches. No scheduled
monitoring, notifications, other automated sources, AI analysis, new
database migrations or paid service integrations are included.


## Phase 2D — Tender Document Analyst (draft, local mode)

Workspace → Tenders → Tender Document Analyst. Paste readable text from an
official notice or load a UTF-8 .txt file (up to 1 MB and 150,000 characters).
PDF, DOCX, images, scans, OCR and direct document extraction are not supported.
For longer documents, review sections individually. The rule-based scanner
flags candidate lines for nine categories, including qualification, EMD,
performance guarantees, technical scope, programme, payment, delay damages,
contract/dispute terms and submission. It shows at most 12 excerpts per
category and explicitly reports the total number of matched lines. Text
line numbers are not original PDF page numbers.

Reviewer status and clause references/notes are manually entered. A status
other than unreviewed requires notes to count as recorded. No keyword match
does not mean a requirement is absent. Verify amounts, currencies, dates,
exceptions, definitions, amendments and cross-referenced clauses in the
original documents. No automatic compliance, eligibility, legal advice or
bid/no-bid decision is produced.

The review tool holds input and notes in component memory, does not send
them to a server/model, and does not store them in localStorage or the
workspace database. Reloading/leaving the page discards the review.
Download the plain-text draft report explicitly if needed; it may contain
confidential material and should be stored securely. Do not assume the
overall browser or hosting environment is immune to extensions, monitoring
or other data exposure. No production records or authentication settings are
changed. AI remains disabled in the existing server integration; a future
model integration must use the approved server-side gateway with
organisation authorization, explicit document-transfer approval, data
minimisation, prompt-injection safeguards and usage limits.

Before merging: run full typecheck/build and Vitest (including
tender-analyst.test.ts), verify local-file loading and invalid/oversized
inputs, check report download, confirm no document content appears in
network requests/logs, confirm signed-out access is blocked, and test
mobile keyboard interaction and resetting review state. Use synthetic
tender text, not real confidential documents, during testing.


## Phase 3 — Civil Estimation Studio (draft)

Workspace → Tools & modules → Civil Estimation Studio. Prepare up to 100 BOQ
items, each with up to 30 material, labour, equipment or other resource lines.
Enter a single currency, positive BOQ quantities, nonnegative resource
consumption per BOQ unit and verified resource prices. No market rates are
provided. Currency is a three-letter label, not an exchange-rate conversion
or validated ISO currency registry.

Calculation sequence (per BOQ item):
- Resource amount per BOQ unit = consumption × resource price, rounded to two decimals.
- Direct unit rate = sum of resource amounts; direct cost = quantity × direct unit rate.
- Overhead on direct cost; contingency on direct cost plus overhead.
- Estimated cost = direct cost + overhead + contingency.
- Profit markup on estimated cost; bid excluding tax = estimated cost + markup.
- Tax allowance on bid excluding tax; gross bid = bid excluding tax + tax.
- Indicative margin = markup / bid excluding tax; no margin is shown for zero bid.

Amounts are rounded to two decimal places at each monetary step using
JavaScript floating-point arithmetic and summed from item totals. This
draft is not a certified decimal accounting system. Verify contractual
measurement rules, currency minor units, final unit-rate rounding and tax
treatment, especially at large values or near rounding boundaries. One
optional uniform tax rate is not a determination of applicable taxes.
Profit is a pricing assumption rather than realised profitability or a
cash-flow forecast. No financing or inflation model is included.

Inputs remain in browser component memory; export a CSV with BOQ summary,
resource-level analysis and calculation basis before leaving the page.
No persistent estimates, linked tender records, shared rate library,
automatic quantity takeoff from drawings, XLSX/PDF export, or database
changes are included. Handle exported costs securely.

Verified a byte-identical copy of the pure calculation module by Git blob
hash, strict standalone TypeScript compilation, and five Node assertion
groups covering sequential calculation, totals, input validation, rounding
and CSV formula protection. Vitest regression cases added but the full
project suite, UI and database/security tests remain pending.
Before merge, run typecheck, build and Vitest; test item/resource editing,
CSV export and mobile forms, review calculation assumptions with a
qualified estimator, and verify authenticated access. Do not use for
binding submissions without independent review.


## Phases 4–8 — Business Operations Studio (consolidated draft)

Open Workspace → Tools & modules → Business operations. Civil estimation is
preserved in its own tab. Six local registers support record creation, editing,
deletion, text filtering, 15-row pagination, calculated summaries and
spreadsheet-compatible CSV export. No real data is seeded. Limit: 500 rows per
register.

- Project programme: date-wise work packages, RD/chainage text, responsible
  team, quantities, manual planned/actual dates and a relative Gantt view.
  No critical-path dependencies, automated schedules or verified chainage
  calculations. Production groups use exact project/activity/unit labels.
- Daily site progress: day/night/full-day activity, RD, gantry, planned/actual
  output, manpower, plant, materials, rostered and stoppage hours. Available
  hours = rostered - handover - other stoppage. Enter actual shift handovers
  and roster-change windows; avoid double counting overlapping records.
- Finance: expected/actual cash receipts and payments, dates, references and
  currency-separated totals. A single row represents one cash movement
  record; split instalments into separate rows. No double-entry ledger,
  accounting reconciliation, tax filing or currency conversion.
- HR: daily-rate INR wage worksheet. Gross = payable days × daily wage +
  overtime hours × hourly rate + allowances; net = gross - employee PF,
  ESI and other entered deductions; employer cost = gross + entered employer
  contributions. These inputs are approved manual amounts, not statutory
  calculations. Reject negative net wages and repeat employee/project/period
  records. No legal payroll, PF/EPS split rules, payslip certification or
  biometric attendance.
- Legal: obligations, references, deadlines, responsible roles and manual
  evidence/closure notes; current-day/overdue counts use browser local dates.
  No legal opinions, filing, automatic notices or notifications.
- Academy: planned publication dates, channel, division, audience, learning
  objective, status, source and URL; a deterministic educational outline.
  No AI video generation, account creation, posting or analytics integration.

All six registers are held in component memory, not in a database,
localStorage or model service. They are discarded on leaving/reloading the
workspace. The versioned JSON backup/restore is user-initiated and checks
the current organisation ID, field validation and row limits. Restoration
requires confirmation before replacing existing drafts. The backup is
unencrypted, not an access-control mechanism, and includes all six
registers (potentially confidential wage/finance data). Use only approved
storage and trusted devices; avoid sensitive identifiers. CSV exports
neutralise formula-like text. Backup limit 8 MB; estimates and tender
document reviews have their own separate exports and are not included.

## Consolidated release gate

The integrated branch includes the draft work from PRs 1–5. Review the
consolidated diff against main; do not merge each stacked PR as well if
the consolidated branch is merged. No main-branch merge or publication is
performed as part of this draft.

Before release:
1. Install dependencies from the checked-in lockfile in a trusted test
   environment. Run bun install --frozen-lockfile, bunx tsc --noEmit,
   bun run test, and bun run build. Inspect actual failures and fix them.
2. Verify first-admin provisioning and signup disabled before any
   production login, and exercise invitation/reset flows and cross-org
   RLS with synthetic accounts. Confirm migration 0001 in test backend.
3. Smoke-test TED live response/field syntax, CSV imports and partial
   retries, local review privacy, estimation rounding, all six registers,
   mobile interaction, backup restoration and formula-safe exports.
4. Review site content, pricing/tax/HR/legal assumptions and company
   credentials; use independent qualified reviewers for binding decisions.
5. Persistent multi-user ERP data needs separately approved
   organisation-scoped database schemas, RLS, audit history, permissions,
   backups and retention. Secrets and schema changes are managed via
   the existing Lovable backend workflow. Generative AI requires approved
   server-side model service and explicit data-transfer safeguards.
6. Scheduled tender alerts, India/worldwide automated feeds, financial
   accounting, statutory payroll, contract automation and social account
   integrations require additional development/testing. Do not label
   these as live or automated.
7. Approve production domain, hosting costs, launch and privacy policy
   only after tests and security review are satisfactory.

This release is an integrated local-tool MVP draft, not a production-ready
ERP. No additional subscriptions, new schema changes, or paid integrations
are included in Phases 4–8.
