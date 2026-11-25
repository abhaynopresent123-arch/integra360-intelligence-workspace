import { describe, expect, it } from "vitest";
import { calculateEstimate, DEFAULT_SETTINGS, estimateCsv, newItem, type BoqItem } from "./civil-estimation";

const item: BoqItem = {
  code: "C01", description: "Illustrative concrete work", unit: "m3", quantity: "10",
  resources: [
    { category: "Material", description: "Material A", unit: "kg", consumption: "2.5", rate: "100" },
    { category: "Labour", description: "Labour", unit: "hour", consumption: "0.5", rate: "200" },
    { category: "Equipment", description: "Equipment", unit: "hour", consumption: "0.25", rate: "400" },
  ],
};
const settings = { currency: "INR", overhead: "10", contingency: "5", profit: "20", tax: "18" };

describe("civil estimate", () => {
  it("applies resource consumption, overhead, contingency, markup and tax in order", () => {
    const e = calculateEstimate([item], settings);
    expect(e.lines[0]?.directUnit).toBe(450);
    expect(e.direct).toBe(4500);
    expect(e.overhead).toBe(450);
    expect(e.contingency).toBe(247.5);
    expect(e.cost).toBe(5197.5);
    expect(e.profit).toBe(1039.5);
    expect(e.bid).toBe(6237);
    expect(e.tax).toBe(1122.66);
    expect(e.gross).toBe(7359.66);
    expect(e.marginPct).toBeCloseTo(16.6666667);
  });
  it("totals multiple items without double counting tax", () => {
    const e = calculateEstimate([item, { ...item, quantity: "2" }], settings);
    expect(e.direct).toBe(5400);
    expect(e.bid).toBe(7484.4);
    expect(e.tax).toBe(1347.19);
    expect(e.gross).toBe(8831.59);
  });
  it("rejects missing, negative, zero BOQ quantity and out-of-range values", () => {
    expect(() => calculateEstimate([newItem()], settings)).toThrow();
    for (const quantity of ["-1", "0", "1e6", "1000000001", ""]) {
      expect(() => calculateEstimate([{ ...item, quantity }], settings)).toThrow();
    }
    expect(() => calculateEstimate([item], { ...settings, tax: "101" })).toThrow();
    expect(() => calculateEstimate([item], { ...settings, currency: "₹" })).toThrow();
    expect(() => calculateEstimate([], settings)).toThrow();
  });
  it("rounds resource costs and permits explicitly zero resource costs", () => {
    const e = calculateEstimate([{ ...item, quantity: "3", resources: [{ ...item.resources[0]!, consumption: "1", rate: "1.005" }] }], DEFAULT_SETTINGS);
    expect(e.direct).toBe(3.03);
    const zero = calculateEstimate([{ ...item, resources: [{ ...item.resources[0]!, rate: "0" }] }], DEFAULT_SETTINGS);
    expect(zero.bid).toBe(0);
    expect(zero.marginPct).toBeNull();
  });
  it("exports calculation basis and neutralises formula-like text", () => {
    const e = calculateEstimate([{ ...item, description: '=HYPERLINK("x")' }], settings);
    const csv = estimateCsv("=1+1", e, settings);
    expect(csv).toContain('"\'=1+1"');
    expect(csv).toContain('"\'=HYPERLINK(""x"")"');
    expect(csv).toContain('"Resource analysis');
    expect(csv).toContain('"7359.66"');
  });
});
