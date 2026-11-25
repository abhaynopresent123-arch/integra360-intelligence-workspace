import { ExternalLink, Globe, Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Panel } from "@/components/workspace/parts";

const SOURCES = [
  { name: "Central Public Procurement Portal", region: "India", url: "https://eprocure.gov.in/eprocure/app", scope: "Central government and public-sector works" },
  { name: "Assam eProcurement", region: "India", url: "https://assamtenders.gov.in/nicgep/app", scope: "State civil works and infrastructure" },
  { name: "NHPC", region: "India", url: "https://www.nhpcindia.com/welcome/tender", scope: "Hydropower construction and maintenance" },
  { name: "World Bank", region: "International", url: "https://projects.worldbank.org/en/projects-operations/opportunities?srce=both", scope: "Bank-financed infrastructure and works" },
  { name: "Asian Development Bank", region: "International", url: "https://www.adb.org/business/project-procurement/business-opportunities", scope: "Asia-Pacific infrastructure procurement" },
  { name: "UN Global Marketplace", region: "International", url: "https://www.ungm.org/public/Notice", scope: "UN procurement notices, including works" },
] as const;

const KEYWORDS = ["Civil works", "Hydropower", "Tunnel", "Excavation", "Concrete lining", "Road", "Bridge", "Water infrastructure", "Building"];

export function TenderSources({ onAdd }: { onAdd: () => void }) {
  const [region, setRegion] = useState<"All" | "India" | "International">("All");
  const sources = SOURCES.filter((source) => region === "All" || source.region === region);

  return (
    <details className="mb-6 rounded-xl border border-border bg-card">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
        <Globe className="size-5 text-primary" aria-hidden="true" />
        <span className="flex-1">Tender sources &amp; bid readiness</span>
        <span className="text-xs text-muted-foreground">Expand / collapse</span>
      </summary>
      <div className="space-y-5 border-t border-border p-4 sm:p-6">
        <p className="text-sm text-muted-foreground">
          Official procurement source directory, not a live feed. Open a portal, search for works,
          then manually record the actual notice URL, tender reference and confirmed submission deadline.
          Check amendments and local time zones before making a bid decision.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="source-region" className="text-sm font-medium">Market</label>
          <select id="source-region" className="field w-auto" value={region} onChange={(event) => {
            const value = event.target.value;
            if (value === "All" || value === "India" || value === "International") setRegion(value);
          }}>
            <option value="All">All markets</option>
            <option value="India">India</option>
            <option value="International">International</option>
          </select>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {sources.map((source) => (
            <Panel key={source.name} className="p-4">
              <p className="eyebrow">{source.region}</p>
              <h3 className="mt-1 font-semibold">{source.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{source.scope}</p>
              <a href={source.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm text-primary underline underline-offset-4">
                Open portal <ExternalLink className="size-3" aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </Panel>
          ))}
        </div>
        <div>
          <h3 className="text-sm font-medium">Suggested search keywords</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {KEYWORDS.map((keyword) => (
              <li key={keyword} className="rounded-full border border-border px-3 py-1 text-xs">{keyword}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-border p-4">
          <h3 className="font-semibold">Before deciding to bid</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Compare the notice requirements with documented company registrations, similar work,
            turnover, working capital, bid security, equipment, personnel, jurisdiction and joint venture rules.
            Unknown or missing evidence is not a confirmed qualification. Record evidence references
            in the tender notes and leave the decision undecided until a responsible person reviews it.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Use the standard eligibility list in Add tender. No company qualifications or live opportunities
            are inferred or guaranteed.
          </p>
          <Button type="button" className="mt-4" onClick={onAdd}><Plus /> Record a verified opportunity</Button>
        </div>
      </div>
    </details>
  );
}
