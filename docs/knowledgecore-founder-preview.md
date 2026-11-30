# KnowledgeCore founder preview
Owner dashboard > KnowledgeCore. Capture only original, authorized, anonymized summaries. The owner checks rights, sanitization and accuracy before approval. Search and reference briefs exclude drafts and withdrawn notes. Imported files always return to draft. No raw ChatGPT imports, employer records, personal details, external model calls, paid features, public release or automatic training.

## Current boundary
This is a session-local prototype; no persistent storage, server-side approval, audit trail, automated redaction or partner access. JSON downloads are plaintext and must be protected. Reload, navigation and organization switching clear session state. This is not an authorization boundary for server data; no server data is queried. No new database migrations or generated files are modified.

## Next gated release
Create a dedicated tenant-scoped knowledge store through the approved schema workflow, with owner-controlled per-organization grants, version history, provenance/rights evidence, server-enforced approval and revocation, RLS and MFA tests. Keep raw source material out of retrieval. Add a permission-checked retrieval endpoint over approved revisions; treat retrieved text as untrusted data and cite each reference. Enforce no cross-tenant retrieval or public exposure. Test revocation, expired sources, injection, access isolation and budget/consent before connecting to the existing AI gateway. Use no live AI or payment without separate approval.

Partner commercial preview: see [proposed commercial access policy](knowledgecore-partner-commercial-policy.md). Partner access remains disabled pending backend and executed agreement verification.
