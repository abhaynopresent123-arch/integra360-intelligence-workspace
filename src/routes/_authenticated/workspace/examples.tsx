import { createFileRoute } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";

import { DecisionBadge, PageHeader, Panel } from "@/components/workspace/parts";
import { FICTIONAL_TENDERS } from "@/lib/example-tenders";
import { formatDeadline, formatValue } from "@/lib/tenders";

export const Route = createFileRoute("/_authenticated/workspace/examples")({
  head: () => ({
    meta: [{ title: "Fictional examples | Integra360 workspace" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Examples,
});

function Examples() {
  return (
    <>
      <PageHeader title="Fictional examples" description="Illustrations of how a tender record can be filled in." />
      <div role="note" className="mb-8 flex gap-3 rounded-xl border border-warning/50 bg-warning/10 p-5 text-sm">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
        <p>
          <strong>Everything on this page is made up.</strong> These buyers, countries, values and deadlines
          do not exist. They are not stored with your tenders, cannot be edited, and are never counted on
          the dashboard or included in exports.
        </p>
      </div>
      <ul className="grid gap-5 xl:grid-cols-3">
        {FICTIONAL_TENDERS.map((t) => (
          <li key={t.id}>
            <Panel className="h-full border-dashed">
              <span className="rounded-full bg-warning px-2.5 py-0.5 font-mono text-[0.7rem] font-medium uppercase tracking-wider text-warning-foreground">
                Fictional
              </span>
              <h2 className="mt-4 text-lg font-semibold">{t.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t.buyer} · {t.country}
              </p>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Value</dt>
                  <dd className="font-mono">{formatValue(t.estimated_value, t.currency)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Deadline</dt>
                  <dd className="text-right">{formatDeadline(t.deadline_at, t.deadline_timezone)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Decision</dt>
                  <dd>
                    <DecisionBadge decision={t.decision} />
                  </dd>
                </div>
              </dl>
              <h3 className="eyebrow mt-5">Eligibility</h3>
              <ul className="mt-2 space-y-1.5 text-sm">
                {t.eligibility.map((i) => (
                  <li key={i.label}>
                    <span className="font-mono text-muted-foreground">{i.met ? "[x]" : "[ ]"}</span> {i.label}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm text-muted-foreground">{t.notes}</p>
            </Panel>
          </li>
        ))}
      </ul>
    </>
  );
}
