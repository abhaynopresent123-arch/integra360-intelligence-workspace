import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { EmptyState, PageHeader, Panel } from "@/components/workspace/parts";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { ServiceInbox } from "@/components/workspace/ServiceInbox";
import { useWorkspace } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/workspace/enquiries")({
  head: () => ({
    meta: [{ title: "Enquiries | Integra360 workspace" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Enquiries,
});

function Enquiries() {
  const ws = useWorkspace();
  const queryClient = useQueryClient();
  const allowed = ws.isOwner === true;
  const { data, isLoading, isError } = useQuery({
    queryKey: ["enquiries", ws.userId],
    enabled: allowed,
    queryFn: async () => {
      const owner = await supabase.rpc("is_platform_owner");
      if (owner.error || !owner.data) throw new Error("Owner access required");
      const { data, error } = await supabase.from("enquiries").select("*").order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return data;
    },
  });
  const draft = useMutation({
    mutationFn: async (id: string) => {
      const owner=await supabase.rpc("is_platform_owner");if(owner.error||owner.data!==true)throw Error("Owner access required");
      const r=await supabase.from("business_tasks").insert({organization_id:ws.organizationId,created_by:ws.userId,department:"customer_service",title:"Follow up website enquiry",source_reference:"Website enquiry "+id,description:"Review the original enquiry. Confirm scope, customer consent, price, delivery and approval before any dispatch."}).select("id").single();if(r.error||!r.data)throw Error("Draft not saved");
    },onSuccess:()=>{toast.success("Follow-up draft saved for "+ws.organizationName);void queryClient.invalidateQueries({queryKey:["business-tasks",ws.userId,ws.organizationId]});},onError:()=>toast.error("Follow-up draft not confirmed")
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const owner = await supabase.rpc("is_platform_owner");
      if (owner.error || !owner.data) throw new Error("Owner access required");
      const { error } = await supabase.from("enquiries").delete().eq("id", id).select("id").single();
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Enquiry deleted");
      void queryClient.invalidateQueries({ queryKey: ["enquiries"] });
    },
    onError: () => toast.error("The enquiry could not be deleted"),
  });

  return (
    <>
      <ServiceInbox />
      <PageHeader title="Website enquiries" description="Messages sent through the public enquiry form. Visible to the platform owner only." />
      {!allowed ? (
        <EmptyState title="Owner only" text="Only the platform owner can read website enquiries." />
      ) : isLoading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : isError ? (
        <p role="alert">Website enquiries could not be loaded.</p>
      ) : !data || data.length === 0 ? (
        <EmptyState title="No enquiries yet" text="Messages from the public enquiry form will appear here." />
      ) : (
        <ul className="space-y-4">
          {data.map((e) => (
            <li key={e.id}>
              <Panel>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{e.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      <a className="text-primary underline-offset-4 hover:underline" href={`mailto:${e.email}`}>
                        {e.email}
                      </a>
                      {e.organisation ? ` · ${e.organisation}` : ""} · {e.division ?? "general"} ·{" "}
                      {new Date(e.created_at).toLocaleString("en-GB")}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" disabled={draft.isPending} onClick={()=>{if(window.confirm("Create a private follow-up draft in "+ws.organizationName+"?"))draft.mutate(e.id);}}>Create follow-up draft</Button>
                  <Button variant="ghost" size="sm" disabled={remove.isPending} onClick={() => { if (window.confirm("Delete this enquiry permanently?")) remove.mutate(e.id); }}>
                    <Trash2 /> Delete
                  </Button>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm">{e.message}</p>
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
