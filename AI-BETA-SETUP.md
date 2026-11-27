# Integra360 AI beta — setup and acceptance

The founder-only assistant uses the OpenAI Responses API, with no automatic record retrieval, tools, exports or payments. Public and partner assistants remain closed. No provider call has been executed during this development turn.

## Before activation
1. Pass CI on the latest branch and apply 0003_ai_server_only_quota.sql using the project's approved migration workflow. Verify legacy client quota RPCs are denied. Do not manually activate AI against the old schema.
2. In a private staging environment configure server secrets OPENAI_API_KEY (dedicated restricted project key), INTEGRA_AI_MODEL (explicit approved model), and INTEGRA_AI_ENABLED=true. Never use VITE_ variables or send credentials by chat. The runtime flag is a separate kill switch.
3. Confirm provider pricing, account budget/alerts, and maximum exposure using the selected model's input/output rates. Existing database defaults are 3 requests/min, 10 attempts/24h, 300,000 reserved tokens per month, 1,200 maximum output tokens. Reservations conservatively count even after failed or timed-out requests. This is a token quota, not an exact rupee or provider billing hard cap. Keep a separate dedicated provider spending control where available.
4. Only after explicit owner authorization, turn on platform_settings.ai_enabled and verify the founder browser session, successful response, disabled state, quota denial, no secrets in browser, and no provider charge for unauthorized requests. Do not enable public signup or partner access yet.
5. Confirm privacy disclosures, provider data handling, retention, legal/finance human review and public entitlement/payment logic before public rollout. The legal assistant is educational read-only in the sense that no document/export actions are offered; it is not copy-protected.

## Emergency stop
Set INTEGRA_AI_ENABLED=false and platform_settings.ai_enabled=false; revoke the provider key if needed. In-flight calls may still incur cost. No paid plan, key or billing change is made by this branch.
