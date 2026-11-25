import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { DECISION_LABEL, type Decision } from "@/lib/tenders";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const DECISION_STYLE: Record<Decision, string> = {
  bid: "border-primary/40 bg-primary/15 text-primary",
  no_bid: "border-destructive/40 bg-destructive/15 text-destructive",
  undecided: "border-warning/40 bg-warning/15 text-warning",
};

export function DecisionBadge({ decision }: { decision: Decision }) {
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium", DECISION_STYLE[decision])}>
      {DECISION_LABEL[decision]}
    </span>
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-xl border border-border bg-card p-6", className)}>{children}</div>;
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-6 py-14 text-center">
      <h2 className="font-display text-2xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
