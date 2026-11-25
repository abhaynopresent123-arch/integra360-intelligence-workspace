import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, Radar } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/workspace/parts";
import { RADAR_SECTORS, radarMatches, type RadarNotice, type RadarSector } from "@/lib/tender-radar";
import { searchTenderRadar } from "@/lib/tender-radar.functions";
import type { Tender } from "@/lib/tenders";

type RadarResult = { notices: RadarNotice[]; total: number | null; skipped: number; retrievedAt: string; page: number };

export function TenderRadar({ organizationId, existing, onReview }: {
  organizationId: string;
  existing: Tender[];
  onReview: (notice: RadarNotice) => void;
}) {
  const search = useServerFn(searchTenderRadar);
  const [sector, setSector] = useState<RadarSector>("construction");
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [keyword, setKeyword] = useState("");
  const [country, setCountry] = useState("");
  const [result, setResult] = useState<RadarResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const refs = new Set(existing.map((t) => t.reference_no?.trim().toLowerCase()));
  const countries = Array.from(new Set(result?.notices.flatMap((notice) => notice.buyerCountries) ?? [])).sort();
  const visible = result?.notices.filter((notice) => radarMatches(notice, keyword, country)) ?? [];

  async function run(page: number) {
    if (busy) return;
    setBusy(true);
    setError("");
    setResult(null);
    setCountry("");
    try {
      const response = await search({ data: { organizationId, sector, days, page } });
      setResult(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tender search failed.");
    } finally {
      setBusy(false);
    }
  }

  function reset() { setResult(null); setCountry(""); setError(""); }

  return (
    <details className="mb-6 rounded-xl border border-border bg-card">
      <summary className="flex cursor-pointer items-center gap-3 p-4 font-medium">
        <Radar className="size-5 text-primary" aria-hidden="true" />
        Tender Radar — EU procurement
      </summary>
      <div className="space-y-4 border-t border-border p-4 sm:p-6">
        <p className="text-sm text-muted-foreground">
          Search the official European Union TED API on demand. Coverage is limited to selected
          competition notice types, CPV sectors and publication windows. A result is not a
          guarantee of eligibility, an open bid or a verified deadline. Review the official
          notice, amendments and individual lots before recording a tender.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Sector
            <select className="field mt-1" value={sector} disabled={busy} onChange={(e) => {
              const value = e.target.value;
              if (Object.prototype.hasOwnProperty.call(RADAR_SECTORS, value)) { setSector(value as RadarSector); reset(); }
            }}>
              {Object.entries(RADAR_SECTORS).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}
            </select>
          </label>
          <label className="text-sm">Published within
            <select className="field mt-1" value={days} disabled={busy} onChange={(e) => {
              const value = Number(e.target.value);
              if (value === 7 || value === 30 || value === 90) { setDays(value); reset(); }
            }}>
              <option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option>
            </select>
          </label>
        </div>
        <Button type="button" disabled={busy} onClick={() => void run(1)}>{busy ? "Searching TED…" : "Search / refresh notices"}</Button>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {result && (
          <>
            <p role="status" className="text-xs text-muted-foreground">
              Retrieved {new Date(result.retrievedAt).toLocaleString()} · Page {result.page} · {result.total === null ? "Total unavailable" : result.total + " notices reported by TED"} · {result.skipped} duplicate or incomplete entries omitted
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">Filter this page by title / buyer / reference
                <input type="search" className="field mt-1" maxLength={120} value={keyword} onChange={(e) => setKeyword(e.target.value)} />
              </label>
              <label className="text-sm">Buyer country code (not place of work)
                <select className="field mt-1" value={country} onChange={(e) => setCountry(e.target.value)}>
                  <option value="">All on this page</option>
                  {countries.map((code) => <option key={code}>{code}</option>)}
                </select>
              </label>
            </div>
            <p className="text-sm">Showing {visible.length} of {result.notices.length} parsed notices on this page.</p>
            {visible.map((notice) => {
              const known = refs.has(notice.reference.toLowerCase());
              return (
                <Panel key={notice.reference} className="space-y-2 p-4">
                  <p className="text-xs text-muted-foreground">{notice.reference} · Published {notice.published ?? "not stated"}</p>
                  <h3 className="break-words font-semibold">{notice.title}</h3>
                  <p className="break-words text-sm">{notice.buyer ?? "Buyer not stated"} · Buyer country: {notice.buyerCountries.join(", ") || "Not stated"}</p>
                  <p className="break-words text-sm text-muted-foreground">Reported lot deadline dates: {notice.deadlineDates.join(", ") || "Not stated"}. Verify time, zone and applicable lot.</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <a href={notice.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-primary underline">Official notice <ExternalLink className="size-3" /><span className="sr-only"> (new tab)</span></a>
                    <Button type="button" variant="outline" size="sm" disabled={known} onClick={() => onReview(notice)}>{known ? "Already in register" : "Review and add"}</Button>
                  </div>
                </Panel>
              );
            })}
            {visible.length === 0 && <p className="text-sm text-muted-foreground">No matching notices on this page. Try different filters or another publication window.</p>}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" disabled={busy || result.page <= 1} onClick={() => void run(result.page - 1)}>Previous page</Button>
              <Button type="button" variant="outline" size="sm" disabled={busy || result.page >= 20 || (result.total !== null ? result.page * 50 >= result.total : result.notices.length + result.skipped < 50)} onClick={() => void run(result.page + 1)}>Next page</Button>
            </div>
            <p className="text-xs text-muted-foreground">Maximum 20 pages per search. Filters apply to the current page only. No background monitoring or automatic imports.</p>
          </>
        )}
      </div>
    </details>
  );
}
