// FICTIONAL examples only. These never touch the database, are never mixed
// with real tenders and are never counted in dashboard metrics.
import type { Tender } from "./tenders";

const base = {
  organization_id: "fictional",
  owner_id: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

export const FICTIONAL_TENDERS: Tender[] = [
  {
    ...base,
    id: "example-1",
    title: "[FICTIONAL] Rural link road upgrade, Package 3",
    reference_no: "EXAMPLE/0001",
    source_url: "https://example.com/fictional-tender-1",
    country: "Exampleland",
    buyer: "Example District Works Authority (fictional)",
    currency: "USD",
    estimated_value: 1250000,
    deadline_at: "2026-03-15T09:30:00Z",
    deadline_timezone: "UTC",
    eligibility: [
      { label: "Contractor registration in the required class", met: true },
      { label: "Similar completed work in the last five years", met: true },
      { label: "Bid security available", met: false },
    ],
    decision: "undecided",
    notes: "Illustrates a tender still under review with one open eligibility point.",
  },
  {
    ...base,
    id: "example-2",
    title: "[FICTIONAL] Community water tank and pipeline works",
    reference_no: "EXAMPLE/0002",
    source_url: "https://example.com/fictional-tender-2",
    country: "Exampleland",
    buyer: "Example Water Board (fictional)",
    currency: "USD",
    estimated_value: 480000,
    deadline_at: "2026-04-02T11:00:00Z",
    deadline_timezone: "UTC",
    eligibility: [
      { label: "Minimum annual turnover met", met: true },
      { label: "Key staff CVs prepared", met: true },
    ],
    decision: "bid",
    notes: "Illustrates a tender with all eligibility points met and a decision to bid.",
  },
  {
    ...base,
    id: "example-3",
    title: "[FICTIONAL] School block construction, Lot B",
    reference_no: "EXAMPLE/0003",
    source_url: null,
    country: "Samplestan",
    buyer: "Example Education Department (fictional)",
    currency: "EUR",
    estimated_value: 2100000,
    deadline_at: "2026-02-20T15:00:00Z",
    deadline_timezone: "UTC",
    eligibility: [
      { label: "Local office in the project region", met: false },
      { label: "Joint venture partner identified", met: false },
    ],
    decision: "no_bid",
    notes: "Illustrates a recorded no-bid decision with the reasons kept in the checklist.",
  },
];
