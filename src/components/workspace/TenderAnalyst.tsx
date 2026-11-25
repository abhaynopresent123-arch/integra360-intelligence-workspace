import { FileSearch, Download } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/workspace/parts";
import { buildReviewReport, MAX_DOCUMENT_BYTES, MAX_DOCUMENT_CHARS, REVIEW_STATUS_LABELS, screenDocument, type CategoryId, type DocumentScreen, type ReviewEntries, type ReviewStatus } from "@/lib/tender-analyst";

export function TenderAnalyst() {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [screen, setScreen] = useState<DocumentScreen | null>(null);
  const [entries, setEntries] = useState<ReviewEntries>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");

  function changeText(value: string) {
    setText(value);
    setScreen(null);
    setEntries({});
    setError("");
  }

  async function loadFile(file: File) {
    setBusy(true);
    setError("");
    try {
      if (!/\.txt$/i.test(file.name)) throw new Error("Choose a UTF-8 plain text (.txt) file. Copy text from PDFs or Word documents first.");
      if (file.size > MAX_DOCUMENT_BYTES) throw new Error("The file must be no larger than 1 MB.");
      const value = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      if (value.length > MAX_DOCUMENT_CHARS) throw new Error("Split the document into sections of up to 150,000 characters.");
      changeText(value);
      setFileName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to read the file.");
    } finally {
      setBusy(false);
    }
  }

  function analyze() {
    setError("");
    try {
      setScreen(screenDocument(text));
      setEntries({});
    } catch (err) {
      setScreen(null);
      setError(err instanceof Error ? err.message : "Cannot screen this text.");
    }
  }

  function changeEntry(id: CategoryId, patch: Partial<{ status: ReviewStatus; notes: string }>) {
    setEntries((prev) => ({ ...prev, [id]: { status: "unreviewed", notes: "", ...prev[id], ...patch } }));
  }

  function download() {
    if (!screen) return;
    const url = URL.createObjectURL(new Blob([buildReviewReport(title, screen, entries)], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "integra360-tender-review-draft.txt";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function clear() {
    changeText("");
    setTitle("");
    setFileName("");
  }

  const reviewed = screen?.findings.filter((f) => entries[f.id]?.status !== undefined && entries[f.id]?.status !== "unreviewed" && !!entries[f.id]?.notes.trim()).length ?? 0;

  return (
    <details className="mb-6 rounded-xl border border-border bg-card">
      <summary className="flex cursor-pointer items-center gap-3 p-4 font-medium">
        <FileSearch className="size-5 text-primary" aria-hidden="true" />
        Tender Document Analyst — local review
      </summary>
      <div className="space-y-4 border-t border-border p-4 sm:p-6">
        <p className="text-sm text-muted-foreground">
          Local keyword screening, not generative AI or a legal opinion. The text and review notes stay in this
          page's memory; this tool does not upload them or save them to your workspace database.
          Reloading or leaving this page discards the review. Download a draft report if you want to retain it securely.
        </p>
        <label className="block text-sm">Document title / tender reference
          <input className="field mt-1" maxLength={300} value={title} disabled={busy} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="block text-sm">Load UTF-8 text file (optional)
          <input type="file" accept=".txt,text/plain" className="field mt-1" disabled={busy} onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void loadFile(file);
          }} />
        </label>
        {fileName && <p className="break-all text-xs text-muted-foreground">{fileName}</p>}
        <label className="block text-sm">Tender text
          <textarea rows={8} className="field mt-1 h-auto resize-y py-2" value={text} maxLength={MAX_DOCUMENT_CHARS}
            disabled={busy} onChange={(e) => { setFileName(""); changeText(e.target.value); }}
            placeholder="Paste text copied from the official notice, bid conditions or contract clauses…" />
        </label>
        <p className="text-xs text-muted-foreground">{text.length.toLocaleString()} / {MAX_DOCUMENT_CHARS.toLocaleString()} characters. No direct PDF, image, OCR or Word-file processing. Long documents should be reviewed in sections.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={analyze} disabled={busy || !text.trim()}>Screen text</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={clear}>Clear document and review</Button>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {screen && (
          <>
            <p role="status" className="text-sm">{reviewed} of {screen.findings.length} review categories have a status and supporting notes. {screen.lineCount.toLocaleString()} text lines screened.</p>
            <p className="text-xs text-muted-foreground">Candidate excerpts are not verified requirements. No match does not mean no obligation. The line numbers refer only to the supplied text; verify the original clauses, pages and amendments.</p>
            {screen.findings.map((finding) => {
              const entry = entries[finding.id];
              const missingNotes = entry && entry.status !== "unreviewed" && !entry.notes.trim();
              return (
                <Panel key={finding.id} className="space-y-3 p-4">
                  <h3 className="font-semibold">{finding.label}</h3>
                  <p className="text-xs text-muted-foreground">{finding.totalMatches} matching lines; showing {finding.matches.length}.</p>
                  {finding.matches.length ? (
                    <details>
                      <summary className="cursor-pointer text-sm text-primary">Inspect candidate excerpts</summary>
                      <ul className="mt-2 space-y-2">
                        {finding.matches.map((match) => (
                          <li key={match.line} className="rounded-md border border-border p-2">
                            <p className="text-xs text-muted-foreground">Text line {match.line}{match.truncated ? " (excerpt shortened)" : ""}</p>
                            <p className="whitespace-pre-wrap break-words text-sm">{match.excerpt}</p>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : <p className="text-sm text-muted-foreground">No keyword match; review the original document manually.</p>}
                  {finding.totalMatches > finding.matches.length && <p className="text-xs text-muted-foreground">More matching lines exist; consult the full supplied text.</p>}
                  <label className="block text-sm">Reviewer status
                    <select className="field mt-1" value={entry?.status ?? "unreviewed"} onChange={(e) => {
                      const status = e.target.value;
                      if (Object.prototype.hasOwnProperty.call(REVIEW_STATUS_LABELS, status)) changeEntry(finding.id, { status: status as ReviewStatus });
                    }}>
                      {Object.entries(REVIEW_STATUS_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm">Evidence / clause or page reference / clarification
                    <textarea rows={3} className="field mt-1 h-auto py-2" maxLength={4000} value={entry?.notes ?? ""} onChange={(e) => changeEntry(finding.id, { notes: e.target.value })} />
                  </label>
                  {missingNotes && <p className="text-xs text-muted-foreground">Add notes to record this status; until then the report marks it not reviewed.</p>}
                </Panel>
              );
            })}
            <Button type="button" variant="outline" onClick={download}><Download /> Download draft review report (.txt)</Button>
            <p className="text-xs text-muted-foreground">This report may contain confidential clauses. Store it securely. Final qualification, legal interpretation and bid/no-bid approval require a responsible human reviewer.</p>
          </>
        )}
      </div>
    </details>
  );
}
