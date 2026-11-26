import { Upload } from "lucide-react";
import { useMemo, useRef, useState, type ChangeEvent } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  buildImportPreview,
  guessMapping,
  IMPORT_FIELDS,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_ROWS,
  parseCsv,
  type ColumnMapping,
  type ImportField,
  type ImportPreview,
  type RowStatus,
} from "@/lib/tender-import";
import { CSV_HEADERS, isValidTimeZone, type Tender } from "@/lib/tenders";
import type { Member } from "@/lib/workspace";
import { cn } from "@/lib/utils";

const ZONES = ["UTC", "Asia/Kolkata", "Asia/Dubai", "Asia/Riyadh", "Asia/Singapore", "Africa/Nairobi", "Africa/Johannesburg", "Europe/London", "America/New_York"];
const SHOWN_ROWS = 200;
const INSERT_BATCH = 200;
const UPDATE_BATCH = 5;

const STATUS_LABEL: Record<RowStatus, string> = {
  ready: "New",
  update: "Update",
  duplicate: "Skipped",
  invalid: "Needs fixing",
};
const STATUS_STYLE: Record<RowStatus, string> = {
  ready: "border-primary/40 bg-primary/15 text-primary",
  update: "border-warning/40 bg-warning/15 text-warning",
  duplicate: "border-border bg-muted text-muted-foreground",
  invalid: "border-destructive/40 bg-destructive/15 text-destructive",
};

interface Loaded {
  name: string;
  grid: string[][];
  /** Identifies this upload so a retry can never save the same row twice. */
  importId: string;
}

interface Outcome {
  added: number;
  updated: number;
  skipped: number;
  failed: number;
  error: string | null;
}

type Filter = "all" | RowStatus;

export function TenderImport({
  organizationId,
  userId,
  tenders,
  members,
  onClose,
  onSaved,
}: {
  organizationId: string;
  userId: string;
  tenders: Tender[];
  members: Member[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [step, setStep] = useState<"upload" | "map" | "review" | "done">("upload");
  const [fileError, setFileError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [saving, setSaving] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [timeZone, setTimeZone] = useState(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone && isValidTimeZone(zone) ? zone : "UTC";
  });
  const zones = useMemo(() => Array.from(new Set([timeZone, ...ZONES])), [timeZone]);

  const header = loaded?.grid[0] ?? [];
  const firstRow = loaded?.grid[1] ?? [];

  // Recomputed whenever the mapping, time zone or the saved tenders change.
  const checked = useMemo((): { preview: ImportPreview | null; error: string | null } => {
    if (!loaded) return { preview: null, error: null };
    try {
      return { preview: buildImportPreview(loaded.grid, mapping, { defaultTimeZone: timeZone, members, existing: tenders }), error: null };
    } catch (e) {
      return { preview: null, error: e instanceof Error ? e.message : "The file could not be checked." };
    }
  }, [loaded, mapping, timeZone, members, tenders]);
  const preview = checked.preview;

  async function chooseFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setFileError(null);
    if (file.size > MAX_IMPORT_BYTES) return setFileError("This file is larger than 2 MB. Split it into smaller files and import them one at a time.");
    try {
      const grid = parseCsv(await file.text());
      const head = grid[0];
      if (!head || head.every((c) => c.trim() === "")) return setFileError("The first row of the file must contain column headings.");
      const dataRows = grid.slice(1).filter((r) => r.some((c) => c.trim() !== "")).length;
      if (dataRows === 0) return setFileError("The file has headings but no tender rows.");
      if (dataRows > MAX_IMPORT_ROWS) return setFileError(`This file has ${dataRows} rows. The limit is ${MAX_IMPORT_ROWS} rows per import; split it into smaller files.`);
      setLoaded({ name: file.name, grid, importId: crypto.randomUUID() });
      setMapping(guessMapping(head));
      setStep("map");
    } catch (err) {
      setFileError(`The file could not be read as CSV. ${err instanceof Error ? err.message : ""}`.trim());
    }
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob(["\uFEFF", CSV_HEADERS.slice(0, 16).join(","), "\r\n"], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "tender-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const setColumn = (field: ImportField, value: string) =>
    setMapping((prev) => {
      const next = { ...prev };
      if (value === "") delete next[field];
      else next[field] = Number(value);
      return next;
    });

  async function save() {
    if (!preview || !loaded) return;
    setSaving(true);
    const result: Outcome = { added: 0, updated: 0, skipped: preview.duplicates + preview.invalid, failed: 0, error: null };
    const inserts = preview.rows.flatMap((r) =>
      r.tender
        ? [{ ...r.tender, eligibility: r.tender.eligibility as unknown as Json, organization_id: organizationId, created_by: userId, import_id: loaded.importId }]
        : [],
    );
    const updates = preview.rows.flatMap((r) => (r.existingId && r.patch ? [{ id: r.existingId, patch: r.patch }] : []));
    try {
      for (let i = 0; i < inserts.length; i += INSERT_BATCH) {
        const batch = inserts.slice(i, i + INSERT_BATCH);
        // A row of this upload that was already saved (e.g. after a retry) is left alone.
        const { data, error } = await supabase
          .from("tenders")
          .upsert(batch, { onConflict: "organization_id,import_id,import_row", ignoreDuplicates: true })
          .select("id");
        if (error) {
          result.failed += batch.length;
          result.error = error.message;
        } else {
          result.added += data.length;
          result.skipped += batch.length - data.length;
        }
      }
      for (let i = 0; i < updates.length; i += UPDATE_BATCH) {
        const answers = await Promise.all(
          updates.slice(i, i + UPDATE_BATCH).map(({ id, patch }) => {
            const { eligibility, ...rest } = patch;
            const row = eligibility ? { ...rest, eligibility: eligibility as unknown as Json } : rest;
            return supabase.from("tenders").update(row).eq("id", id).eq("organization_id", organizationId).select("id");
          }),
        );
        for (const { data, error } of answers) {
          if (error || !data || data.length === 0) {
            result.failed += 1;
            result.error = error?.message ?? "A tender could not be updated; it may have been deleted.";
          } else {
            result.updated += 1;
          }
        }
      }
    } catch (e) {
      result.error = e instanceof Error ? e.message : "The import was interrupted.";
      result.failed = inserts.length + updates.length - result.added - result.updated;
    }
    setSaving(false);
    setOutcome(result);
    setStep("done");
    onSaved();
  }

  const toSave = preview ? preview.ready + preview.updates : 0;
  const shown = preview ? preview.rows.filter((r) => filter === "all" || r.status === filter) : [];
  const counts: [Filter, string, number][] = preview
    ? [
        ["all", "All rows", preview.total],
        ["ready", "New", preview.ready],
        ["update", "Updates", preview.updates],
        ["invalid", "Need fixing", preview.invalid],
        ["duplicate", "Skipped", preview.duplicates],
      ]
    : [];

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-normal">Import tenders</DialogTitle>
          <DialogDescription>
            {step === "upload" && "Upload a CSV file of tenders your team has collected. Nothing is saved until you confirm."}
            {step === "map" && `Step 2 of 3 · Match the columns of ${loaded?.name ?? "your file"} to tender details.`}
            {step === "review" && "Step 3 of 3 · Check every row before saving."}
            {step === "done" && "Import finished."}
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center">
              <input ref={fileInput} id="import-file" type="file" accept=".csv,.tsv,.txt,text/csv" className="sr-only" onChange={chooseFile} />
              <Label htmlFor="import-file" className="sr-only">
                CSV file
              </Label>
              <Button type="button" onClick={() => fileInput.current?.click()}>
                <Upload /> Choose CSV file
              </Button>
              <p className="mt-3 text-sm text-muted-foreground">
                Up to {MAX_IMPORT_ROWS} rows and 2 MB. The first row must be column headings. From Excel, use “Save as → CSV UTF-8”.
              </p>
            </div>
            {fileError && (
              <p role="alert" className="text-sm text-destructive">
                {fileError}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              Only the title is required. Dates can be written as 2026-12-01 17:00 or 01/12/2026 17:00 (day first).{" "}
              <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={downloadTemplate}>
                Download a blank template
              </button>
            </p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "map" && loaded && (
          <div className="space-y-5">
            <p className="text-sm text-muted-foreground">
              We matched what we could from your headings. Change any that are wrong; columns you leave out are not imported.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {IMPORT_FIELDS.map((field) => {
                const column = mapping[field.key];
                const sample = column === undefined ? "" : (firstRow[column] ?? "").trim();
                return (
                  <div key={field.key}>
                    <Label htmlFor={`map-${field.key}`}>
                      {field.label}
                      {field.required && <span className="text-destructive"> (required)</span>}
                    </Label>
                    <select id={`map-${field.key}`} className="field mt-2" value={column ?? ""} onChange={(e) => setColumn(field.key, e.target.value)}>
                      <option value="">Not imported</option>
                      {header.map((h, i) => (
                        <option key={i} value={i}>
                          {h.trim() || `Column ${i + 1}`}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{column === undefined ? "\u00A0" : sample ? `First row: ${sample}` : "First row is blank"}</p>
                  </div>
                );
              })}
              <div>
                <Label htmlFor="map-default-tz">Time zone for deadlines without one</Label>
                <select id="map-default-tz" className="field mt-2" value={timeZone} onChange={(e) => setTimeZone(e.target.value)}>
                  {zones.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {checked.error && (
              <p role="alert" className="text-sm text-destructive">
                {checked.error}
              </p>
            )}
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setLoaded(null);
                  setStep("upload");
                }}
              >
                Choose another file
              </Button>
              <Button
                type="button"
                disabled={!preview}
                onClick={() => {
                  setFilter(preview && preview.invalid > 0 ? "invalid" : "all");
                  setStep("review");
                }}
              >
                Check rows
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "review" && preview && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Show rows">
              {counts.map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-sm",
                    filter === key ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label} <span className="font-mono">{count}</span>
                </button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {preview.ready} new {preview.ready === 1 ? "tender" : "tenders"} will be added and {preview.updates} existing{" "}
              {preview.updates === 1 ? "tender" : "tenders"} updated.
              {preview.invalid > 0 && ` ${preview.invalid} ${preview.invalid === 1 ? "row needs" : "rows need"} fixing in your file and will not be saved.`}
              {preview.duplicates > 0 && ` ${preview.duplicates} repeated ${preview.duplicates === 1 ? "row is" : "rows are"} skipped.`}
            </p>
            {shown.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">No rows in this group.</p>
            ) : (
              <div className="max-h-[45vh] overflow-auto rounded-xl border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-surface-deep text-xs uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">Row</th>
                      <th scope="col" className="px-3 py-2 font-medium">Result</th>
                      <th scope="col" className="px-3 py-2 font-medium">Tender</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {shown.slice(0, SHOWN_ROWS).map((row) => (
                      <tr key={row.record} className="align-top">
                        <td className="px-3 py-3 font-mono text-muted-foreground">{row.record}</td>
                        <td className="px-3 py-3">
                          <span className={cn("inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium", STATUS_STYLE[row.status])}>
                            {STATUS_LABEL[row.status]}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-medium">{row.values.title?.trim() || <span className="text-muted-foreground">No title</span>}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {[row.values.reference_no, row.values.buyer, row.values.deadline].map((v) => v?.trim()).filter(Boolean).join(" · ")}
                          </p>
                          {row.messages.length > 0 && (
                            <ul className={cn("mt-1 space-y-0.5 text-xs", row.status === "invalid" ? "text-destructive" : "text-muted-foreground")}>
                              {row.messages.map((m, i) => (
                                <li key={i}>{m}</li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {shown.length > SHOWN_ROWS && (
              <p className="text-xs text-muted-foreground">
                Showing the first {SHOWN_ROWS} of {shown.length} rows in this group. The counts above cover the whole file.
              </p>
            )}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={() => setStep("map")}>
                Back to columns
              </Button>
              <Button type="button" disabled={saving || toSave === 0} onClick={save}>
                {saving ? "Saving…" : toSave === 0 ? "Nothing to save" : `Save ${toSave} ${toSave === 1 ? "tender" : "tenders"}`}
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "done" && outcome && (
          <div className="space-y-4">
            <ul className="space-y-1 text-sm" role="status">
              <li>
                <span className="font-mono">{outcome.added}</span> added
              </li>
              <li>
                <span className="font-mono">{outcome.updated}</span> updated
              </li>
              <li>
                <span className="font-mono">{outcome.skipped}</span> skipped
              </li>
              {outcome.failed > 0 && (
                <li className="text-destructive">
                  <span className="font-mono">{outcome.failed}</span> could not be saved
                </li>
              )}
            </ul>
            {outcome.error && (
              <p role="alert" className="text-sm text-destructive">
                {outcome.error}
              </p>
            )}
            <DialogFooter className="gap-2">
              {outcome.failed > 0 && (
                <Button type="button" variant="outline" onClick={() => setStep("review")}>
                  Back to review and retry
                </Button>
              )}
              <Button type="button" onClick={onClose}>
                Done
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
