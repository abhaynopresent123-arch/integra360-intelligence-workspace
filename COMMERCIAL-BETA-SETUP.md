# Commercial readiness — closed beta
The previous restricted partner workspace revision d612bb0 passed GitHub Actions run 45865453753. Live browser/authentication acceptance remains outstanding.

This branch adds individual email/phone verification status for existing signed-in accounts, owner-only draft prices in INR, and a protected read-only order ledger. Migration 0004 is not applied to the live database. Registration and checkout flags are constrained to false; no endpoint or API role can create an order or collect payment in this version. Nine draft services have no initial price. No finance AI billing unit is assumed. No provider selected.

## Before individual registration
- Confirm privacy notice, data retention, terms, identity flows, abuse prevention, email delivery and SMS provider costs. Configure the auth provider for verified email and verified phone on the SAME account. Test linking, recovery, rate limits, expired OTP and duplicate phone/email, and verify public signups remain off until approved.
- Add public user entitlement rules independent of company membership; preserve owner-only partner membership and project permissions.
- Expand AI server-only quota and authorization for public/partner tiers; ensure free HR/legal limits are affordable and finance access requires valid entitlement.

## Before checkout
- Founder selects payment provider, completes merchant onboarding/KYC, confirms currency, tax treatment, invoices, refund policy and exact pricing/finance billing unit.
- Implement server-generated orders with immutable price snapshots, signed webhook verification, replay/idempotency protection, provider amount/currency/order matching and reconciliation. Never trust browser success callbacks. Only verified captured payments grant a scoped entitlement. Test failed, refunded, duplicate and disputed payment events in sandbox.
- Implement document generation and authorized downloads for PDF/DOCX/XLSX/CSV, expiry and access controls, no public bucket or cross-user access. Add professional review notices.
- Only after end-to-end staging acceptance and owner approval remove the closed beta constraint through a reviewed migration. No charges, API keys, external accounts, live migration or deployment performed here.
