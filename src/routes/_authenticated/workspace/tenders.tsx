import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Download, ExternalLink, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useWebMCP } from "use-webmcp-tool";

import { DecisionBadge, EmptyState, PageHeader } from "@/components/workspace/parts";
import { TenderForm, type TenderPayload } from "@/components/workspace/TenderForm";
import { LiveTenderFeed } from "@/components/workspace/LiveTenderFeed";
import { TenderSources } from "@/components/workspace/TenderSources";
import { TenderQualification } from "@/components/workspace/TenderQualification";
import { TenderImport } from "@/components/workspace/TenderImport";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  canDeleteTender,
  DECISION_LABEL,
  EMPTY_FILTERS,
  filterTenders,
  formatDeadline,
  formatValue,
  tendersToCsv,
  type Decision,
  type DeadlineFilter,
  type Tender,
  type TenderFilters,
} from "@/lib/tenders";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";
import { membersQuery, tendersQuery, useWorkspace } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/workspace/tenders")({
  head: () => ({
    meta: [{ title: "Tenders | Integra360 workspace" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: TendersPage,
});

const DAY_MS = 24 * 60 * 60 * 1000;

// Descriptors for browser assistants. Kept constant so the tools are registered once.
const NO_ARGS_SCHEMA = { type: "object", properties: {}, additionalProperties: false } as const;
const DECISION_VALUES = ["all", "undecided", "bid", "no_bid"] as const;
const DEADLINE_VALUES = ["all", "upcoming", "next7", "past", "none"] as const;
const FILTER_SCHEMA = {
  type: "object",
  properties: {
    search: { type: "string", description: "Text to match in title, buyer, reference, country or notes. Empty string clears it." },
    country: { type: "string", description: 'Exact country name from the country filter, or "all".' },
    decision: { type: "string", enum: DECISION_VALUES, description: "Bid decision to show." },
    owner: { type: "string", description: 'Owner name exactly as shown in the owner filter, "unassigned", or "all".' },
    deadline: { type: "string", enum: DEADLINE_VALUES, description: "Deadline window to show." },
  },
  additionalProperties: false,
} as const;

interface FilterArgs {
  search?: unknown;
  country?: unknown;
  decision?: unknown;
  owner?: unknown;
  deadline?: unknown;
}

function TendersPage() {
  const ws = useWorkspace();
  const queryClient = useQueryClient();
  const tenders = useQuery(tendersQuery(ws.organizationId));
  const members = useQuery(membersQuery(ws.organizationId));
  const [filters, setFilters] = useState<TenderFilters>(EMPTY_FILTERS);
  const [editing, setEditing] = useState<Tender | "new" | null>(null);
  const [deleting, setDeleting] = useState<Tender | null>(null);
  const [importing, setImporting] = useState(false);

  const all = useMemo(() => tenders.data ?? [], [tenders.data]);
  const memberList = members.data ?? [];
  const now = new Date();
  const visible = useMemo(() => filterTenders(all, filters, new Date()), [all, filters]);
  const countries = useMemo(
    () => Array.from(new Set(all.map((t) => t.country).filter((c): c is string => !!c))).sort(),
    [all],
  );
  const ownerName = (id: string | null) => (id ? (memberList.find((m) => m.userId === id)?.name ?? "Former member") : "");
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["tenders", ws.organizationId] });

  const save = useMutation({
    mutationFn: async (payload: TenderPayload) => {
      const row = { ...payload, eligibility: payload.eligibility as unknown as Json };
      const { error } =
        editing && editing !== "new"
          ? await supabase.from("tenders").update(row).eq("id", editing.id)
          : await supabase.from("tenders").insert({ ...row, organization_id: ws.organizationId, created_by: ws.userId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(editing === "new" ? "Tender added" : "Tender updated");
      setEditing(null);
      void refresh();
    },
    onError: (e: Error) => toast.error(e.message || "The tender could not be saved"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from("tenders").delete().eq("id", id).select("id");
      if (error) throw error;
      if (data.length === 0) throw new Error("You do not have permission to delete this tender.");
    },
    onSuccess: () => {
      toast.success("Tender deleted");
      setDeleting(null);
      void refresh();
    },
    onError: (e: Error) => toast.error(e.message || "The tender could not be deleted"),
  });

  function exportCsv() {
    const csv = tendersToCsv(visible, ownerName);
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `tenders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const set = <K extends keyof TenderFilters>(key: K, value: TenderFilters[K]) =>
    setFilters((f) => ({ ...f, [key]: value }));
  const filtered = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);

  /** Checks every supplied value against the filter controls before changing anything. */
  function applyFilterArgs(args: FilterArgs): TenderFilters {
    const next = { ...filters };
    if (args.search !== undefined) {
      if (typeof args.search !== "string") throw new Error("search must be text.");
      next.search = args.search;
    }
    if (args.country !== undefined) {
      if (typeof args.country !== "string" || (args.country !== "all" && !countries.includes(args.country))) {
        throw new Error('Unknown country; use "all" or a country from the country filter.');
      }
      next.country = args.country;
    }
    if (args.decision !== undefined) {
      if (!(DECISION_VALUES as readonly unknown[]).includes(args.decision)) {
        throw new Error("Unknown decision; expected all, undecided, bid or no_bid.");
      }
      next.decision = args.decision as Decision | "all";
    }
    if (args.owner !== undefined) {
      if (args.owner === "all" || args.owner === "unassigned") next.ownerId = args.owner;
      else {
        const matches = typeof args.owner === "string" ? memberList.filter((m) => m.name === args.owner) : [];
        const match = matches[0];
        if (matches.length !== 1 || !match) throw new Error('Owner not found or ambiguous; use "all", "unassigned" or a name from the owner filter.');
        next.ownerId = match.userId;
      }
    }
    if (args.deadline !== undefined) {
      if (!(DEADLINE_VALUES as readonly unknown[]).includes(args.deadline)) {
        throw new Error("Unknown deadline; expected all, upcoming, next7, past or none.");
      }
      next.deadline = args.deadline as DeadlineFilter;
    }
    setFilters(next);
    return next;
  }

  useWebMCP({
    name: "list_visible_tenders",
    description: "List the tenders currently shown on the tenders page, respecting the active filters.",
    inputSchema: NO_ARGS_SCHEMA,
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: () =>
      runWebMCPTool("list_visible_tenders", () => {
        if (tenders.isLoading) return "Tenders are still loading; try again shortly.";
        if (tenders.error) throw new Error("Tenders could not be loaded.");
        if (visible.length === 0) return all.length === 0 ? "No tenders recorded yet." : "No tenders match the current filters.";
        const lines = visible.slice(0, 100).map((t) =>
          [
            t.title,
            [t.buyer, t.country, t.reference_no].filter(Boolean).join(", "),
            formatValue(t.estimated_value, t.currency),
            formatDeadline(t.deadline_at, t.deadline_timezone),
            DECISION_LABEL[t.decision],
            ownerName(t.owner_id) || "Unassigned",
          ]
            .filter(Boolean)
            .join(" | "),
        );
        const more = visible.length > 100 ? `\n…and ${visible.length - 100} more; narrow the filters.` : "";
        return `Showing ${visible.length} of ${all.length} tenders:\n${lines.join("\n")}${more}`;
      }),
  });

  useWebMCP({
    name: "filter_tenders",
    description:
      "Change which tenders are shown on the tenders page by search text, country, bid decision, owner or deadline. Only the supplied filters change.",
    inputSchema: FILTER_SCHEMA,
    execute: (args: FilterArgs) =>
      runWebMCPTool("filter_tenders", () => {
        const next = applyFilterArgs(args);
        return `Filters applied; ${filterTenders(all, next, new Date()).length} of ${all.length} tenders match.`;
      }),
  });

  return (
    <>
      <PageHeader
        title="Tenders"
        description="Tenders entered or uploaded by your team. Nothing here is imported automatically."
        actions={
          <>
            <Button variant="outline" onClick={exportCsv} disabled={visible.length === 0}>
              <Download /> Export CSV
            </Button>
            <Button variant="outline" onClick={() => setImporting(true)} disabled={tenders.isLoading || !!tenders.error}>
              <Upload /> Import CSV
            </Button>
            <Button onClick={() => setEditing("new")}>
              <Plus /> Add tender
            </Button>
          </>
        }
      />

      <LiveTenderFeed />
      <TenderQualification tenders={all} />
      <details className="my-4"><summary className="cursor-pointer font-semibold">Other official procurement portals</summary><TenderSources /></details>
      <h2 className="mb-3 font-display text-2xl">Private company tender register</h2>
      <form role="search" aria-label="Filter tenders" className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5" onSubmit={(e) => e.preventDefault()}>
        <div>
          <label htmlFor="f-search" className="sr-only">
            Search
          </label>
          <input id="f-search" type="search" placeholder="Search title, buyer, reference…" className="field" value={filters.search} onChange={(e) => set("search", e.target.value)} />
        </div>
        <div>
          <label htmlFor="f-country" className="sr-only">
            Country
          </label>
          <select id="f-country" className="field" value={filters.country} onChange={(e) => set("country", e.target.value)}>
            <option value="all">All countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-decision" className="sr-only">
            Bid decision
          </label>
          <select id="f-decision" className="field" value={filters.decision} onChange={(e) => set("decision", e.target.value as Decision | "all")}>
            <option value="all">All decisions</option>
            {(Object.keys(DECISION_LABEL) as Decision[]).map((d) => (
              <option key={d} value={d}>
                {DECISION_LABEL[d]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-owner" className="sr-only">
            Owner
          </label>
          <select id="f-owner" className="field" value={filters.ownerId} onChange={(e) => set("ownerId", e.target.value)}>
            <option value="all">All owners</option>
            <option value="unassigned">Unassigned</option>
            {memberList.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-deadline" className="sr-only">
            Deadline
          </label>
          <select id="f-deadline" className="field" value={filters.deadline} onChange={(e) => set("deadline", e.target.value as DeadlineFilter)}>
            <option value="all">Any deadline</option>
            <option value="next7">Due in 7 days</option>
            <option value="upcoming">Upcoming</option>
            <option value="past">Past</option>
            <option value="none">No deadline set</option>
          </select>
        </div>
      </form>

      <p className="mb-3 text-sm text-muted-foreground" aria-live="polite">
        Showing {visible.length} of {all.length} tenders
        {filtered && (
          <>
            {" · "}
            <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => setFilters(EMPTY_FILTERS)}>
              Clear filters
            </button>
          </>
        )}
      </p>

      {tenders.isLoading ? (
        <p className="text-muted-foreground">Loading tenders…</p>
      ) : tenders.error ? (
        <p role="alert">Tenders could not be loaded. Please refresh the page.</p>
      ) : all.length === 0 ? (
        <EmptyState
          title="No tenders recorded yet"
          text="Add a tender from an official notice to start tracking its deadline, eligibility and bid decision."
          action={
            <Button onClick={() => setEditing("new")}>
              <Plus /> Add tender
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState title="No tenders match these filters" text="Try clearing one or more filters." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-deep text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Tender</th>
                <th scope="col" className="hidden px-4 py-3 font-medium lg:table-cell">Value</th>
                <th scope="col" className="hidden px-4 py-3 font-medium md:table-cell">Deadline</th>
                <th scope="col" className="hidden px-4 py-3 font-medium xl:table-cell">Eligibility</th>
                <th scope="col" className="px-4 py-3 font-medium">Decision</th>
                <th scope="col" className="hidden px-4 py-3 font-medium lg:table-cell">Owner</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visible.map((t) => {
                const due = t.deadline_at ? new Date(t.deadline_at).getTime() - now.getTime() : null;
                const deadlineTone =
                  due === null ? "text-muted-foreground" : due < 0 ? "text-muted-foreground line-through" : due <= 7 * DAY_MS ? "text-warning" : "";
                const met = t.eligibility.filter((i) => i.met).length;
                return (
                  <tr key={t.id} className="align-top hover:bg-card/60">
                    <td className="px-4 py-4">
                      <p className="font-medium">{t.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {[t.buyer, t.country, t.reference_no].filter(Boolean).join(" · ") || "No buyer recorded"}
                      </p>
                      <p className={`mt-1 text-xs md:hidden ${deadlineTone}`}>{formatDeadline(t.deadline_at, t.deadline_timezone)}</p>
                      {t.source_url && (
                        <a href={t.source_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-primary underline-offset-4 hover:underline">
                          Source <ExternalLink className="size-3" aria-hidden="true" />
                          <span className="sr-only">(opens in a new tab)</span>
                        </a>
                      )}
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-4 font-mono lg:table-cell">{formatValue(t.estimated_value, t.currency)}</td>
                    <td className={`hidden px-4 py-4 md:table-cell ${deadlineTone}`}>{formatDeadline(t.deadline_at, t.deadline_timezone)}</td>
                    <td className="hidden whitespace-nowrap px-4 py-4 font-mono xl:table-cell">
                      {t.eligibility.length === 0 ? "–" : `${met} / ${t.eligibility.length}`}
                    </td>
                    <td className="px-4 py-4">
                      <DecisionBadge decision={t.decision} />
                    </td>
                    <td className="hidden px-4 py-4 lg:table-cell">{ownerName(t.owner_id) || <span className="text-muted-foreground">Unassigned</span>}</td>
                    <td className="px-4 py-4">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Edit ${t.title}`} onClick={() => setEditing(t)}>
                          <Pencil />
                        </Button>
                        {canDeleteTender(ws.role) && (
                          <Button variant="ghost" size="icon" aria-label={`Delete ${t.title}`} onClick={() => setDeleting(t)}>
                            <Trash2 />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <TenderForm
          key={editing === "new" ? "new" : editing.id}
          tender={editing === "new" ? null : editing}
          members={memberList}
          saving={save.isPending}
          onClose={() => setEditing(null)}
          onSave={(payload) => save.mutate(payload)}
        />
      )}

      {importing && (
        <TenderImport
          organizationId={ws.organizationId}
          userId={ws.userId}
          tenders={all}
          members={memberList}
          onClose={() => setImporting(false)}
          onSaved={() => void refresh()}
        />
      )}

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this tender?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deleting?.title}” will be permanently removed for everyone in {ws.organizationName}. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                if (deleting) remove.mutate(deleting.id);
              }}
            >
              {remove.isPending ? "Deleting…" : "Delete tender"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
