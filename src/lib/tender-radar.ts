// Pure helpers for the official TED public procurement search. No network or database I/O.
export const RADAR_SECTORS = {
  construction: { label: "All construction works", cpv: "45" },
  tunnels: { label: "Bridges and tunnels", cpv: "45221" },
  roads: { label: "Roads, rail and utilities", cpv: "4523" },
  water: { label: "Water infrastructure", cpv: "4524" },
  power: { label: "Hydroelectric power plants", cpv: "45251120" },
} as const;
export type RadarSector = keyof typeof RADAR_SECTORS;

export interface RadarNotice {
  reference: string;
  title: string;
  buyer: string | null;
  buyerCountries: string[];
  published: string | null;
  deadlineDates: string[];
  url: string;
}

export function tedQuery(sector: RadarSector, fromDate: string, today: string): string {
  if (!Object.prototype.hasOwnProperty.call(RADAR_SECTORS, sector) || !/^\d{8}$/.test(fromDate) || !/^\d{8}$/.test(today)) {
    throw new Error("Invalid radar search.");
  }
  const cpv = RADAR_SECTORS[sector].cpv;
  return `classification-cpv = ${cpv}${cpv.length < 8 ? "*" : ""} AND notice-type IN (cn-standard cn-social) AND publication-date >= ${fromDate} AND deadline-receipt-tender-date-lot >= ${today} SORT BY publication-date DESC`;
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function strings(value: unknown): string[] {
  if (typeof value === "string") return value.trim() ? [value.trim()] : [];
  if (Array.isArray(value)) return value.flatMap((entry) => typeof entry === "string" && entry.trim() ? [entry.trim()] : []);
  return [];
}
function localized(value: unknown): string[] {
  const direct = strings(value);
  if (direct.length) return direct;
  const map = object(value);
  const english = strings(map["eng"] ?? map["ENG"] ?? map["en"]);
  if (english.length) return english;
  return Object.values(map).flatMap(strings);
}

export function parseTedResponse(value: unknown): { notices: RadarNotice[]; total: number | null; skipped: number } {
  const body = object(value);
  if (body["timedOut"] === true || !Array.isArray(body["notices"])) throw new Error("TED returned an incomplete or unexpected response.");
  const seen = new Set<string>();
  const notices: RadarNotice[] = [];
  let skipped = 0;
  for (const entry of body["notices"].slice(0, 50)) {
    const raw = object(entry);
    const ref = strings(raw["publication-number"])[0];
    const title = localized(raw["notice-title"])[0];
    if (!ref || !/^\d{1,8}-\d{4}$/.test(ref) || !title || seen.has(ref)) { skipped += 1; continue; }
    seen.add(ref);
    notices.push({
      reference: `TED:${ref}`,
      title: title.slice(0, 300),
      buyer: localized(raw["buyer-name"]).join("; ").slice(0, 300) || null,
      buyerCountries: [...new Set(strings(raw["buyer-country"]))].slice(0, 20),
      published: strings(raw["publication-date"])[0] ?? null,
      // Lot-level dates may differ; never invent a time or time zone or choose
      // one date as the submission deadline for the entire notice.
      deadlineDates: [...new Set(strings(raw["deadline-receipt-tender-date-lot"]))].sort().slice(0, 30),
      url: `https://ted.europa.eu/en/notice/${ref}/html`,
    });
  }
  const total = typeof body["totalNoticeCount"] === "number" && Number.isSafeInteger(body["totalNoticeCount"]) && body["totalNoticeCount"] >= 0 ? body["totalNoticeCount"] : null;
  return { notices, total, skipped };
}

export function radarMatches(notice: RadarNotice, keyword: string, country: string): boolean {
  const search = keyword.trim().toLowerCase();
  return (!country || notice.buyerCountries.includes(country)) &&
    (!search || [notice.title, notice.buyer ?? "", notice.reference].join(" ").toLowerCase().includes(search));
}
