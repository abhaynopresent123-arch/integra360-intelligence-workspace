import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { computeMetrics } from "../../tenders";
import { loadTenders } from "../tenders";

export default defineTool({
  name: "get_tender_summary",
  title: "Tender summary",
  description:
    "Summarise the tenders the signed-in user can see: totals, open and due-soon counts, bid decisions, bid rate and bid value by currency. Figures are calculated from recorded tenders only.",
  inputSchema: { organization_id: z.string().uuid().optional().describe("Only tenders of this organisation.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ organization_id }, ctx) => {
    const m = computeMetrics(await loadTenders(ctx, organization_id), new Date());
    const summary = {
      total: m.total,
      open: m.open,
      due_within_7_days: m.dueWithin7Days,
      overdue_undecided: m.overdueUndecided,
      bid: m.bid,
      no_bid: m.noBid,
      undecided: m.undecided,
      bid_rate_percent: m.bidRate,
      eligibility_complete: m.eligibilityComplete,
      bid_value_by_currency: { ...m.bidValueByCurrency },
    };
    return { content: [{ type: "text", text: JSON.stringify(summary) }], structuredContent: { summary } };
  },
});
