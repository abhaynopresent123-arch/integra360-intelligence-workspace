import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bot, Briefcase, Calculator, KanbanSquare, Scale } from "lucide-react";

import { PageHeader, Panel } from "@/components/workspace/parts";
import { CivilEstimationStudio } from "@/components/workspace/CivilEstimationStudio";
import { getAiIntegrationStatus } from "@/lib/ai.functions";

export const Route = createFileRoute("/_authenticated/workspace/modules")({
  head: () => ({
    meta: [{ title: "Tools & modules | Integra360 workspace" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Modules,
});

const MODULES = [
  { icon: Calculator, name: "Finance", text: "Bid costing, budgets and cash-flow views linked to tenders and projects." },
  { icon: Briefcase, name: "HR", text: "Team records, roles and workforce planning for project-based work." },
  { icon: Scale, name: "Legal", text: "Contract register, key obligations and compliance checklists." },
  { icon: KanbanSquare, name: "Project management", text: "Scope, schedule and progress tracking for awarded work." },
];

function Modules() {
  const getStatus = useServerFn(getAiIntegrationStatus);
  const ai = useQuery({ queryKey: ["ai-status"], queryFn: () => getStatus() });

  return (
    <>
      <PageHeader
        title="Tools & modules"
        description="Use the local civil estimation studio. Additional business modules below remain planned."
      />
      <CivilEstimationStudio />
      <h2 className="mb-4 font-display text-xl">Coming soon</h2>
      <ul className="grid gap-5 md:grid-cols-2">
        {MODULES.map((m) => (
          <li key={m.name}>
            <Panel className="h-full opacity-90">
              <div className="flex items-center justify-between">
                <m.icon className="size-6 text-primary" aria-hidden="true" />
                <span className="rounded-full border border-border px-2.5 py-0.5 font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">
                  Coming soon
                </span>
              </div>
              <h2 className="mt-4 text-lg font-semibold">{m.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{m.text}</p>
            </Panel>
          </li>
        ))}
        <li className="md:col-span-2">
          <Panel>
            <div className="flex items-center justify-between">
              <Bot className="size-6 text-primary" aria-hidden="true" />
              <span className="rounded-full border border-border px-2.5 py-0.5 font-mono text-[0.7rem] uppercase tracking-wider text-muted-foreground">
                Not switched on
              </span>
            </div>
            <h2 className="mt-4 text-lg font-semibold">AI assistance</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Planned: summaries of tender documents and eligibility suggestions, always reviewed by a person.
              This version contains no AI features and produces no AI-generated content.
            </p>
            <p className="mt-3 font-mono text-xs text-muted-foreground" role="status">
              Status from server: {ai.isLoading ? "checking…" : ai.data ? ai.data.message : "unavailable"}
            </p>
          </Panel>
        </li>
      </ul>
    </>
  );
}
