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
  isOwner?: boolean;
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
  staleTime: 0,
  refetchInterval: 15000,
  refetchOnWindowFocus: true,
  queryFn: async (): Promise<{ email: string; workspace: Workspace | null; ownerOrganizations?: { id: string; name: string }[] }> => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error("You are not signed in");
    const live = await supabase.rpc("session_is_live");
    if (live.error || !live.data) throw new Error("Session is no longer authorized");
    // Creates the profile; never confers a role or grants access.
    const { error: bootstrapError } = await supabase.rpc("bootstrap_session");
    if (bootstrapError) throw bootstrapError;
    const { data: owner, error: ownerError } = await supabase.rpc("is_platform_owner");
    if (ownerError) throw ownerError;
    if (owner) {
      const { data: orgs, error: orgError } = await supabase.from("organizations")
        .select("id,name,kind,status").order("name");
      if (orgError) throw orgError;
      const active = orgs.filter((org) => org.status === "active");
      const org = active.find((item) => item.kind === "owner");
      if (!org) throw new Error("Owner workspace is not configured");
      return { email: auth.user.email ?? "", ownerOrganizations: orgs.map(({id,name}) => ({id,name})),
        workspace: {userId:auth.user.id,email:auth.user.email ?? "",organizationId:org.id,organizationName:org.name,role:"admin",isOwner:true} };
    }
    const memberships=await supabase.from("user_roles").select("organization_id,role,status").eq("user_id",auth.user.id).eq("status","active");
    if(memberships.error)throw memberships.error;
    const orgs=await supabase.from("organizations").select("id,name,kind,status").eq("status","active").eq("kind","partner").order("name");
    if(orgs.error)throw orgs.error;
    const allowed=(orgs.data??[]).filter(o=>memberships.data?.some(m=>m.organization_id===o.id));
    const first=allowed[0];
    if(!first)return {email:auth.user.email??"",workspace:null};
    return {email:auth.user.email??"",ownerOrganizations:allowed.map(({id,name})=>({id,name})),workspace:{userId:auth.user.id,email:auth.user.email??"",organizationId:first.id,organizationName:first.name,role:"partner",isOwner:false}};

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
