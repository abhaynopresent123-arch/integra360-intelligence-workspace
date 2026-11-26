import { describe, expect, it } from "vitest";

import { buildImportPreview, guessMapping, parseAmount, parseCsv, parseDeadline, parseEligibility, type ImportContext } from "./tender-import";
import { CSV_HEADERS, tendersToCsv, type Tender } from "./tenders";

const CTX: ImportContext = {
  defaultTimeZone: "Asia/Kolkata",
  members: [{ userId: "u1", name: "Asha Rao", email: "asha@example.com" }],
  existing: [{ id: "old", title: "Old bridge", reference_no: "REF-1", deadline_at: null }],
};

function preview(csv: string, ctx = CTX) {
  const grid = parseCsv(csv);
  return buildImportPreview(grid, guessMapping(grid[0] ?? []), ctx);
}

describe("CSV parsing and column mapping", () => {
  it("keeps quoted commas and line breaks inside one cell", () => {
    expect(parseCsv('Title,Notes\r\n"Road, Phase 2","line 1\nline 2"\r\n')[1]).toEqual(["Road, Phase 2", "line 1\nline 2"]);
  });

  it("suggests columns from headings and prefers the local deadline over the UTC one", () => {
    const m = guessMapping(["Tender Title", "Ref No.", "Deadline (UTC)", "Deadline (local)", "Value", "Something else"]);
    expect(m).toEqual({ title: 0, reference_no: 1, deadline: 3, estimated_value: 4 });
  });

  it("maps every column of the app's own export", () => {
    const m = guessMapping(CSV_HEADERS);
    expect(Object.keys(m)).toHaveLength(13);
    expect(m.deadline).toBe(CSV_HEADERS.indexOf("Deadline (local)"));
  });

  it("refuses to preview without a title column", () => {
    expect(() => buildImportPreview([["A"], ["x"]], {}, CTX)).toThrow(/title/i);
  });
});

describe("value parsing", () => {
  it("reads deadlines in the row's time zone, day first", () => {
    expect(parseDeadline("2026-12-01 17:00", "Asia/Kolkata")).toBe("2026-12-01T11:30:00.000Z");
    expect(parseDeadline("01/12/2026 17:00", "Asia/Kolkata")).toBe("2026-12-01T11:30:00.000Z");
    expect(parseDeadline("2026-12-01", "UTC")).toBe("2026-12-01T23:59:00.000Z");
    expect(parseDeadline("2026-12-01T17:00:00+05:30", "UTC")).toBe("2026-12-01T11:30:00.000Z");
    expect(parseDeadline("31/02/2026", "UTC")).toBeNull();
    expect(parseDeadline("next Friday", "UTC")).toBeNull();
  });

  it("reads amounts with thousands separators and rejects anything else", () => {
    expect(parseAmount("50,00,000")).toBe(5_000_000);
    expect(parseAmount("1250.50")).toBe(1250.5);
    expect(parseAmount("-5")).toBeNull();
    expect(parseAmount("5 crore")).toBeNull();
  });

  it("reads the exported eligibility format", () => {
    expect(parseEligibility("[x] Licence; [ ] Turnover; Experience")).toEqual([
      { label: "Licence", met: true },
      { label: "Turnover", met: false },
      { label: "Experience", met: false },
    ]);
  });
});

describe("row validation", () => {
  it("turns a good row into a tender", () => {
    const p = preview("Title,Reference,Currency,Estimated value,Deadline,Decision,Owner\nNew road,REF-2,inr,\"5,000,000\",2026-12-01 17:00,No-bid,asha@example.com\n");
    expect([p.total, p.ready, p.duplicates, p.invalid]).toEqual([1, 1, 0, 0]);
    expect(p.rows[0]?.tender).toMatchObject({
      title: "New road",
      reference_no: "REF-2",
      currency: "INR",
      estimated_value: 5_000_000,
      deadline_at: "2026-12-01T11:30:00.000Z",
      deadline_timezone: "Asia/Kolkata",
      decision: "no_bid",
      owner_id: "u1",
      import_row: 2,
    });
  });

  it("rejects rows with a missing title or unreadable values and says why", () => {
    const p = preview("Title,Currency,Value,Deadline,Decision,Owner,Source URL\n,rupees,lots,soon,maybe,Nobody,ftp://x\n");
    expect(p.invalid).toBe(1);
    expect(p.rows[0]?.tender).toBeNull();
    expect(p.rows[0]?.messages).toHaveLength(7);
  });

  it("rejects a row with the wrong number of columns and skips blank rows", () => {
    const p = preview("Title,Buyer\nA,B,C\n,\nD,E\n");
    expect(p.rows.map((r) => [r.record, r.status])).toEqual([
      [2, "invalid"],
      [4, "ready"],
    ]);
  });

  it("updates the existing tender when the reference number matches and skips repeats within the file", () => {
    const p = preview("Title,Reference\nAnything,ref-1\nFresh,REF-9\nFresh again,REF-9\nNo ref,\nNo ref,\nAgain,REF-1\n");
    expect(p.rows.map((r) => r.status)).toEqual(["update", "ready", "duplicate", "ready", "duplicate", "duplicate"]);
    expect([p.ready, p.updates, p.duplicates]).toEqual([2, 1, 3]);
    expect(p.rows[0]?.existingId).toBe("old");
    expect(p.rows[0]?.tender).toBeNull();
    expect(p.rows.filter((r) => r.tender)).toHaveLength(2);
  });

  it("overwrites only the details the row fills in; blank cells keep what is saved", () => {
    const p = preview("Title,Reference,Buyer,Decision,Estimated value,Notes\nBridge repair,REF-1,,Bid,750000,\n");
    expect(p.rows[0]?.patch).toEqual({ title: "Bridge repair", reference_no: "REF-1", decision: "bid", estimated_value: 750_000 });
  });

  it("re-imports the app's own export without changes", () => {
    const t: Tender = {
      id: "a", organization_id: "o", title: "=Pump station", reference_no: "PS-7", source_url: "https://example.org/n", country: "India", buyer: "Water Board",
      currency: "INR", estimated_value: 2_500_000, deadline_at: "2026-12-01T11:30:00.000Z", deadline_timezone: "Asia/Kolkata",
      eligibility: [{ label: "Licence", met: true }], decision: "bid", owner_id: "u1", notes: "Two\nlines", created_at: "", updated_at: "",
    };
    const p = preview(tendersToCsv([t], () => "Asha Rao"), { ...CTX, defaultTimeZone: "UTC" });
    const { id: _i, organization_id: _o, created_at: _c, updated_at: _u, ...expected } = t;
    expect(p.rows[0]?.tender).toEqual({ ...expected, import_row: 2 });
  });
});
