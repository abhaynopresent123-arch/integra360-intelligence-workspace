import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseTedResponse, tedQuery } from "@/lib/tender-radar";

const SearchInput = z.object({
  organizationId: z.string().uuid(),
  sector: z.enum(["construction", "tunnels", "roads", "water", "power"]),
  days: z.union([z.literal(7), z.literal(30), z.literal(90)]),
  page: z.number().int().min(1).max(20),
});

function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10).replace(/-/g, "");
}

export const searchTenderRadar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SearchInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: member, error } = await context.supabase.rpc("current_user_is_member", {
      _org_id: data.organizationId,
    });
    if (error || !member) throw new Error("Organisation access required.");

    const now = new Date();
    const from = new Date(now.getTime() - data.days * 86400000);
    // Only public sector/date/page filters are sent to TED. No user or organisation data.
    const response = await fetch("https://api.ted.europa.eu/v3/notices/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        query: tedQuery(data.sector, utcDay(from), utcDay(now)),
        fields: ["publication-number", "notice-title", "buyer-name", "buyer-country", "publication-date", "deadline-receipt-tender-date-lot"],
        page: data.page,
        limit: 50,
        scope: "ACTIVE",
        onlyLatestVersions: true,
        paginationMode: "PAGE_NUMBER",
      }),
    }).catch(() => { throw new Error("TED is unavailable or the search timed out. Try again later."); });
    if (!response.ok) throw new Error(`TED search unavailable (HTTP ${response.status}). Try again later.`);
    const body: unknown = await response.json().catch(() => { throw new Error("TED returned unreadable data."); });
    return { ...parseTedResponse(body), retrievedAt: new Date().toISOString(), page: data.page };
  });
