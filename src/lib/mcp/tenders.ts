import { ToolError, type ToolContext } from "@lovable.dev/mcp-js";

import { TENDER_COLUMNS, tenderFromRow, type Tender, type TenderRow } from "../tenders";
import { supabaseForUser } from "./supabase";

const MAX_ROWS = 1000;

/** Tenders the caller is allowed to read; the database's access rules decide which. */
export async function loadTenders(ctx: ToolContext, organizationId?: string): Promise<Tender[]> {
  if (!ctx.isAuthenticated()) throw new ToolError("Not authenticated.");
  const supabase = supabaseForUser(ctx);
  let query = supabase
    .from("tenders")
    .select(TENDER_COLUMNS)
    .order("deadline_at", { ascending: true, nullsFirst: false })
    .range(0, MAX_ROWS - 1);
  if (organizationId) query = query.eq("organization_id", organizationId);
  const { data, error } = await query;
  if (error) throw new ToolError("Tenders could not be loaded.");
  return (data as unknown as TenderRow[]).map(tenderFromRow);
}

export const toTenderJson = (t: Tender) => ({
  id: t.id,
  organization_id: t.organization_id,
  title: t.title,
  reference_no: t.reference_no,
  source_url: t.source_url,
  country: t.country,
  buyer: t.buyer,
  currency: t.currency,
  estimated_value: t.estimated_value,
  deadline_at: t.deadline_at,
  deadline_timezone: t.deadline_timezone,
  decision: t.decision,
  eligibility: t.eligibility.map(({ label, met }) => ({ label, met })),
  notes: t.notes,
  updated_at: t.updated_at,
});
