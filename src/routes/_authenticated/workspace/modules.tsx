import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bot } from "lucide-react";
import { PageHeader, Panel } from "@/components/workspace/parts";
import { CivilEstimationStudio } from "@/components/workspace/CivilEstimationStudio";
import { BusinessRegisters } from "@/components/workspace/BusinessRegisters";
import { getAiIntegrationStatus } from "@/lib/ai.functions";
import { useWorkspace } from "@/lib/workspace";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/workspace/modules")({
  head: () => ({
    meta: [{ title: "Tools & modules | Integra360 workspace" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Modules,
});

function Modules() {
  const ws = useWorkspace();
  const getStatus = useServerFn(getAiIntegrationStatus);
  const ai = useQuery({ queryKey: ["ai-status"], queryFn: () => getStatus() });
  const [section,setSection] = useState<"estimate"|"operations">("operations");

  return (
    <>
      <PageHeader title="Tools & modules" description="Civil estimating and business operations for your private workspace. Export drafts before leaving." />
      <div className="mb-5 flex flex-wrap gap-2">
        <Button type="button" variant={section==="operations"?"default":"outline"} onClick={()=>setSection("operations")}>Business operations</Button>
        <Button type="button" variant={section==="estimate"?"default":"outline"} onClick={()=>setSection("estimate")}>Civil estimation</Button>
      </div>
      <div hidden={section!=="operations"}><BusinessRegisters key={ws.organizationId} organizationId={ws.organizationId} /></div>
      <div hidden={section!=="estimate"}><CivilEstimationStudio /></div>
      <Panel>
        <div className="flex items-center justify-between gap-2">
          <Bot className="size-6 text-primary" aria-hidden="true" />
          <span className="text-xs text-muted-foreground">Generative AI not enabled</span>
        </div>
        <h2 className="mt-4 text-lg font-semibold">AI assistance</h2>
        <p className="mt-1 text-sm text-muted-foreground">The local tender screening and business tools use deterministic calculations and templates. They do not call a model. Model integration requires an approved server-side service and safeguards.</p>
        <p className="mt-3 text-xs text-muted-foreground" role="status">Server status: {ai.isLoading ? "checking…" : ai.data ? ai.data.message : "unavailable"}</p>
      </Panel>
    </>
  );
}
