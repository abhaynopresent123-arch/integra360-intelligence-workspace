import { describe, expect, it } from "vitest";

import {
  canDeleteTender,
  canManageTeam,
  computeMetrics,
  csvCell,
  EMPTY_FILTERS,
  filterTenders,
  tendersToCsv,
  wallTimeToUtc,
  type Tender,
} from "./tenders";

const NOW = new Date("2026-11-25T10:00:00Z");

function tender(over: Partial<Tender>): Tender {
  return {
    id: "t",
    organization_id: "org",
    title: "Tender",
    reference_no: null,
    source_url: null,
    country: null,
    buyer: null,
    currency: null,
    estimated_value: null,
    deadline_at: null,
    deadline_timezone: "UTC",
    eligibility: [],
    decision: "undecided",
    owner_id: null,
    notes: null,
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
    ...over,
  };
}

const DATA: Tender[] = [
  tender({ id: "a", decision: "bid", currency: "INR", estimated_value: 5_000_000, deadline_at: "2026-11-28T10:00:00Z", country: "India", owner_id: "u1", eligibility: [{ label: "Licence", met: true }] }),
  tender({ id: "b", decision: "bid", currency: "INR", estimated_value: 2_500_000, deadline_at: "2026-12-30T10:00:00Z", country: "India" }),
  tender({ id: "c", decision: "no_bid", currency: "USD", estimated_value: 900_000, deadline_at: "2026-11-20T10:00:00Z", country: "Kenya" }),
  tender({ id: "d", decision: "undecided", deadline_at: "2026-11-24T10:00:00Z", eligibility: [{ label: "Turnover", met: false }] }),
  tender({ id: "e", decision: "undecided" }),
];

describe("role rules", () => {
  it("lets only admins and partners delete tenders", () => {
    expect(canDeleteTender("admin")).toBe(true);
    expect(canDeleteTender("partner")).toBe(true);
    expect(canDeleteTender("staff")).toBe(false);
  });

  it("lets only admins manage the team", () => {
    expect(canManageTeam("admin")).toBe(true);
    expect(canManageTeam("partner")).toBe(false);
    expect(canManageTeam("staff")).toBe(false);
  });
});

describe("dashboard metrics are derived from tender data", () => {
  const m = computeMetrics(DATA, NOW);

  it("counts decisions", () => {
    expect([m.total, m.bid, m.noBid, m.undecided]).toEqual([5, 2, 1, 2]);
    expect(m.bidRate).toBe(67);
  });

  it("counts deadlines", () => {
    expect(m.open).toBe(3); // a, b and e (no deadline)
    expect(m.dueWithin7Days).toBe(1); // a
    expect(m.overdueUndecided).toBe(1); // d
  });

  it("sums bid value per currency and never mixes currencies", () => {
    expect(m.bidValueByCurrency).toEqual({ INR: 7_500_000 });
  });

  it("reports nothing when there is no data", () => {
    const empty = computeMetrics([], NOW);
    expect(empty.total).toBe(0);
    expect(empty.bidRate).toBeNull();
    expect(empty.bidValueByCurrency).toEqual({});
  });
});

describe("filters", () => {
  it("filters by country, decision, owner and deadline", () => {
    const ids = (f: Partial<typeof EMPTY_FILTERS>) =>
      filterTenders(DATA, { ...EMPTY_FILTERS, ...f }, NOW).map((t) => t.id);
    expect(ids({ country: "India" })).toEqual(["a", "b"]);
    expect(ids({ decision: "undecided" })).toEqual(["d", "e"]);
    expect(ids({ ownerId: "u1" })).toEqual(["a"]);
    expect(ids({ deadline: "next7" })).toEqual(["a"]);
    expect(ids({ deadline: "past" })).toEqual(["c", "d"]);
    expect(ids({ deadline: "none" })).toEqual(["e"]);
  });
});

describe("deadline time zones", () => {
  it("converts a local deadline to UTC", () => {
    expect(wallTimeToUtc("2026-12-01T17:00", "Asia/Kolkata")).toBe("2026-12-01T11:30:00.000Z");
    expect(wallTimeToUtc("2026-07-01T09:00", "Europe/London")).toBe("2026-07-01T08:00:00.000Z");
  });
});

describe("CSV export", () => {
  it("escapes quotes, commas and formulas", () => {
    expect(csvCell('Road, "Phase 2"')).toBe('"Road, ""Phase 2"""');
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell(-5)).toBe("-5");
  });

  it("writes one row per tender plus a header", () => {
    const csv = tendersToCsv(DATA, (id) => (id === "u1" ? "Asha" : ""));
    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(6);
    expect(lines[1]).toContain("INR,5000000,2026-11-28 10:00,UTC,2026-11-28T10:00:00Z,Bid,Asha,1,1");
  });
});
