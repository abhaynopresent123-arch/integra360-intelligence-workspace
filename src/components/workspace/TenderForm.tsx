import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  DECISION_LABEL,
  utcToWallTime,
  wallTimeToUtc,
  type ChecklistItem,
  type Decision,
  type Tender,
} from "@/lib/tenders";
import type { Member } from "@/lib/workspace";
import type { RadarNotice } from "@/lib/tender-radar";

export interface TenderPayload {
  title: string;
  reference_no: string | null;
  source_url: string | null;
  country: string | null;
  buyer: string | null;
  currency: string | null;
  estimated_value: number | null;
  deadline_at: string | null;
  deadline_timezone: string;
  eligibility: ChecklistItem[];
  decision: Decision;
  owner_id: string | null;
  notes: string | null;
}

const COMMON_CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SAR", "KES", "ZAR", "SGD", "AUD"];
const STANDARD_CHECKLIST = [
  "Registration / licence requirements met",
  "Financial turnover requirement met",
  "Similar work experience requirement met",
  "Bid security / earnest money arranged",
  "Key personnel and equipment available",
  "Working capital and project cash flow reviewed",
  "Geographic and local registration restrictions reviewed",
  "Joint venture or subcontracting conditions reviewed",
  "Latest amendments and submission deadline verified",
  "Technical and commercial conditions reviewed by responsible person",
];

// Shown first; browsers list some zones under older names (e.g. Asia/Calcutta).
const COMMON_ZONES = ["UTC", "Asia/Kolkata", "Asia/Dubai", "Asia/Riyadh", "Asia/Singapore", "Africa/Nairobi", "Africa/Johannesburg", "Europe/London", "America/New_York"];

function timeZones(current: string): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
  const list = intl.supportedValuesOf?.("timeZone") ?? [];
  return Array.from(new Set([current, ...COMMON_ZONES, ...list]));
}

function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

const emptyToNull = (v: string) => (v.trim() === "" ? null : v.trim());

export function TenderForm({
  tender,
  seed,
  members,
  saving,
  onClose,
  onSave,
}: {
  tender: Tender | null;
  seed?: RadarNotice | null;
  members: Member[];
  saving: boolean;
  onClose: () => void;
  onSave: (payload: TenderPayload) => void;
}) {
  const initialTz = tender?.deadline_timezone ?? browserTimeZone();
  const [title, setTitle] = useState(tender?.title ?? seed?.title ?? "");
  const [reference, setReference] = useState(tender?.reference_no ?? seed?.reference ?? "");
  const [buyer, setBuyer] = useState(tender?.buyer ?? seed?.buyer ?? "");
  const [country, setCountry] = useState(tender?.country ?? "");
  const [sourceUrl, setSourceUrl] = useState(tender?.source_url ?? seed?.url ?? "");
  const [currency, setCurrency] = useState(tender?.currency ?? "");
  const [value, setValue] = useState(tender?.estimated_value === null || tender === null ? "" : String(tender.estimated_value));
  const [timeZone, setTimeZone] = useState(initialTz);
  const [deadline, setDeadline] = useState(tender?.deadline_at ? utcToWallTime(tender.deadline_at, initialTz) : "");
  const [decision, setDecision] = useState<Decision>(tender?.decision ?? "undecided");
  const [ownerId, setOwnerId] = useState(tender?.owner_id ?? "");
  const [items, setItems] = useState<ChecklistItem[]>(tender?.eligibility ?? []);
  const [notes, setNotes] = useState(tender?.notes ?? (seed ? ["Discovered via EU TED. Verify the official notice and amendments.", "Buyer country codes (not project location): " + (seed.buyerCountries.join(", ") || "Not stated"), "Reported lot deadline dates: " + (seed.deadlineDates.join(", ") || "Not stated"), "Confirm applicable lot, exact deadline/time zone and qualifications before bidding."].join("\n") : ""));
  const [error, setError] = useState<string | null>(null);
  const zones = useMemo(() => timeZones(initialTz), [initialTz]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const cur = currency.trim().toUpperCase();
    const amount = value.trim() === "" ? null : Number(value);
    const url = sourceUrl.trim();
    if (!title.trim()) return setError("Enter a title for the tender.");
    if (url && !/^https?:\/\/\S+$/i.test(url)) return setError("The source link must start with http:// or https://");
    if (cur && !/^[A-Z]{3}$/.test(cur)) return setError("Currency must be a three-letter code such as INR or USD.");
    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) return setError("Value must be a positive number.");
    const deadlineUtc = deadline ? wallTimeToUtc(deadline, timeZone) : null;
    if (deadline && !deadlineUtc) return setError("The deadline or its time zone is not valid.");
    setError(null);
    onSave({
      title: title.trim(),
      reference_no: emptyToNull(reference),
      source_url: url || null,
      country: emptyToNull(country),
      buyer: emptyToNull(buyer),
      currency: cur || null,
      estimated_value: amount,
      deadline_at: deadlineUtc,
      deadline_timezone: timeZone,
      eligibility: items.map((i) => ({ label: i.label.trim(), met: i.met })).filter((i) => i.label),
      decision,
      owner_id: ownerId || null,
      notes: emptyToNull(notes),
    });
  }

  const setItem = (index: number, patch: Partial<ChecklistItem>) =>
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-normal">{tender ? "Edit tender" : "Add tender"}</DialogTitle>
          <DialogDescription>Enter details from the official tender notice. Only your organisation can see this.</DialogDescription>
          {seed && <p className="text-sm text-muted-foreground">TED metadata is prefilled for review. Project country, value, exact deadline and eligibility are deliberately left blank. Check the official notice before saving.</p>}
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5" noValidate>
          <div>
            <Label htmlFor="t-title">Title</Label>
            <input id="t-title" className="field mt-2" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} required />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="t-buyer">Buyer</Label>
              <input id="t-buyer" className="field mt-2" value={buyer} onChange={(e) => setBuyer(e.target.value)} maxLength={300} />
            </div>
            <div>
              <Label htmlFor="t-ref">Reference number</Label>
              <input id="t-ref" className="field mt-2" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} />
            </div>
            <div>
              <Label htmlFor="t-country">Country</Label>
              <input id="t-country" className="field mt-2" value={country} onChange={(e) => setCountry(e.target.value)} maxLength={120} autoComplete="country-name" />
            </div>
            <div>
              <Label htmlFor="t-url">Source link</Label>
              <input id="t-url" type="url" inputMode="url" placeholder="https://" className="field mt-2" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} maxLength={2000} />
            </div>
            <div>
              <Label htmlFor="t-currency">Currency</Label>
              <input id="t-currency" list="t-currencies" placeholder="e.g. INR" className="field mt-2 uppercase" value={currency} onChange={(e) => setCurrency(e.target.value)} maxLength={3} />
              <datalist id="t-currencies">
                {COMMON_CURRENCIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <Label htmlFor="t-value">Estimated value</Label>
              <input id="t-value" type="number" inputMode="decimal" min="0" step="0.01" className="field mt-2" value={value} onChange={(e) => setValue(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="t-deadline">Submission deadline</Label>
              <input id="t-deadline" type="datetime-local" className="field mt-2" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="t-tz">Deadline time zone</Label>
              <select id="t-tz" className="field mt-2" value={timeZone} onChange={(e) => setTimeZone(e.target.value)}>
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="t-decision">Bid decision</Label>
              <select id="t-decision" className="field mt-2" value={decision} onChange={(e) => setDecision(e.target.value as Decision)}>
                {(Object.keys(DECISION_LABEL) as Decision[]).map((d) => (
                  <option key={d} value={d}>
                    {DECISION_LABEL[d]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="t-owner">Owner</Label>
              <select id="t-owner" className="field mt-2" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <fieldset className="rounded-lg border border-border p-4">
            <legend className="px-1 text-sm font-medium">Eligibility checklist</legend>
            <p className="mb-3 text-xs text-muted-foreground">Tick only requirements confirmed against the latest notice and supporting evidence. Unticked means not confirmed, not necessarily ineligible. Tailor the list to the notice and record evidence references or reasons for non-applicability in Notes. This is a manual review, not an eligibility guarantee.</p>
            {items.length === 0 && <p className="text-sm text-muted-foreground">No eligibility points yet.</p>}
            <ul className="space-y-2">
              {items.map((item, i) => (
                <li key={i} className="flex items-center gap-3">
                  <Checkbox
                    checked={item.met}
                    onCheckedChange={(v) => setItem(i, { met: v === true })}
                    aria-label={`Met: ${item.label || `point ${i + 1}`}`}
                  />
                  <input
                    className="field"
                    value={item.label}
                    onChange={(e) => setItem(i, { label: e.target.value })}
                    placeholder="Requirement"
                    aria-label={`Eligibility point ${i + 1}`}
                    maxLength={300}
                  />
                  <Button type="button" variant="ghost" size="icon" aria-label={`Remove point ${i + 1}`} onClick={() => setItems((prev) => prev.filter((_, j) => j !== i))}>
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setItems((prev) => [...prev, { label: "", met: false }])}>
                <Plus /> Add point
              </Button>
              {items.length === 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setItems(STANDARD_CHECKLIST.map((label) => ({ label, met: false })))}>
                  Start from a standard list
                </Button>
              )}
            </div>
          </fieldset>

          <div>
            <Label htmlFor="t-notes">Notes</Label>
            <textarea id="t-notes" rows={4} className="field mt-2 h-auto py-2.5" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={10000} />
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : tender ? "Save changes" : "Add tender"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
