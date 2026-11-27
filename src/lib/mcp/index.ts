import { auth, defineMcp } from "@lovable.dev/mcp-js";

import getTenderTool from "./tools/get-tender";
import getTenderSummaryTool from "./tools/get-tender-summary";
import listTendersTool from "./tools/list-tenders";

// Vite inlines the stable ref at build time; the runtime URL may be a proxy, which
// cannot be used as the token issuer.
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "integra360-intelligence-workspace",
  title: "Integra360 Intelligence Workspace",
  version: "0.1.0",
  instructions:
    "Read-only access to the signed-in user's Integra360 tender records. Results are limited to what that user is permitted to see in the workspace. Use list_tenders to find tenders, get_tender for one tender's details and get_tender_summary for totals.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listTendersTool, getTenderTool, getTenderSummaryTool],
});
