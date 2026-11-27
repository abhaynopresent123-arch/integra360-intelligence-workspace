import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { EMPTY_FILTERS, filterTenders } from "../../tenders";
import { loadTenders, toTenderJson } from "../tenders";

export default defineTool({
  name: "list_tenders",
  title: "List tenders",
  description:
    "List the tenders the signed-in user is permitted to see in the Integra360 workspace, optionally filtered by text, bid decision, country or deadline.",
  inputSchema: {
    search: z.string().max(200).optional().describe("Text to match in title, buyer, reference, country or notes."),
    decision: z.enum(["undecided", "bid", "no_bid"]).optional().describe("Only tenders with this bid decision."),
    country: z.string().max(100).optional().describe("Only tenders for this exact country name."),
    deadline: z
      .enum(["upcoming", "next7", "past", "none"])
      .optional()
      .describe("upcoming: not yet due; next7: due within 7 days; past: deadline passed; none: no deadline set."),
    organization_id: z.string().uuid().optional().describe("Only tenders of this organisation."),
    limit: z.number().int().min(1).max(200).optional().describe("Maximum tenders to return (default 50)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ search, decision, country, deadline, organization_id, limit }, ctx) => {
    const all = await loadTenders(ctx, organization_id);
    const matched = filterTenders(
      all,
      {
        ...EMPTY_FILTERS,
        search: search ?? "",
        decision: decision ?? "all",
        country: country ?? "all",
        deadline: deadline ?? "all",
      },
      new Date(),
    );
    const tenders = matched.slice(0, limit ?? 50).map(toTenderJson);
    return {
      content: [{ type: "text", text: JSON.stringify({ total_matching: matched.length, tenders }) }],
      structuredContent: { total_matching: matched.length, tenders },
    };
  },
});
