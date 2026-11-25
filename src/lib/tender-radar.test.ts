import { describe, expect, it } from "vitest";
import { parseTedResponse, radarMatches, tedQuery } from "./tender-radar";

describe("TED radar", () => {
  it("constructs a bounded sector and date query", () => {
    expect(tedQuery("tunnels", "20261101", "20261125")).toContain("classification-cpv = 45221*");
    expect(tedQuery("power", "20261101", "20261125")).toContain("classification-cpv = 45251120 AND");
    expect(() => tedQuery("construction", "bad", "20261125")).toThrow();
  });

  it("preserves multilingual metadata and lot dates without guessing a deadline", () => {
    const result = parseTedResponse({
      totalNoticeCount: 3,
      notices: [
        { "publication-number": "12345-2026", "notice-title": { fra: ["Pont"], eng: ["Bridge repair"] }, "buyer-name": { ENG: ["Public authority"] }, "buyer-country": ["FRA", "FRA"], "deadline-receipt-tender-date-lot": ["2026-12-20", "2026-12-10"] },
        { "publication-number": "12345-2026", "notice-title": "Repeated notice" },
        { "publication-number": "bad/link", "notice-title": "Invalid reference" },
      ],
    });
    expect(result.total).toBe(3);
    expect(result.skipped).toBe(2);
    expect(result.notices).toEqual([{
      reference: "TED:12345-2026", title: "Bridge repair", buyer: "Public authority",
      buyerCountries: ["FRA"], published: null, deadlineDates: ["2026-12-10", "2026-12-20"],
      url: "https://ted.europa.eu/en/notice/12345-2026/html",
    }]);
    expect(radarMatches(result.notices[0]!, "bridge", "FRA")).toBe(true);
    expect(radarMatches(result.notices[0]!, "bridge", "DEU")).toBe(false);
  });

  it("rejects timed-out or malformed responses and distinguishes valid empty results", () => {
    expect(() => parseTedResponse({ timedOut: true, notices: [] })).toThrow();
    expect(() => parseTedResponse({ error: "unavailable" })).toThrow();
    expect(parseTedResponse({ notices: [], totalNoticeCount: 0 })).toEqual({ notices: [], total: 0, skipped: 0 });
  });

  it("falls back to the available language and keeps missing values explicit", () => {
    const result = parseTedResponse({ notices: [{ "publication-number": ["7-2026"], "notice-title": { deu: ["Tunnelbau"] } }] });
    expect(result.notices[0]).toMatchObject({ title: "Tunnelbau", buyer: null, buyerCountries: [], deadlineDates: [] });
  });
});
