// Pure CSV import logic for tenders: parsing, column mapping, row validation
// and duplicate detection. No I/O here so every rule can be unit tested.
import Papa from "papaparse";

import { isValidTimeZone, wallTimeToUtc, type ChecklistItem, type Decision } from "./tenders";

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 2000;

export function parseCsv(text: string): string[][] {
  const result = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), { dynamicTyping: false });
  // Papa falls back to comma when it cannot infer a delimiter (e.g. one-column files).
  const error = result.errors.find((issue) => issue.code !== "UndetectableDelimiter");
  if (error) throw new Error(error.message);
  return result.data;
}

export const IMPORT_FIELDS = [
  { key: "title", label: "Title", required: true, aliases: ["title", "tender title", "tender name", "tender", "name of work", "name", "description"] },
  { key: "reference_no", label: "Reference number", required: false, aliases: ["reference", "reference number", "reference no", "ref", "ref no", "tender number", "tender no", "tender id", "nit no"] },
  { key: "buyer", label: "Buyer", required: false, aliases: ["buyer", "authority", "procuring entity", "client", "department", "organisation", "organization"] },
  { key: "country", label: "Country", required: false, aliases: ["country"] },
  { key: "currency", label: "Currency", required: false, aliases: ["currency", "currency code"] },
  { key: "estimated_value", label: "Estimated value", required: false, aliases: ["estimated value", "value", "tender value", "estimated cost", "amount"] },
  { key: "deadline", label: "Submission deadline", required: false, aliases: ["deadline local", "deadline", "submission deadline", "closing date", "due date", "bid due date", "last date"] },
  { key: "timezone", label: "Deadline time zone", required: false, aliases: ["deadline timezone", "deadline time zone", "timezone", "time zone", "tz"] },
  { key: "decision", label: "Bid decision", required: false, aliases: ["decision", "bid decision"] },
  { key: "owner", label: "Owner", required: false, aliases: ["owner", "assigned to", "responsible"] },
  { key: "eligibility", label: "Eligibility checklist", required: false, aliases: ["eligibility items", "eligibility checklist", "eligibility"] },
  { key: "source_url", label: "Source link", required: false, aliases: ["source url", "source link", "url", "link", "source"] },
  { key: "notes", label: "Notes", required: false, aliases: ["notes", "remarks", "comments"] },
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number]["key"];
/** Field -> column index. By index so two columns with the same heading stay distinct. */
export type ColumnMapping = Partial<Record<ImportField, number>>;

const normaliseHeading = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Suggests a column for each field from the file's headings. Each column is used at most once. */
export function guessMapping(header: string[]): ColumnMapping {
  const headings = header.map(normaliseHeading);
  const used = new Set<number>();
  const mapping: ColumnMapping = {};
  for (const field of IMPORT_FIELDS) {
    for (const alias of field.aliases) {
      const index = headings.findIndex((h, i) => h === alias && !used.has(i));
      if (index >= 0) {
        mapping[field.key] = index;
        used.add(index);
        break;
      }
    }
  }
  return mapping;
}

export interface ImportedTender {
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
  /** Row number in the uploaded file; with the file's id it stops a retry saving a row twice. */
  import_row: number;
}

export interface ImportContext {
  /** Used for rows that have a deadline but no time zone of their own. */
  defaultTimeZone: string;
  members: { userId: string; name: string; email: string }[];
  existing: { id: string; title: string; reference_no: string | null; deadline_at: string | null }[];
}

/** ready = new tender, update = overwrites a matching existing tender, duplicate = repeats an earlier row. */
export type RowStatus = "ready" | "update" | "duplicate" | "invalid";

/** Columns of an existing tender that an uploaded row overwrites. */
export type TenderPatch = Partial<Omit<ImportedTender, "import_row">>;

export interface PreviewRow {
  /** Row number as shown in a spreadsheet (headings are row 1). */
  record: number;
  cells: string[];
  values: Partial<Record<ImportField, string>>;
  status: RowStatus;
  /** Problems for invalid rows, or the reason a duplicate is skipped. */
  messages: string[];
  /** Set for ready rows: the tender to add. */
  tender: ImportedTender | null;
  /** Set for update rows: the existing tender and the details to overwrite. */
  existingId: string | null;
  patch: TenderPatch | null;
}

export interface ImportPreview {
  rows: PreviewRow[];
  total: number;
  ready: number;
  updates: number;
  duplicates: number;
  invalid: number;
}

const isBlank = (cell: string | undefined) => cell === undefined || cell.trim() === "";
// Our own export prefixes ' to cells that look like formulas; undo that on the way back in.
const clean = (cell: string | undefined) => (cell ?? "").trim().replace(/^'(?=[=+\-@])/, "");

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Accepts 2026-12-01, 2026-12-01 17:00, 01/12/2026 17:00 (day first) and full
 * ISO times with Z or an offset. A date without a time means 23:59 that day.
 */
export function parseDeadline(text: string, timeZone: string): string | null {
  const value = text.trim();
  let y: number, mo: number, d: number, h: number | undefined, mi: number | undefined;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ]+(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i.exec(value);
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ ,T]+(\d{1,2}):(\d{2})(?::\d{2})?)?$/.exec(value);
  let offset: string | undefined;
  if (iso) {
    [y, mo, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
    if (iso[4] !== undefined) [h, mi] = [Number(iso[4]), Number(iso[5])];
    offset = iso[6];
  } else if (dmy) {
    [d, mo, y] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
    if (dmy[4] !== undefined) [h, mi] = [Number(dmy[4]), Number(dmy[5])];
  } else {
    return null;
  }
  if (offset && h === undefined) return null;
  const hour = h ?? 23;
  const minute = mi ?? 59;
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  if (hour > 23 || minute > 59) return null;
  const local = `${String(y).padStart(4, "0")}-${pad(mo)}-${pad(d)}T${pad(hour)}:${pad(minute)}`;
  if (offset) {
    const fixed = offset.toUpperCase() === "Z" ? "Z" : offset.replace(/^([+-]\d{2}):?(\d{2})$/, "$1:$2");
    const ms = Date.parse(`${local}:00${fixed}`);
    return Number.isNaN(ms) ? null : new Date(ms).toISOString();
  }
  return wallTimeToUtc(local, timeZone);
}

/** Accepts plain numbers with optional thousands separators: 5000000, 5,000,000 or 50,00,000. */
export function parseAmount(text: string): number | null {
  const compact = text.replace(/[\s,]/g, "");
  if (!/^\d+(\.\d+)?$/.test(compact)) return null;
  const n = Number(compact);
  return Number.isFinite(n) ? n : null;
}

const DECISIONS: Record<string, Decision> = {
  "": "undecided",
  undecided: "undecided",
  pending: "undecided",
  bid: "bid",
  "no bid": "no_bid",
  nobid: "no_bid",
};

/** Reads "[x] Licence; [ ] Turnover" (the export format) or a plain ; separated list. */
export function parseEligibility(text: string): ChecklistItem[] {
  return text
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = /^\[\s*(x|✓)?\s*\]\s*(.*)$/i.exec(part);
      return m ? { label: (m[2] ?? "").trim(), met: m[1] !== undefined } : { label: part, met: false };
    })
    .filter((item) => item.label !== "");
}

export function duplicateKey(t: { title: string; reference_no: string | null; deadline_at: string | null }): string {
  const ref = t.reference_no?.trim().toLowerCase();
  if (ref) return `ref:${ref}`;
  const deadline = t.deadline_at ? new Date(t.deadline_at).toISOString() : "";
  return `title:${t.title.trim().toLowerCase()}|${deadline}`;
}

function readRow(v: Partial<Record<ImportField, string>>, ctx: ImportContext, record: number) {
  const errors: string[] = [];
  const tooLong = (label: string, text: string, max: number) => {
    if (text.length > max) errors.push(`${label} is longer than ${max} characters.`);
  };

  const title = clean(v.title);
  if (!title) errors.push("Title is missing.");
  tooLong("Title", title, 300);

  const reference = clean(v.reference_no);
  tooLong("Reference number", reference, 120);
  const buyer = clean(v.buyer);
  tooLong("Buyer", buyer, 300);
  const country = clean(v.country);
  tooLong("Country", country, 120);
  const notes = clean(v.notes);
  tooLong("Notes", notes, 10000);

  const url = clean(v.source_url);
  if (url && !/^https?:\/\/\S+$/i.test(url)) errors.push("Source link must start with http:// or https://");
  tooLong("Source link", url, 2000);

  const currency = clean(v.currency).toUpperCase();
  if (currency && !/^[A-Z]{3}$/.test(currency)) errors.push(`Currency “${currency}” must be a three-letter code such as INR or USD.`);

  const valueText = clean(v.estimated_value);
  const amount = valueText ? parseAmount(valueText) : null;
  if (valueText && amount === null) errors.push(`Estimated value “${valueText}” is not a positive number.`);

  const zoneText = clean(v.timezone);
  const timeZone = zoneText || ctx.defaultTimeZone;
  const zoneOk = isValidTimeZone(timeZone) && timeZone.length <= 64;
  if (!zoneOk) errors.push(`Time zone “${timeZone}” is not recognised. Use a name such as Asia/Kolkata.`);

  const deadlineText = clean(v.deadline);
  let deadlineAt: string | null = null;
  if (deadlineText && zoneOk) {
    deadlineAt = parseDeadline(deadlineText, timeZone);
    if (!deadlineAt) errors.push(`Deadline “${deadlineText}” is not a date we can read. Use 2026-12-01 17:00 or 01/12/2026 17:00.`);
  }

  const decisionText = clean(v.decision);
  const decision = DECISIONS[decisionText.toLowerCase().replace(/[^a-z]+/g, " ").trim()];
  if (!decision) errors.push(`Bid decision “${decisionText}” must be Bid, No-bid or Undecided.`);

  const ownerText = clean(v.owner);
  let ownerId: string | null = null;
  if (ownerText) {
    const wanted = ownerText.toLowerCase();
    const member = ctx.members.find((m) => m.email.toLowerCase() === wanted || m.name.toLowerCase() === wanted);
    if (member) ownerId = member.userId;
    else errors.push(`Owner “${ownerText}” is not a member of this workspace.`);
  }

  const eligibility = parseEligibility(clean(v.eligibility));
  if (eligibility.some((i) => i.label.length > 300)) errors.push("An eligibility point is longer than 300 characters.");

  if (errors.length > 0 || !decision) return { errors, tender: null };
  const tender: ImportedTender = {
    title,
    reference_no: reference || null,
    source_url: url || null,
    country: country || null,
    buyer: buyer || null,
    currency: currency || null,
    estimated_value: amount,
    deadline_at: deadlineAt,
    deadline_timezone: timeZone,
    eligibility,
    decision,
    owner_id: ownerId,
    notes: notes || null,
    import_row: record,
  };
  return { errors, tender };
}

/**
 * What an uploaded row changes on an existing tender: only columns that are
 * mapped and filled in. Blank cells never wipe saved details.
 */
export function buildPatch(tender: ImportedTender, values: Partial<Record<ImportField, string>>): TenderPatch {
  const has = (field: ImportField) => !isBlank(values[field]);
  const patch: TenderPatch = {};
  if (has("title")) patch.title = tender.title;
  if (has("reference_no")) patch.reference_no = tender.reference_no;
  if (has("buyer")) patch.buyer = tender.buyer;
  if (has("country")) patch.country = tender.country;
  if (has("currency")) patch.currency = tender.currency;
  if (has("estimated_value")) patch.estimated_value = tender.estimated_value;
  if (has("deadline")) {
    patch.deadline_at = tender.deadline_at;
    patch.deadline_timezone = tender.deadline_timezone;
  }
  if (has("decision")) patch.decision = tender.decision;
  if (has("owner")) patch.owner_id = tender.owner_id;
  if (has("eligibility")) patch.eligibility = tender.eligibility;
  if (has("source_url")) patch.source_url = tender.source_url;
  if (has("notes")) patch.notes = tender.notes;
  return patch;
}

/**
 * Checks every data row of `grid` (first row = headings) against the mapping.
 * A row matching an existing tender (same reference number, or same title and
 * deadline when there is no reference) updates that tender. A row repeating an
 * earlier row of the same file is marked duplicate and is not imported.
 */
export function buildImportPreview(grid: string[][], mapping: ColumnMapping, ctx: ImportContext): ImportPreview {
  const [header, ...rows] = grid;
  if (!header || header.every(isBlank)) throw new Error("The first row of the file must contain column headings.");
  const entries = (Object.entries(mapping) as [ImportField, number | undefined][]).filter(
    (e): e is [ImportField, number] => e[1] !== undefined,
  );
  if (mapping.title === undefined) throw new Error("Choose which column holds the tender title.");
  for (const [field, index] of entries) {
    if (!Number.isInteger(index) || index < 0 || index >= header.length) throw new Error(`Choose a column for ${field}.`);
  }

  const existing = new Map<string, string>();
  for (const t of ctx.existing) {
    const key = duplicateKey(t);
    if (!existing.has(key)) existing.set(key, t.id);
  }
  const inFile = new Map<string, number>();
  const preview: ImportPreview = { rows: [], total: 0, ready: 0, updates: 0, duplicates: 0, invalid: 0 };

  rows.forEach((cells, index) => {
    if (cells.every(isBlank)) return;
    const record = index + 2;
    const values: Partial<Record<ImportField, string>> = {};
    for (const [field, column] of entries) values[field] = cells[column] ?? "";

    let status: RowStatus = "ready";
    let messages: string[] = [];
    let tender: ImportedTender | null = null;
    let existingId: string | null = null;
    let patch: TenderPatch | null = null;
    if (cells.length !== header.length) {
      messages = [`Expected ${header.length} columns, found ${cells.length}.`];
    } else {
      const result = readRow(values, ctx, record);
      messages = result.errors;
      tender = result.tender;
    }
    if (!tender) {
      status = "invalid";
    } else {
      const key = duplicateKey(tender);
      const earlier = inFile.get(key);
      if (earlier !== undefined) {
        status = "duplicate";
        messages = [`Repeats row ${earlier} of this file.`];
      } else {
        inFile.set(key, record);
        existingId = existing.get(key) ?? null;
        if (existingId) {
          status = "update";
          patch = buildPatch(tender, values);
          messages = ["Matches a tender you already have. Its details will be updated."];
        }
      }
    }
    preview.rows.push({ record, cells, values, status, messages, tender: status === "ready" ? tender : null, existingId, patch });
    preview.total += 1;
    if (status === "ready") preview.ready += 1;
    else if (status === "update") preview.updates += 1;
    else if (status === "duplicate") preview.duplicates += 1;
    else preview.invalid += 1;
  });
  return preview;
}
