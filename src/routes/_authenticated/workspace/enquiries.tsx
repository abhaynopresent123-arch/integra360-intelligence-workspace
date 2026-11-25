import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { EmptyState, PageHeader, Panel } from "@/components/workspace/parts";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { canManageTeam } from "@/lib/tenders";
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
  const allowed = canManageTeam(ws.role);
  const { data, isLoading } = useQuery({
    queryKey: ["enquiries"],
    enabled: allowed,
    queryFn: async () => {
      const { data, error } = await supabase.from("enquiries").select("*").order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return data;
    },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("enquiries").delete().eq("id", id);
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
      <PageHeader title="Website enquiries" description="Messages sent through the public enquiry form. Visible to admins only." />
      {!allowed ? (
        <EmptyState title="Admins only" text="Only an admin can read website enquiries." />
      ) : isLoading ? (
        <p className="text-muted-foreground">Loading…</p>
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
                  <Button variant="ghost" size="sm" disabled={remove.isPending} onClick={() => remove.mutate(e.id)}>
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
