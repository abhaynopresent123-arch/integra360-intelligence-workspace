<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Business data is read and written through the signed-in user's own database permissions (browser client or `requireSupabaseAuth` context). Why: row-level security is the only access control; the admin client would bypass it.
- The admin client is used only inside server-function handlers, after a database role check on the caller. Why: it bypasses row-level security.
- Access is deny-by-default: policies on business tables call `has_access(organization_id, tool, action, project_id)` backed by `access_grants`; membership roles are labels only. New business tables carry `organization_id` and use `has_access`. Why: one consistent, owner-controlled tenancy and permission model.
- The single platform owner lives in `platform_owner` (written only by a database administrator, immutable once bound); only the owner writes `user_roles` and `access_grants`, and `bootstrap_session()` grants nothing. Why: no first-user or self-service path to privilege.
- Pure tender rules (permissions, metrics, filters, time zones, CSV) live in `src/lib/tenders.ts` with tests in `src/lib/tenders.test.ts`; UI permission helpers must mirror database policies. Why: testable without a backend.
- Fictional example records live only in `src/lib/example-tenders.ts` and are never written to or merged with database data. Why: examples must stay separate from real data.
- AI calls go only through server functions in `src/lib/ai.functions.ts`. Why: keys stay on the server and access checks sit in front of every call.
- Workspace pages live under `src/routes/_authenticated/workspace/`; public pages are top-level routes wrapped in `SiteLayout`. Why: one gate for all private pages.
- Styling uses tokens and utilities from `src/styles.css` (`field`, `eyebrow`, `bg-blueprint`); no hardcoded colours in components. Why: single dark brand theme.
- Tender CSV import rules (parsing, column mapping, row validation, match-and-update) live in `src/lib/tender-import.ts` with tests beside it; saving goes through the signed-in browser client and uses `(organization_id, import_id, import_row)` to make retries idempotent. Why: testable without a backend, and a retried upload can never create the same tender twice.
- The assistant (MCP) server is defined only in `src/lib/mcp/` (one tool per file); `src/routes/mcp.ts` and `src/routes/[.well-known]/` are generated. Tools read data through `supabaseForUser` with the caller's verified token, never an admin or anonymous client. Why: assistants get exactly the caller's own permissions.
- Browser assistant tools are registered with `useWebMCP` in the component that owns the controls and wrapped in `runWebMCPTool`; they never go in `defineMcp`. Why: page tools must match what is on screen.
