import { queryOptions } from "@tanstack/react-query";
import { createContext, useContext } from "react";

import { supabase } from "@/integrations/supabase/client";
import { parseChecklist, type Role, type Tender } from "@/lib/tenders";

export interface Workspace {
  userId: string;
  email: string;
  organizationId: string;
  organizationName: string;
  role: Role;
}

export interface Member {
  userId: string;
  role: Role;
  email: string;
  name: string;
}

/**
 * Loads the signed-in person's organisation and role. The database decides both;
 * the browser only displays the answer.
 */
export const workspaceQuery = queryOptions({
  queryKey: ["workspace"],
  staleTime: 5 * 60_000,
  queryFn: async (): Promise<{ email: string; workspace: Workspace | null }> => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error("You are not signed in");
    // Creates the profile and accepts any pending invitation for this email.
    const { error: bootstrapError } = await supabase.rpc("bootstrap_session");
    if (bootstrapError) throw bootstrapError;
    const { data, error } = await supabase
      .from("user_roles")
      .select("role, organization_id, organizations(name)")
      .eq("user_id", auth.user.id)
      .order("created_at")
      .limit(1);
    if (error) throw error;
    const row = data[0];
    const email = auth.user.email ?? "";
    if (!row) return { email, workspace: null };
    return {
      email,
      workspace: {
        userId: auth.user.id,
        email,
        organizationId: row.organization_id,
        organizationName: row.organizations?.name ?? "Organisation",
        role: row.role,
      },
    };
  },
});

export const membersQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["members", organizationId],
    queryFn: async (): Promise<Member[]> => {
      const { data: roles, error } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .eq("organization_id", organizationId)
        .order("created_at");
      if (error) throw error;
      const ids = roles.map((r) => r.user_id);
      const { data: profiles, error: profileError } = ids.length
        ? await supabase.from("profiles").select("id, email, display_name").in("id", ids)
        : { data: [], error: null };
      if (profileError) throw profileError;
      const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
      return roles.map((r) => {
        const p = byId.get(r.user_id);
        return {
          userId: r.user_id,
          role: r.role,
          email: p?.email ?? "",
          name: p?.display_name || p?.email || "Member",
        };
      });
    },
  });

export const tendersQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["tenders", organizationId],
    queryFn: async (): Promise<Tender[]> => {
      const { data, error } = await supabase
        .from("tenders")
        .select("*")
        .eq("organization_id", organizationId)
        .order("deadline_at", { ascending: true, nullsFirst: false })
        .range(0, 4999);
      if (error) throw error;
      return data.map((row) => ({
        id: row.id,
        organization_id: row.organization_id,
        title: row.title,
        reference_no: row.reference_no,
        source_url: row.source_url,
        country: row.country,
        buyer: row.buyer,
        currency: row.currency,
        estimated_value: row.estimated_value === null ? null : Number(row.estimated_value),
        deadline_at: row.deadline_at,
        deadline_timezone: row.deadline_timezone,
        eligibility: parseChecklist(row.eligibility),
        decision: row.decision,
        owner_id: row.owner_id,
        notes: row.notes,
        created_at: row.created_at,
        updated_at: row.updated_at,
      }));
    },
  });

const WorkspaceContext = createContext<Workspace | null>(null);
export const WorkspaceProvider = WorkspaceContext.Provider;

export function useWorkspace(): Workspace {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace must be used inside the workspace layout");
  return value;
}
