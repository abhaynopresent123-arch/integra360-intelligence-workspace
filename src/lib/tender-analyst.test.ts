import { describe, expect, it } from "vitest";
import { buildReviewReport, MAX_DOCUMENT_CHARS, screenDocument } from "./tender-analyst";

describe("local tender analyst", () => {
  it("finds clauses with stable text-line references", () => {
    const result = screenDocument("Notice\r\nMinimum turnover is INR 20 crore.\r\nEMD: INR 5 lakh.\nLiquidated damages apply.\nSubmission deadline: see notice.");
    expect(result.lineCount).toBe(5);
    expect(result.findings.find((f) => f.id === "qualification")?.matches[0]?.line).toBe(2);
    expect(result.findings.find((f) => f.id === "bid-security")?.matches[0]?.line).toBe(3);
    expect(result.findings.find((f) => f.id === "delay")?.totalMatches).toBe(1);
    expect(result.findings.find((f) => f.id === "submission")?.totalMatches).toBe(1);
  });

  it("rejects blank and oversized input", () => {
    expect(() => screenDocument("  ")).toThrow();
    expect(() => screenDocument("a".repeat(MAX_DOCUMENT_CHARS + 1))).toThrow();
  });

  it("preserves the matching term and flags clipped excerpts", () => {
    const match = screenDocument("x".repeat(1000) + " EMD " + "z".repeat(1000)).findings.find((f) => f.id === "bid-security")?.matches[0];
    expect(match?.excerpt).toContain("EMD");
    expect(match?.truncated).toBe(true);
    expect(match?.excerpt.length).toBeLessThanOrEqual(602);
  });

  it("caps excerpts without hiding the total matched lines", () => {
    const finding = screenDocument(Array.from({ length: 20 }, () => "Bid security: see schedule.").join("\n")).findings.find((f) => f.id === "bid-security");
    expect(finding?.totalMatches).toBe(20);
    expect(finding?.matches).toHaveLength(12);
  });

  it("does not imply missing requirements or eligibility and requires notes for reviewed status", () => {
    const result = screenDocument("EMD: see notice");
    const report = buildReviewReport("Test tender", result, {
      "bid-security": { status: "reviewed", notes: " " },
      qualification: { status: "concern", notes: "Check clause 4." },
    });
    expect(report).toContain("Concern / clarification required");
    expect(report).toContain("Check clause 4.");
    expect(report).not.toContain("Reviewed — evidence recorded");
    expect(report).toContain("No keyword match; manual review required.");
    expect(report).toContain("No automatic eligibility or bid/no-bid decision is made.");
  });
});
