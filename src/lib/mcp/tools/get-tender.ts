import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { loadTenders, toTenderJson } from "../tenders";

export default defineTool({
  name: "get_tender",
  title: "Get tender",
  description: "Get the full details of one tender by its id, including its eligibility checklist and notes.",
  inputSchema: { id: z.string().uuid().describe("Tender id, as returned by list_tenders.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => {
    const found = (await loadTenders(ctx)).find((t) => t.id === id);
    if (!found) throw new ToolError("No tender with that id is available to you.");
    const tender = toTenderJson(found);
    return { content: [{ type: "text", text: JSON.stringify(tender) }], structuredContent: { tender } };
  },
});
