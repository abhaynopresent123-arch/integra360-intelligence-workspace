// Local draft registers. No database or external service calls.
export type Field = { key: string; label: string; kind: "text" | "date" | "number" | "select" | "notes"; required?: boolean; options?: readonly string[]; max?: number };
export type Register = { id: string; phase: number; title: string; description: string; fields: readonly Field[] };
export type DraftRow = Record<string, string>;
const t = (key: string, label: string, required = false): Field => ({ key, label, kind: "text", required });
const d = (key: string, label: string, required = false): Field => ({ key, label, kind: "date", required });
const n = (key: string, label: string, required = false, max = 1e9): Field => ({ key, label, kind: "number", required, max });
const s = (key: string, label: string, options: readonly string[]): Field => ({ key, label, kind: "select", options, required: true });
const note = (key: string, label: string): Field => ({ key, label, kind: "notes" });

export const REGISTERS = [
  { id: "schedule", phase: 4, title: "Project programme", description: "Plan work packages, RD intervals and responsible teams; compare planned and actual quantities by unit. Dates are manually entered, not calculated by a critical-path engine.", fields: [
    t("project", "Project / package", true), t("activity", "Activity", true), t("rdFrom", "RD / chainage from"), t("rdTo", "RD / chainage to"), d("start", "Planned start", true), d("end", "Planned finish", true), d("actualEnd", "Actual finish"), t("unit", "Unit", true), n("planned", "Planned quantity", true), n("actual", "Actual quantity", true), t("owner", "Responsible team"), note("remarks", "Dependencies / constraints / remarks")
  ] },
  { id: "daily", phase: 4, title: "Daily site progress", description: "Record shift-wise work, resource deployment and stoppages. Enter actual quantities; do not count ancillary work as lining production.", fields: [
    t("project", "Project / package", true), d("date", "Work date", true), s("shift", "Shift", ["Day", "Night", "Full day"]), t("activity", "Activity / gantry", true), t("rdFrom", "RD from"), t("rdTo", "RD to"), t("unit", "Production unit", true), n("planned", "Planned quantity", true), n("actual", "Actual quantity", true), n("hours", "Rostered hours", true, 24), n("handover", "Handover hours", true, 24), n("otherStop", "Other stoppage hours", true, 24), n("workers", "Workers", false, 100000), t("equipment", "Plant / machinery deployment"), t("material", "Material consumption (quantity + unit)"), note("remarks", "Overtime / safety / quality / constraints")
  ] },
  { id: "finance", phase: 5, title: "Cash-flow & billing register", description: "Track expected and actual receipts and payments by currency. This is a cash planning aid, not double-entry accounting or a tax return.", fields: [
    t("project", "Project / cost centre", true), t("reference", "Invoice / voucher / reference", true), s("type", "Cash direction", ["Receipt", "Payment"]), t("category", "Category / counterparty"), s("currency", "Currency", ["INR", "USD", "EUR", "GBP", "AED", "NPR", "BTN", "BDT", "Other"]), t("otherCurrency", "Other currency code"), d("due", "Expected date", true), n("expected", "Expected amount", true, 1e12), d("paid", "Actual cash date"), n("actual", "Actual amount", true, 1e12), note("remarks", "Reconciliation / evidence / remarks")
  ] },
  { id: "payroll", phase: 6, title: "Attendance & wage worksheet", description: "Use employee codes rather than sensitive identifiers. Calculate daily-rated draft wages from payable days, approved overtime, allowances and entered deductions. No statutory rates are inferred.", fields: [
    t("employee", "Employee code", true), t("project", "Project / department", true), t("role", "Designation"), d("period", "Pay period (first date)", true), n("days", "Payable days", true, 31), n("rate", "Daily wage", true, 1e7), n("otHours", "Approved overtime hours", true, 744), n("otRate", "Overtime hourly rate", true, 1e7), n("allowances", "Allowances", true, 1e9), n("pf", "Employee PF deduction (entered)", true, 1e9), n("esi", "Employee ESI deduction (entered)", true, 1e9), n("other", "Other deductions (entered)", true, 1e9), n("employerPf", "Employer PF / EPS contribution (entered)", true, 1e9), n("employerOther", "Other employer contributions (entered)", true, 1e9), note("remarks", "Attendance / wage basis / approval reference")
  ] },
  { id: "legal", phase: 7, title: "Contracts & obligations", description: "Track contract obligations, licences, renewals, claims, notices and evidence. Dates and legal interpretations must be confirmed by an authorised reviewer.", fields: [
    t("project", "Project / organisation", true), t("reference", "Contract / document reference", true), s("category", "Category", ["Contract", "Licence / renewal", "Insurance", "Guarantee", "Claim / variation", "Notice", "Compliance", "Dispute", "Other"]), t("obligation", "Obligation / action", true), d("due", "Due date", true), t("owner", "Responsible role", true), s("status", "Status", ["Open", "Under review", "Completed", "Not applicable"]), t("evidence", "Evidence / clause reference"), note("remarks", "Risk / action / reason")
  ] },
  { id: "academy", phase: 8, title: "Academy & marketing planner", description: "Plan educational videos, articles and campaigns. Review facts, permissions and brand approval before manual publication.", fields: [
    t("topic", "Topic / headline", true), s("division", "Division", ["Civil", "Finance", "HR", "Legal", "AI", "Academy"]), s("channel", "Channel", ["YouTube", "LinkedIn", "Instagram", "Facebook", "Website", "Other"]), s("format", "Format", ["Short video", "Long video", "Article", "Carousel", "Webinar"]), d("date", "Target publication date", true), t("audience", "Audience", true), t("objective", "Learning objective / campaign goal", true), t("owner", "Responsible person"), s("status", "Status", ["Idea", "Draft", "Fact check", "Approved", "Published"]), t("source", "Source / fact check reference"), t("link", "Published URL"), note("script", "Script / caption / outline")
  ] },
] as const satisfies readonly Register[];

export type RegisterId = typeof REGISTERS[number]["id"];
export type DraftBook = Record<RegisterId, DraftRow[]>;
export const MAX_ROWS = 500;
export function emptyBook(): DraftBook {
  return { schedule: [], daily: [], finance: [], payroll: [], legal: [], academy: [] };
}
export function getRegister(id: RegisterId): Register { const r = REGISTERS.find((x) => x.id === id); if (!r) throw new Error("Unknown register."); return r; }
export function blankRow(id: RegisterId): DraftRow {
  return Object.fromEntries(getRegister(id).fields.map((f) => [f.key, f.kind === "select" ? f.options?.[0] ?? "" : ""]));
}
export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}
function amount(row: DraftRow, key: string): number { return Number(row[key] || 0); }
export function roundMoney(x: number): number { return Math.round((x + Number.EPSILON * Math.max(1, x)) * 100) / 100; }
export function payrollAmounts(row: DraftRow) {
  const gross = roundMoney(amount(row,"days") * amount(row,"rate") + amount(row,"otHours") * amount(row,"otRate") + amount(row,"allowances"));
  const deductions = roundMoney(amount(row,"pf") + amount(row,"esi") + amount(row,"other"));
  return { gross, deductions, net: roundMoney(gross - deductions), employerCost: roundMoney(gross + amount(row,"employerPf") + amount(row,"employerOther")) };
}
export function dailyHours(row: DraftRow): number { return Math.round((amount(row,"hours") - amount(row,"handover") - amount(row,"otherStop")) * 1e6) / 1e6; }
export function validateRow(id: RegisterId, input: unknown): DraftRow {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid row.");
  const raw = input as Record<string, unknown>;
  const row: DraftRow = {};
  for (const f of getRegister(id).fields) {
    const value = raw[f.key];
    if (typeof value !== "string") throw new Error(f.label + ": invalid value.");
    const v = value.trim();
    if (v.length > (f.kind === "notes" ? 4000 : 300)) throw new Error(f.label + ": too long.");
    if (f.required && !v) throw new Error(f.label + ": required.");
    if (v && f.kind === "date" && !validDate(v)) throw new Error(f.label + ": invalid date.");
    if (v && f.kind === "number" && (!/^\d+(?:\.\d{1,6})?$/.test(v) || Number(v) > (f.max ?? 1e9))) throw new Error(f.label + ": enter a valid nonnegative number.");
    if (f.kind === "select" && !f.options?.includes(v)) throw new Error(f.label + ": invalid option.");
    row[f.key] = v;
  }
  if (id === "schedule" && (row["end"] ?? "") < (row["start"] ?? "")) throw new Error("Planned finish must be on or after start.");
  if (id === "daily" && dailyHours(row) < 0) throw new Error("Handover and stoppage cannot exceed rostered hours.");
  if (id === "finance") {
    if (amount(row,"actual") > 0 && !(row["paid"] ?? "")) throw new Error("Actual cash date is required for cash received or paid.");
    if ((row["currency"] ?? "") === "Other" && !/^[A-Z]{3}$/.test((row["otherCurrency"] ?? ""))) throw new Error("Enter a three-letter currency code.");
  }
  if (id === "payroll" && payrollAmounts(row).net < 0) throw new Error("Deductions exceed gross wages; review inputs.");
  if (id === "legal" && ["Completed", "Not applicable"].includes((row["status"] ?? "")) && !(row["evidence"] ?? "") && !(row["remarks"] ?? "")) throw new Error("Record evidence or reason for closure.");
  if (id === "academy" && ["Approved","Published"].includes((row["status"] ?? "")) && !(row["source"] ?? "")) throw new Error("Enter a fact-check / approval reference.");
  if (id === "academy" && (row["status"] ?? "") === "Published" && !(row["link"] ?? "")) throw new Error("Enter the published URL.");
  return row;
}

export function registerMetrics(id: RegisterId, rows: DraftRow[], today: string): { label: string; value: string }[] {
  const fmt = (x: number) => x.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const result = [{ label: "Records", value: String(rows.length) }];
  if (id === "schedule" || id === "daily") {
    const groups = new Map<string, { p: number; a: number }>();
    for (const row of rows) {
      const key = (row["project"] ?? "") + " / " + (row["activity"] ?? "") + " / " + (row["unit"] ?? "");
      const g = groups.get(key) ?? { p: 0, a: 0 };
      g.p += amount(row,"planned"); g.a += amount(row,"actual"); groups.set(key,g);
    }
    for (const [key, g] of groups) result.push({ label: key + " — actual / planned", value: fmt(g.a) + " / " + fmt(g.p) + " (" + (g.p > 0 ? fmt(g.a / g.p * 100) + "%" : "no target") + ")" });
    if (id === "schedule") result.push({ label: "Past planned finish, no actual finish", value: String(rows.filter((r) => (r["end"] ?? "") < today && !(r["actualEnd"] ?? "")).length) });
    if (id === "daily") result.push({ label: "Available shift-hours (sum of records; may overlap)", value: fmt(rows.reduce((a,r) => a + dailyHours(r),0)) });
  }
  if (id === "finance") {
    const groups = new Map<string, { expectedIn: number; expectedOut: number; actualIn: number; actualOut: number }>();
    for (const row of rows) {
      const key = (row["currency"] ?? "") === "Other" ? (row["otherCurrency"] ?? "") : (row["currency"] ?? "");
      const g = groups.get(key) ?? { expectedIn: 0, expectedOut: 0, actualIn: 0, actualOut: 0 };
      if ((row["type"] ?? "") === "Receipt") { g.expectedIn += amount(row,"expected"); g.actualIn += amount(row,"actual"); }
      else { g.expectedOut += amount(row,"expected"); g.actualOut += amount(row,"actual"); }
      groups.set(key,g);
    }
    for (const [c,g] of groups) result.push({ label: c + " — actual receipts / payments / net", value: [g.actualIn,g.actualOut,g.actualIn-g.actualOut].map(fmt).join(" / ") }, { label: c + " — expected receipts / payments / net", value: [g.expectedIn,g.expectedOut,g.expectedIn-g.expectedOut].map(fmt).join(" / ") });
  }
  if (id === "payroll") {
    const totals = rows.reduce((a,r) => { const p = payrollAmounts(r); return { gross:a.gross+p.gross, deductions:a.deductions+p.deductions, net:a.net+p.net, employerCost:a.employerCost+p.employerCost }; }, {gross:0,deductions:0,net:0,employerCost:0});
    for (const [label,v] of Object.entries(totals)) result.push({ label: label + " (INR; selected records)", value: fmt(v) });
  }
  if (id === "legal") result.push({ label:"Overdue open obligations", value:String(rows.filter((r) => (r["due"] ?? "") < today && !["Completed","Not applicable"].includes((r["status"] ?? ""))).length) }, { label:"Due today",value:String(rows.filter((r) => (r["due"] ?? "") === today && !["Completed","Not applicable"].includes((r["status"] ?? ""))).length) });
  if (id === "academy") for (const status of ["Idea","Draft","Fact check","Approved","Published"]) result.push({label:status,value:String(rows.filter(r=>(r["status"] ?? "")===status).length)});
  return result;
}

export function timeline(rows: DraftRow[]) {
  if (!rows.length) return [];
  const starts = rows.map(r => Date.parse((r["start"] ?? "") + "T00:00:00Z"));
  const ends = rows.map(r => Date.parse((r["end"] ?? "") + "T00:00:00Z") + 86400000);
  const start = Math.min(...starts), end = Math.max(...ends), duration = end - start;
  return rows.map((r,i) => ({ label:(r["project"] ?? "") + " / " + (r["activity"] ?? ""), start:(r["start"] ?? ""), end:(r["end"] ?? ""), left:((starts[i] ?? start)-start)/duration*100, width:((ends[i] ?? start)-(starts[i] ?? start))/duration*100 }));
}
function csvCell(v: string | number): string {
  const str = String(v);
  const safe = typeof v === "string" && /^[\s\u0000-\u001f]*[=+\-@]/.test(str) ? "'" + str : str;
  return '"' + safe.replace(/"/g,'""') + '"';
}
export function registerCsv(id: RegisterId, rows: DraftRow[]): string {
  const fields = getRegister(id).fields;
  const extra = id === "payroll" ? ["Gross INR","Deductions INR","Net INR","Employer cost INR"] : id === "daily" ? ["Available shift-hours"] : [];
  return [[...fields.map(f=>f.label),...extra], ...rows.map(r => {
    const calculated = id === "payroll" ? Object.values(payrollAmounts(r)) : id === "daily" ? [dailyHours(r)] : [];
    return [...fields.map(f=>r[f.key] ?? ""),...calculated];
  })].map(r=>r.map(csvCell).join(",")).join("\r\n");
}
export function parseBackup(text: string, organizationId: string): DraftBook {
  if (text.length > 8_000_000) throw new Error("Backup too large.");
  const data = JSON.parse(text) as { version?: unknown; organizationId?: unknown; registers?: unknown };
  if (!data || data.version !== 1 || data.organizationId !== organizationId || !data.registers || typeof data.registers !== "object") throw new Error("Invalid backup or different organisation.");
  const raw = data.registers as Record<string,unknown>;
  const result = emptyBook();
  for (const r of REGISTERS) {
    const rows = raw[r.id];
    if (!Array.isArray(rows) || rows.length > MAX_ROWS) throw new Error("Invalid " + r.title + " register.");
    result[r.id] = rows.map(row=>validateRow(r.id,row));
    if (r.id === "payroll") {
      const seen = new Set<string>();
      for (const row of result.payroll) {
        const key = JSON.stringify([(row["employee"] ?? "").toLowerCase(), (row["project"] ?? "").toLowerCase(), (row["period"] ?? "")]);
        if (seen.has(key)) throw new Error("Duplicate employee/project/pay-period record in backup.");
        seen.add(key);
      }
    }
  }
  return result;
}
