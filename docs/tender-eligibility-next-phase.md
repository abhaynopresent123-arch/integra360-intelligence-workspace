# Tender eligibility profiles — next phase

Status: design only; no production data or permissions changed.

## Purpose
Separate notice discovery/relevance from verified qualification. No recommendation of eligibility based on a notice title alone.

## Owner-controlled company profile
Each organization has its own profile: preferred sectors and jurisdictions, verified comparable works, registrations/licences, turnover and working-capital ranges, equipment, personnel, joint-venture capabilities, bid security capacity and exclusions. All unknown by default. The owner controls company-wide access; partners may see only their own authorized profile. Do not infer a company's track record or financial capacity from preferred keywords. No data is sent to external AI automatically.

## Manual screening per tender
Record original notice reference, source document and revision/date. Check minimum experience, turnover, local registration/licences, bid security, performance security, working capital, technical and staffing requirements, preparation time, and contractual risks. Each requirement has status unknown / evidence supplied / verified met / verified not met / not applicable, with justification. Unverified items prevent a positive eligibility conclusion. Founder/authorized reviewer records a bid/no-bid decision separately.

## Technical acceptance
Add tenant-scoped database policies and owner-granted permissions; test outsider, cross-company, suspended and revoked sessions. Validate field bounds and retention. No private documents, financing details, or identities sent to AI without purpose-specific consent and separate approved access. Use a free local ranking first; optionally review selected public notices through the existing founder budget gate. Automated recurring AI review remains off until per-run, monthly and provider spending controls have passed a controlled test. No automated bid submissions.

## Release order
1. Finish PR #20 tests, protected browser acceptance and Stage A launch.
2. Confirm actual company capability fields with owner and implement private persistence with migration/security regression tests.
3. Add document extraction and source-linked screening, starting with local manual review.
4. Add deadline reminders only with a defined recipient, frequency and consent. 
