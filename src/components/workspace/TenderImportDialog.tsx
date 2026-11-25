import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { buildImportPreview, guessMapping, IMPORT_FIELDS, MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, parseCsv, type ColumnMapping, type ImportContext } from "@/lib/tender-import";
import type { Member } from "@/lib/workspace";

type Existing = ImportContext["existing"];

async function readExisting(organizationId: string): Promise<Existing> {
  const result: Existing = [];
  const size = 500;
  for (let start = 0; ;) {
    const { data, error } = await supabase.from("tenders")
      .select("id,title,reference_no,deadline_at")
      .eq("organization_id", organizationId).order("id").range(start, start + size - 1);
    if (error) throw error;
    if (!data?.length) return result;
    result.push(...data);
    // Request the next page even if a server-side response limit shortened this one.
    start += data.length;
  }
}

// Stable file identity, scoped by organisation in the existing unique index.
// Deliberately independent of column mapping: reimporting the same file does not
// overwrite rows already saved. Corrected rows can be submitted in a new file.
async function fileIdentity(bytes: ArrayBuffer): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  digest[6] = ((digest[6] ?? 0) & 15) | 128;
  digest[8] = ((digest[8] ?? 0) & 63) | 128;
  const hex = Array.from(digest.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

function downloadTemplate() {
  const csv = "Title,Reference number,Buyer,Country,Currency,Estimated value,Submission deadline,Deadline time zone,Source link,Notes\r\n";
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "integra360-tender-import.csv";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const PAGE_SIZE = 25;

export function TenderImportDialog({ organizationId, userId, members, onClose, onChanged }: {
  organizationId: string;
  userId: string;
  members: Member[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [grid, setGrid] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [existing, setExisting] = useState<Existing>([]);
  const [fileId, setFileId] = useState("");
  const [fileName, setFileName] = useState("");
  const [zone, setZone] = useState("Asia/Kolkata");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [page, setPage] = useState(0);
  const [confirmed, setConfirmed] = useState(false);

  const review = useMemo(() => {
    if (!grid.length) return { preview: null, issue: "" };
    try {
      const columns = Object.values(mapping).filter((v) => v !== undefined);
      if (new Set(columns).size !== columns.length) throw new Error("Map each CSV column to only one field.");
      return { preview: buildImportPreview(grid, mapping, { defaultTimeZone: zone, members, existing }), issue: "" };
    } catch (err) {
      return { preview: null, issue: err instanceof Error ? err.message : "Cannot preview this file." };
    }
  }, [grid, mapping, zone, members, existing]);

  async function load(file: File) {
    setBusy(true);
    setError("");
    setResult("");
    setConfirmed(false);
    setGrid([]);
    setFileId("");
    setFileName("");
    setPage(0);
    try {
      if (!/\.csv$/i.test(file.name)) throw new Error("Choose a CSV file. Save Excel workbooks as CSV UTF-8 first.");
      if (file.size > MAX_IMPORT_BYTES) throw new Error("Maximum file size is 2 MB.");
      const bytes = await file.arrayBuffer();
      const rows = parseCsv(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      if (rows.length > MAX_IMPORT_ROWS + 1 && rows.slice(1).filter((row) => row.some((cell) => cell.trim())).length > MAX_IMPORT_ROWS) {
        throw new Error("Maximum 2,000 data rows per file.");
      }
      if ((rows[0]?.length ?? 0) > 100) throw new Error("Maximum 100 columns per file.");
      if (rows.length > 10000) throw new Error("Too many blank or data rows. Remove empty rows before uploading.");
      if (!rows[0]?.some((cell) => cell.trim())) throw new Error("The first row must contain column headings.");
      const [id, records] = await Promise.all([fileIdentity(bytes), readExisting(organizationId)]);
      setExisting(records);
      setMapping(guessMapping(rows[0] ?? []));
      setGrid(rows);
      setFileId(id);
      setFileName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load CSV.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!review.preview?.ready || !fileId || !confirmed || busy) return;
    setBusy(true);
    setError("");
    setResult("");
    let inserted = 0;
    let skippedAtSave = 0;
    try {
      const fresh = await readExisting(organizationId);
      const current = buildImportPreview(grid, mapping, { defaultTimeZone: zone, members, existing: fresh });
      const ready = current.rows.flatMap((r) => r.tender ? [r.tender] : []);
      const previouslyReady = review.preview.rows.filter((r) => r.status === "ready").map((r) => r.record);
      if (JSON.stringify(ready.map((r) => r.import_row)) !== JSON.stringify(previouslyReady)) {
        setExisting(fresh);
        setConfirmed(false);
        setPage(0);
        setError("The tender register changed. Review the refreshed preview and confirm again.");
        return;
      }
      for (let start = 0; start < ready.length; start += 100) {
        const batch = ready.slice(start, start + 100).map((r) => ({
          ...r,
          eligibility: r.eligibility as unknown as Json,
          organization_id: organizationId,
          created_by: userId,
          import_id: fileId,
        }));
        const { data, error } = await supabase.from("tenders").upsert(batch, {
          onConflict: "organization_id,import_id,import_row",
          ignoreDuplicates: true,
        }).select("id");
        if (error) throw new Error(error.message);
        inserted += data?.length ?? 0;
        skippedAtSave += batch.length - (data?.length ?? 0);
      }
      setResult(`Saved ${inserted} new tenders. ${current.duplicates} preview duplicates, ${current.invalid} invalid rows and ${skippedAtSave} previously imported rows skipped.`);
      setGrid([]);
      setFileId("");
    } catch (err) {
      setError(`Import stopped after ${inserted} confirmed new records. Reopen or retry the same file; previously imported rows are protected from overwrite. ${err instanceof Error ? err.message : "Database request failed."}`);
      setConfirmed(false);
      try { setExisting(await readExisting(organizationId)); } catch { /* a retry rechecks the register */ }
    } finally {
      onChanged();
      setBusy(false);
    }
  }

  const preview = review.preview;
  const totalPages = Math.max(1, Math.ceil((preview?.rows.length ?? 0) / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl" onEscapeKeyDown={(e) => { if (busy) e.preventDefault(); }} onPointerDownOutside={(e) => { if (busy) e.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-normal">Import tender CSV</DialogTitle>
          <DialogDescription>Upload, map columns and review before saving. Existing records are never overwritten by this tool.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <Button type="button" variant="outline" onClick={downloadTemplate} disabled={busy}>Download CSV template</Button>
          <div>
            <label htmlFor="tender-file" className="text-sm font-medium">CSV UTF-8 file (up to 2 MB / 2,000 rows)</label>
            <input id="tender-file" className="field mt-2" type="file" accept=".csv,text/csv" disabled={busy}
              onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void load(file); }} />
            {fileName && <p className="mt-1 break-all text-sm text-muted-foreground">{fileName}</p>}
          </div>
          {grid.length > 0 && (
            <>
              <fieldset disabled={busy} className="space-y-3">
                <legend className="font-semibold">Column mapping</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {IMPORT_FIELDS.map((field) => (
                    <label key={field.key} className="text-sm">
                      {field.label}{field.required ? " (required)" : ""}
                      <select className="field mt-1" value={mapping[field.key] ?? ""} onChange={(e) => {
                        const v = e.target.value;
                        setMapping((m) => { const next = { ...m }; if (v === "") delete next[field.key]; else next[field.key] = Number(v); return next; });
                        setConfirmed(false); setPage(0);
                      }}>
                        <option value="">Not mapped</option>
                        {(grid[0] ?? []).map((heading, index) => <option key={index} value={index}>{index + 1}: {heading || "(blank)"}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
                <label className="block text-sm">Default time zone (IANA name)
                  <input className="field mt-1" value={zone} onChange={(e) => { setZone(e.target.value); setConfirmed(false); setPage(0); }} />
                </label>
                <p className="text-xs text-muted-foreground">Dates are day-first or ISO. A date without a time is interpreted as 23:59 in the stated zone. Verify actual closing times against official notices before confirming. Imported decisions and checked eligibility are copied from your file, not independently verified.</p>
              </fieldset>
              {review.issue && <p role="alert" className="text-sm text-destructive">{review.issue}</p>}
              {preview && (
                <div className="space-y-3">
                  <h3 className="font-semibold">Review rows</h3>
                  <p className="text-sm" aria-live="polite">{preview.ready} ready · {preview.duplicates} duplicates · {preview.invalid} invalid · {preview.total} total</p>
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-left text-xs">
                      <thead><tr>{["Row", "Status", "Title / reference", "Deadline (UTC)", "Mapped values / problems"].map((h) => <th key={h} scope="col" className="p-2">{h}</th>)}</tr></thead>
                      <tbody className="divide-y divide-border">
                        {preview.rows.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE).map((row) => (
                          <tr key={row.record} className="align-top">
                            <td className="p-2">{row.record}</td><td className="p-2">{row.status}</td>
                            <td className="max-w-56 break-words p-2">{row.values.title || "—"}<br />{row.values.reference_no}</td>
                            <td className="p-2">{row.tender?.deadline_at || "—"}</td>
                            <td className="max-w-64 break-words p-2">
                              {row.messages.length > 0 && <p>{row.messages.join(" ")}</p>}
                              <details><summary className="cursor-pointer text-primary">Mapped values</summary>
                                <dl className="mt-1 space-y-1">{IMPORT_FIELDS.filter((field) => mapping[field.key] !== undefined).map((field) => (
                                  <div key={field.key}><dt className="font-medium">{field.label}</dt><dd className="whitespace-pre-wrap break-words">{row.values[field.key] || "—"}</dd></div>
                                ))}</dl>
                              </details>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" disabled={currentPage === 0 || busy} onClick={() => setPage(currentPage - 1)}>Previous</Button>
                    <span className="text-xs">Page {currentPage + 1} of {totalPages}</span>
                    <Button type="button" variant="outline" size="sm" disabled={currentPage + 1 === totalPages || busy} onClick={() => setPage(currentPage + 1)}>Next</Button>
                  </div>
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" checked={confirmed} disabled={busy || !preview.ready} onChange={(e) => setConfirmed(e.target.checked)} />
                    <span>I reviewed the mapped data, deadline assumptions and eligibility claims. Save ready rows only; skip duplicates and invalid rows.</span>
                  </label>
                </div>
              )}
            </>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {result && <p role="status" className="text-sm">{result}</p>}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Close</Button>
          <Button type="button" disabled={busy || !confirmed || !preview?.ready} onClick={() => void save()}>{busy ? "Working…" : `Save ${preview?.ready ?? 0} ready rows`}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
