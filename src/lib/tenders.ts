// Pure tender logic: permissions, time zones, metrics, filtering and CSV.
// No I/O here so every rule can be unit tested.

export type Role = "admin" | "partner" | "staff";
export type Decision = "undecided" | "bid" | "no_bid";

export interface ChecklistItem {
  label: string;
  met: boolean;
}

export interface Tender {
  id: string;
  organization_id: string;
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
  created_at: string;
  updated_at: string;
}

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  partner: "Partner",
  staff: "Staff",
};

export const DECISION_LABEL: Record<Decision, string> = {
  undecided: "Undecided",
  bid: "Bid",
  no_bid: "No-bid",
};

/** Mirrors the database rule: only admins and partners may delete tenders. */
export function canDeleteTender(role: Role): boolean {
  return role === "admin" || role === "partner";
}

/** Mirrors the database rule: only admins manage members, invitations and enquiries. */
export function canManageTeam(role: Role): boolean {
  return role === "admin";
}

export function parseChecklist(value: unknown): ChecklistItem[] {
  if (!Array.isArray(value)) return [];
  const items: ChecklistItem[] = [];
  for (const raw of value) {
    if (raw && typeof raw === "object" && "label" in raw) {
      const label = String((raw as { label: unknown }).label ?? "").trim();
      if (label) items.push({ label, met: (raw as { met?: unknown }).met === true });
    }
  }
  return items;
}

// --- Time zones -------------------------------------------------------------

function wallClockParts(utcMs: number, timeZone: string): Record<string, number> {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const out: Record<string, number> = {};
  for (const p of parts) out[p.type] = Number(p.value);
  return out;
}

function offsetMs(utcMs: number, timeZone: string): number {
  const p = wallClockParts(utcMs, timeZone);
  const asUtc = Date.UTC(
    p["year"] ?? 1970,
    (p["month"] ?? 1) - 1,
    p["day"] ?? 1,
    p["hour"] ?? 0,
    p["minute"] ?? 0,
    p["second"] ?? 0,
  );
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** "2026-12-01T17:00" as seen on a clock in `timeZone` -> UTC ISO string. */
export function wallTimeToUtc(local: string, timeZone: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local);
  if (!m || !isValidTimeZone(timeZone)) return null;
  const guess = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  let utc = guess - offsetMs(guess, timeZone);
  utc = guess - offsetMs(utc, timeZone);
  return new Date(utc).toISOString();
}

/** UTC ISO string -> "YYYY-MM-DDTHH:mm" as seen on a clock in `timeZone`. */
export function utcToWallTime(iso: string, timeZone: string): string {
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const p = wallClockParts(new Date(iso).getTime(), tz);
  const pad = (n: number | undefined, len = 2) => String(n ?? 0).padStart(len, "0");
  return `${pad(p["year"], 4)}-${pad(p["month"])}-${pad(p["day"])}T${pad(p["hour"])}:${pad(p["minute"])}`;
}

export function formatDeadline(iso: string | null, timeZone: string): string {
  if (!iso) return "No deadline set";
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const text = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
  return `${text} (${tz})`;
}

export function formatValue(value: number | null, currency: string | null): string {
  if (value === null) return "Not stated";
  const amount = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 }).format(value);
  return currency ? `${currency} ${amount}` : amount;
}

// --- Metrics ----------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;

export interface TenderMetrics {
  total: number;
  open: number;
  dueWithin7Days: number;
  overdueUndecided: number;
  bid: number;
  noBid: number;
  undecided: number;
  /** Share of decided tenders marked Bid, 0-100, or null when nothing is decided. */
  bidRate: number | null;
  eligibilityComplete: number;
  /** Sum of estimated value of tenders marked Bid, grouped by currency. */
  bidValueByCurrency: Record<string, number>;
}

export function computeMetrics(tenders: Tender[], now: Date): TenderMetrics {
  const t = now.getTime();
  const m: TenderMetrics = {
    total: tenders.length,
    open: 0,
    dueWithin7Days: 0,
    overdueUndecided: 0,
    bid: 0,
    noBid: 0,
    undecided: 0,
    bidRate: null,
    eligibilityComplete: 0,
    bidValueByCurrency: {},
  };
  for (const tender of tenders) {
    const deadline = tender.deadline_at ? new Date(tender.deadline_at).getTime() : null;
    if (deadline === null || deadline >= t) m.open += 1;
    if (deadline !== null && deadline >= t && deadline - t <= 7 * DAY_MS) m.dueWithin7Days += 1;
    if (deadline !== null && deadline < t && tender.decision === "undecided") m.overdueUndecided += 1;
    if (tender.decision === "bid") m.bid += 1;
    else if (tender.decision === "no_bid") m.noBid += 1;
    else m.undecided += 1;
    if (tender.eligibility.length > 0 && tender.eligibility.every((i) => i.met)) {
      m.eligibilityComplete += 1;
    }
    if (tender.decision === "bid" && tender.estimated_value !== null && tender.currency) {
      m.bidValueByCurrency[tender.currency] =
        (m.bidValueByCurrency[tender.currency] ?? 0) + tender.estimated_value;
    }
  }
  const decided = m.bid + m.noBid;
  m.bidRate = decided === 0 ? null : Math.round((m.bid / decided) * 100);
  return m;
}

// --- Filters ----------------------------------------------------------------

export type DeadlineFilter = "all" | "upcoming" | "next7" | "past" | "none";

export interface TenderFilters {
  search: string;
  country: string;
  decision: Decision | "all";
  ownerId: string; // "all", "unassigned" or a user id
  deadline: DeadlineFilter;
}

export const EMPTY_FILTERS: TenderFilters = {
  search: "",
  country: "all",
  decision: "all",
  ownerId: "all",
  deadline: "all",
};

export function filterTenders(tenders: Tender[], f: TenderFilters, now: Date): Tender[] {
  const q = f.search.trim().toLowerCase();
  const t = now.getTime();
  return tenders.filter((tender) => {
    if (q) {
      const haystack = [tender.title, tender.buyer, tender.reference_no, tender.country, tender.notes]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    if (f.country !== "all" && (tender.country ?? "") !== f.country) return false;
    if (f.decision !== "all" && tender.decision !== f.decision) return false;
    if (f.ownerId === "unassigned" && tender.owner_id !== null) return false;
    if (f.ownerId !== "all" && f.ownerId !== "unassigned" && tender.owner_id !== f.ownerId) return false;
    const deadline = tender.deadline_at ? new Date(tender.deadline_at).getTime() : null;
    if (f.deadline === "none" && deadline !== null) return false;
    if (f.deadline === "upcoming" && (deadline === null || deadline < t)) return false;
    if (f.deadline === "past" && (deadline === null || deadline >= t)) return false;
    if (f.deadline === "next7" && (deadline === null || deadline < t || deadline - t > 7 * DAY_MS)) {
      return false;
    }
    return true;
  });
}

// --- CSV --------------------------------------------------------------------

export function csvCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  // Stop spreadsheet apps from running a cell as a formula.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const CSV_HEADERS = [
  "Title",
  "Reference",
  "Buyer",
  "Country",
  "Currency",
  "Estimated value",
  "Deadline (local)",
  "Deadline timezone",
  "Deadline (UTC)",
  "Decision",
  "Owner",
  "Eligibility met",
  "Eligibility total",
  "Eligibility items",
  "Source URL",
  "Notes",
  "Created (UTC)",
  "Updated (UTC)",
];

export function tendersToCsv(tenders: Tender[], ownerName: (id: string | null) => string): string {
  const rows = tenders.map((t) =>
    [
      t.title,
      t.reference_no,
      t.buyer,
      t.country,
      t.currency,
      t.estimated_value,
      t.deadline_at ? utcToWallTime(t.deadline_at, t.deadline_timezone).replace("T", " ") : "",
      t.deadline_at ? t.deadline_timezone : "",
      t.deadline_at ?? "",
      DECISION_LABEL[t.decision],
      ownerName(t.owner_id),
      t.eligibility.filter((i) => i.met).length,
      t.eligibility.length,
      t.eligibility.map((i) => `[${i.met ? "x" : " "}] ${i.label}`).join("; "),
      t.source_url,
      t.notes,
      t.created_at,
      t.updated_at,
    ]
      .map(csvCell)
      .join(","),
  );
  return [CSV_HEADERS.map(csvCell).join(","), ...rows].join("\r\n");
}

// --- Database rows ----------------------------------------------------------

export interface TenderRow {
  id: string;
  organization_id: string;
  title: string;
  reference_no: string | null;
  source_url: string | null;
  country: string | null;
  buyer: string | null;
  currency: string | null;
  estimated_value: number | string | null;
  deadline_at: string | null;
  deadline_timezone: string;
  eligibility: unknown;
  decision: Decision;
  owner_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export const TENDER_COLUMNS =
  "id,organization_id,title,reference_no,source_url,country,buyer,currency,estimated_value,deadline_at,deadline_timezone,eligibility,decision,owner_id,notes,created_at,updated_at";

export function tenderFromRow(row: TenderRow): Tender {
  return {
    ...row,
    estimated_value: row.estimated_value === null ? null : Number(row.estimated_value),
    eligibility: parseChecklist(row.eligibility),
  };
}
