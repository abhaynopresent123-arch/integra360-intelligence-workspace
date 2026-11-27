import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { DecisionBadge, EmptyState, PageHeader, Panel } from "@/components/workspace/parts";
import { LiveTenderFeed } from "@/components/workspace/LiveTenderFeed";
import { MarketingStudio } from "@/components/workspace/MarketingStudio";
import { TenderSources } from "@/components/workspace/TenderSources";
import { Button } from "@/components/ui/button";
import { computeMetrics, formatDeadline, formatValue } from "@/lib/tenders";
import { tendersQuery, useWorkspace } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/workspace/")({
  head: () => ({
    meta: [{ title: "Dashboard | Integra360 workspace" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Dashboard,
});

function Metric({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Panel>
      <p className="eyebrow">{label}</p>
      <p className="mt-3 font-display text-5xl leading-none">{value}</p>
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </Panel>
  );
}

function Dashboard() {
  const ws = useWorkspace();
  const { data: tenders, isLoading, error } = useQuery(tendersQuery(ws.organizationId));

  if (isLoading) return <p className="text-muted-foreground">Loading tenders…</p>;
  if (error || !tenders) return <p role="alert">The dashboard could not be loaded. Please refresh the page.</p>;

  const now = new Date();
  const m = computeMetrics(tenders, now);
  const upcoming = tenders
    .filter((t) => t.deadline_at && new Date(t.deadline_at) >= now)
    .slice(0, 5);
  const values = Object.entries(m.bidValueByCurrency);
  const share = (n: number) => (m.total === 0 ? 0 : Math.round((n / m.total) * 100));

  return (
    <>
      <PageHeader
        title="Tender Intelligence"
        description={`Every figure below is calculated from the tenders ${ws.organizationName} has entered. The separate procurement discovery feed is not included in these metrics.`}
        actions={
          <Button asChild>
            <Link to="/workspace/tenders">Manage tenders</Link>
          </Button>
        }
      />
      <TenderSources />
      <LiveTenderFeed />
      <MarketingStudio />
      {m.total === 0 ? (
        <EmptyState
          title="No tenders recorded yet"
          text="Add your first tender to see deadlines, bid decisions and pipeline value here."
          action={
            <Button asChild>
              <Link to="/workspace/tenders">Add a tender</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Tenders recorded" value={m.total} hint={`${m.open} still open`} />
            <Metric label="Due in 7 days" value={m.dueWithin7Days} hint="Open tenders closing within a week" />
            <Metric label="Awaiting decision" value={m.undecided} hint={`${m.overdueUndecided} past deadline without a decision`} />
            <Metric
              label="Bid rate"
              value={m.bidRate === null ? "–" : `${m.bidRate}%`}
              hint={m.bidRate === null ? "No bid / no-bid decisions yet" : `${m.bid} bid, ${m.noBid} no-bid`}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
            <Panel>
              <h2 className="text-lg font-semibold">Next deadlines</h2>
              {upcoming.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">No upcoming deadlines.</p>
              ) : (
                <ul className="mt-4 divide-y divide-border">
                  {upcoming.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{t.title}</p>
                        <p className="text-xs text-muted-foreground">{formatDeadline(t.deadline_at, t.deadline_timezone)}</p>
                      </div>
                      <DecisionBadge decision={t.decision} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <div className="space-y-6">
              <Panel>
                <h2 className="text-lg font-semibold">Decisions</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  {(
                    [
                      ["Bid", m.bid, "bg-primary"],
                      ["No-bid", m.noBid, "bg-destructive"],
                      ["Undecided", m.undecided, "bg-warning"],
                    ] as const
                  ).map(([label, count, bar]) => (
                    <div key={label}>
                      <div className="flex justify-between">
                        <dt>{label}</dt>
                        <dd className="font-mono">{count}</dd>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-muted" aria-hidden="true">
                        <div className={`h-full rounded-full ${bar}`} style={{ width: `${share(count)}%` }} />
                      </div>
                    </div>
                  ))}
                </dl>
              </Panel>
              <Panel>
                <h2 className="text-lg font-semibold">Value of tenders marked Bid</h2>
                {values.length === 0 ? (
                  <p className="mt-4 text-sm text-muted-foreground">
                    No tender marked Bid has both a value and a currency yet.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-2">
                    {values.map(([currency, total]) => (
                      <li key={currency} className="font-mono text-lg">
                        {formatValue(total, currency)}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-xs text-muted-foreground">Shown per currency. Currencies are never converted or added together.</p>
              </Panel>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {m.eligibilityComplete} of {m.total} tenders have every eligibility point met.
          </p>
        </div>
      )}
    </>
  );
}
