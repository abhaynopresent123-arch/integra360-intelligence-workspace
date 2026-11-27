# Usage-based cost recovery + 10% Integra360 markup
Founder instruction: distribute expenditure based on each user's usage, plus 10% profit for Integra360. Interpret as a 10% markup on allocated cost (not a 10% margin on sales). Proposed implementation; not an active tariff or payment authorization.

## Calculation
For a billing period and payer:
- Direct cost = verified attributable provider, paid tools, storage, export and other approved service costs.
- Shared allocation = disclosed approved shared operating cost pool multiplied by payer's eligible usage weight / total eligible usage weight. Proposed weight: direct measured cost. Zero total weight leaves the pool with Integra360; never divide by zero.
- Allocated cost = direct cost + shared allocation, excluding duplicate expenses and recoverable tax.
- Integra360 markup = 10% of allocated cost.
- Pre-tax charge = allocated cost + markup; applicable taxes separately determined by qualified accounting review.
Example: INR 100 direct + INR 20 overhead = INR 120 cost, INR 12 markup, INR 132 before tax. A 10% cost markup yields 9.09% of pre-tax selling price, not guaranteed net profit.

## Payers and entitlements
Record actual individual consumer even if an approved company sponsors payment. Exactly one payer per operation. Verify user and organization membership on server, never trust payer IDs from browser. Founder/internal usage attributed to the relevant company; self-funded platform expense is internal accounting, not recognized external revenue. No consumption, no variable charge. Free local tools stay free. Preserve promised free/subsidized basic AI entitlements via explicit sponsor allocation; inform users of paid rates before use. No retroactive charges.

## Engineering requirements
Extend existing ai_usage metering with immutable rate versions, actual input/output/cache/tool costs, verified provider request identifier, attribution, sponsor, estimate/reservation and reconciliation status. Existing rate ceiling is not actual expense. Use integer minor units or exact decimal intermediates; round at billing aggregation and deterministically allocate residual minor units. Capture costs of failed requests only when provider actually bills; do not automatically bill customers for platform faults. Separate refunds/credits and nonrecoverable expenses.
- Display cost estimate, markup, cap and taxes before commitment; maintain explicit acceptance.
- Reserve maximum authorized exposure atomically against payer cap, credit and global budget; deny when exhausted. Never trust client-provided token counts; avoid duplicate billing via idempotency.
- Founder dashboard: user and company expenditure, recovery, actual collections, gross markup, unpaid balances, subsidies, reconciliation and budget controls.
- User dashboard: own usage, cost breakdown, sponsor, balance, limits, statement/export. No access to other users' invoices.
- Append-only ledger with server-only writes; enforce tenant and owner access, MFA, service-role endpoint checks and audit. Payment settlement verified by server-side gateway webhooks; no payment activation yet.
- Shared expense pools need founder approval, disclosed allocation basis, period cutoff and reconciliation with supplier bills. Do not charge users unrelated DJB construction costs.
- Tests: zero usage, unequal weights, rounding, duplicate request, concurrency, declined reservation, failed provider call, refunds, tenant isolation, sponsor changes, budget locks, and no unauthorized AI calls.
Keep ai_release_gate locked, checkout and registration unchanged until separately approved. No real invoices, collection or charges during development.
