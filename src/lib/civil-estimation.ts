// Pure civil BOQ calculations. Inputs are supplied by the estimator, not market rates.
export const RESOURCE_TYPES = ["Material", "Labour", "Equipment", "Other"] as const;
export type ResourceType = typeof RESOURCE_TYPES[number];
export type Resource = { category: ResourceType; description: string; unit: string; consumption: string; rate: string };
export type BoqItem = { code: string; description: string; unit: string; quantity: string; resources: Resource[] };
export type EstimateSettings = { currency: string; overhead: string; contingency: string; profit: string; tax: string };
export const MAX_ITEMS = 100;
export const MAX_RESOURCES = 30;
export const DEFAULT_SETTINGS: EstimateSettings = { currency: "INR", overhead: "0", contingency: "0", profit: "0", tax: "0" };

export function newResource(): Resource { return { category: "Material", description: "", unit: "", consumption: "", rate: "" }; }
export function newItem(): BoqItem { return { code: "", description: "", unit: "", quantity: "", resources: [newResource()] }; }

function readNumber(value: string, label: string, max: number, positive = false): number {
  const s = value.trim();
  if (!/^\d+(?:\.\d{1,6})?$/.test(s)) throw new Error(label + ": enter a non-negative number (up to six decimal places).");
  const n = Number(s);
  if (!Number.isFinite(n) || n > max || (positive && n <= 0)) throw new Error(label + ": number is outside the permitted range.");
  return n;
}

function money(n: number): number {
  if (!Number.isFinite(n) || Math.abs(n) > 1e12) throw new Error("Estimate exceeds the supported monetary limit.");
  return Math.round((n + Number.EPSILON * Math.max(1, n)) * 100) / 100;
}

function sum(values: number[]): number { return money(values.reduce((a, b) => a + b, 0)); }

export function calculateEstimate(items: BoqItem[], settings: EstimateSettings) {
  const currency = settings.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("Enter a three-letter currency code, e.g. INR.");
  if (!items.length || items.length > MAX_ITEMS) throw new Error("Enter between 1 and 100 BOQ items.");
  const overheadPct = readNumber(settings.overhead, "Overhead %", 1000) / 100;
  const contingencyPct = readNumber(settings.contingency, "Contingency %", 1000) / 100;
  const profitPct = readNumber(settings.profit, "Profit markup %", 1000) / 100;
  const taxPct = readNumber(settings.tax, "Tax %", 100) / 100;
  const lines = items.map((item, i) => {
    const label = "Item " + (i + 1);
    if (!item.description.trim() || !item.unit.trim()) throw new Error(label + ": enter description and BOQ unit.");
    const quantity = readNumber(item.quantity, label + " quantity", 1e9, true);
    if (!item.resources.length || item.resources.length > MAX_RESOURCES) throw new Error(label + ": enter 1–30 resources.");
    const resources = item.resources.map((resource, j) => {
      const rlabel = label + ", resource " + (j + 1);
      if (!RESOURCE_TYPES.includes(resource.category) || !resource.description.trim() || !resource.unit.trim()) throw new Error(rlabel + ": enter category, description and resource unit.");
      const consumption = readNumber(resource.consumption, rlabel + " consumption per BOQ unit", 1e9);
      const rate = readNumber(resource.rate, rlabel + " resource rate", 1e9);
      const amountPerUnit = money(consumption * rate);
      return { ...resource, consumption, rate, amountPerUnit };
    });
    const directUnit = sum(resources.map((r) => r.amountPerUnit));
    const direct = money(quantity * directUnit);
    const overhead = money(direct * overheadPct);
    const contingency = money((direct + overhead) * contingencyPct);
    const cost = sum([direct, overhead, contingency]);
    const profit = money(cost * profitPct);
    const bid = sum([cost, profit]);
    const tax = money(bid * taxPct);
    return { ...item, quantity, resources, directUnit, direct, overhead, contingency, cost, profit, bid, tax, gross: sum([bid, tax]), indicativeBidUnit: bid / quantity };
  });
  const direct = sum(lines.map((l) => l.direct));
  const overhead = sum(lines.map((l) => l.overhead));
  const contingency = sum(lines.map((l) => l.contingency));
  const cost = sum(lines.map((l) => l.cost));
  const profit = sum(lines.map((l) => l.profit));
  const bid = sum(lines.map((l) => l.bid));
  const tax = sum(lines.map((l) => l.tax));
  const gross = sum(lines.map((l) => l.gross));
  return { currency, lines, direct, overhead, contingency, cost, profit, bid, tax, gross, marginPct: bid > 0 ? profit / bid * 100 : null };
}
export type Estimate = ReturnType<typeof calculateEstimate>;

// Neutralize spreadsheet-formula prefixes in text fields, and quote CSV cells.
function cell(value: string | number): string {
  const s = String(value);
  const safe = typeof value === "string" && /^[\s\u0000-\u001f]*[=+\-@]/.test(s) ? "'" + s : s;
  return '"' + safe.replace(/"/g, '""') + '"';
}
export function estimateCsv(title: string, estimate: Estimate, settings: EstimateSettings): string {
  const rows: (string | number)[][] = [
    ["Integra360 draft civil estimate", title, estimate.currency],
    ["Overhead %", settings.overhead, "Contingency %", settings.contingency, "Profit markup %", settings.profit, "Tax %", settings.tax],
    ["BOQ item", "Description", "Unit", "Quantity", "Direct rate per unit", "Direct cost", "Overhead", "Contingency", "Estimated cost", "Profit markup", "Bid excl tax", "Tax", "Bid incl tax"],
    ...estimate.lines.map((l, i) => [l.code || String(i + 1), l.description, l.unit, l.quantity, l.directUnit, l.direct, l.overhead, l.contingency, l.cost, l.profit, l.bid, l.tax, l.gross]),
    ["TOTAL", "", "", "", "", estimate.direct, estimate.overhead, estimate.contingency, estimate.cost, estimate.profit, estimate.bid, estimate.tax, estimate.gross],
    ["Resource analysis — consumption per BOQ unit"],
    ["BOQ item", "Category", "Resource", "Resource unit", "Consumption", "Resource rate", "Cost per BOQ unit"],
    ...estimate.lines.flatMap((l, i) => l.resources.map((r) => [l.code || String(i + 1), r.category, r.description, r.unit, r.consumption, r.rate, r.amountPerUnit])),
    ["Basis", "Direct rate = sum of rounded resource costs; direct cost = quantity x direct rate. Overhead on direct cost; contingency on direct + overhead; profit markup on estimated cost; tax on bid excluding tax. Two decimal monetary rounding. Verify contractual tax and pricing rules independently."],
  ];
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}
