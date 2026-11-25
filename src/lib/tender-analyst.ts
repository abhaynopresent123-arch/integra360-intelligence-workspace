// Local, deterministic keyword screening. These matches are not AI findings,
// verified contract interpretations or evidence that a bidder qualifies.
export const MAX_DOCUMENT_CHARS = 150_000;
export const MAX_DOCUMENT_BYTES = 1_000_000;
const MAX_MATCHES = 12;
const MAX_EXCERPT = 600;

export const REVIEW_CATEGORIES = [
  { id: "qualification", label: "Qualification & experience", pattern: /\b(eligibil\w*|qualif\w*|similar works?|work experience|turnover|net worth|solvency|liquid assets?|working capital|joint venture|consortium|registration)\b/i },
  { id: "bid-security", label: "EMD & bid security", pattern: /\b(emd|earnest money(?: deposit)?|bid security|bid bond|tender security|bid securing declaration)\b/i },
  { id: "guarantees", label: "Performance guarantees & retention", pattern: /\b(performance (?:security|guarantee|bond)|bank guarantee|retention(?: money)?|defects liability|defect liability|advance payment guarantee|security deposit)\b/i },
  { id: "technical", label: "Technical scope & resources", pattern: /\b(technical specifications?|scope of (?:work|works|services)|method statement|equipment|key personnel|plant and machinery|quality assurance|testing|bill of quantities|boq|drawings?)\b/i },
  { id: "schedule", label: "Programme & completion", pattern: /\b(completion period|time for completion|commencement|milestones?|construction programme|construction program|work schedule|extension of time|completion date|mobilisation|mobilization)\b/i },
  { id: "payment", label: "Payment, pricing & cash flow", pattern: /\b(payment terms?|interim payment|running account|advance payment|mobilisation advance|mobilization advance|price adjustment|price escalation|variation|payment certificate|taxes|gst|currency)\b/i },
  { id: "delay", label: "Delay damages & risk allocation", pattern: /\b(liquidated damages|delay damages|penalt(?:y|ies)|indemnif\w*|liability cap|insurance|force majeure|unforeseen (?:conditions|ground)|risk allocation)\b/i },
  { id: "contract", label: "Contract, disputes & termination", pattern: /\b(termination|arbitration|dispute resolution|governing law|jurisdiction|suspension|subcontract\w*|contract conditions|blacklist\w*|debar\w*)\b/i },
  { id: "submission", label: "Submission, deadlines & amendments", pattern: /\b(submission deadline|bid submission|closing date|last date|pre[- ]bid|bid validity|addendum|addenda|corrigendum|clarification|technical bid|financial bid|site visit)\b/i },
] as const;

export type CategoryId = typeof REVIEW_CATEGORIES[number]["id"];
export type ReviewStatus = "unreviewed" | "reviewed" | "concern" | "not_applicable";
export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  unreviewed: "Not reviewed",
  reviewed: "Reviewed — evidence recorded",
  concern: "Concern / clarification required",
  not_applicable: "Not applicable — reason recorded",
};
export type ReviewEntry = { status: ReviewStatus; notes: string };
export type ReviewEntries = Partial<Record<CategoryId, ReviewEntry>>;
export type ClauseMatch = { line: number; excerpt: string; truncated: boolean };
export type CategoryFinding = { id: CategoryId; label: string; totalMatches: number; matches: ClauseMatch[] };
export type DocumentScreen = { lineCount: number; characterCount: number; findings: CategoryFinding[] };

export function screenDocument(text: string): DocumentScreen {
  if (!text.trim()) throw new Error("Paste or load readable tender text first.");
  if (text.length > MAX_DOCUMENT_CHARS) throw new Error("Text is too long. Review it in sections of up to 150,000 characters.");
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const findings = REVIEW_CATEGORIES.map(({ id, label, pattern }) => {
    const matches: ClauseMatch[] = [];
    let totalMatches = 0;
    for (let i = 0; i < lines.length; i += 1) {
      const line = (lines[i] ?? "").trim();
      const match = pattern.exec(line);
      if (!match) continue;
      totalMatches += 1;
      if (matches.length >= MAX_MATCHES) continue;
      // Keep the matching term visible even when a line is unusually long.
      const start = Math.max(0, match.index - 160);
      const end = Math.min(line.length, start + MAX_EXCERPT);
      matches.push({ line: i + 1, excerpt: (start ? "…" : "") + line.slice(start, end) + (end < line.length ? "…" : ""), truncated: start > 0 || end < line.length });
    }
    return { id, label, totalMatches, matches };
  });
  return { lineCount: lines.length, characterCount: text.length, findings };
}

export function buildReviewReport(title: string, screen: DocumentScreen, entries: ReviewEntries): string {
  const lines = [
    "INTEGRA360 — TENDER DOCUMENT REVIEW (DRAFT)",
    "Document / reference: " + (title.trim() || "Not specified"),
    "Method: local keyword screening of supplied text; no generative AI.",
    "Scope: " + screen.characterCount + " characters / " + screen.lineCount + " text lines.",
    "Line numbers refer to the supplied text, not original document pages.",
    "Matches are candidates only. Absence of a match does not establish absence of a requirement.",
    "Check original notice, applicable lots, schedules, annexures, amendments and exact deadlines.",
    "No automatic eligibility or bid/no-bid decision is made.",
  ];
  for (const finding of screen.findings) {
    const entry = entries[finding.id];
    const notes = entry?.notes.trim() || "";
    const status = entry && entry.status !== "unreviewed" && notes ? entry.status : "unreviewed";
    lines.push("", finding.label.toUpperCase(), "Review status: " + REVIEW_STATUS_LABELS[status]);
    lines.push("Reviewer notes / original clause reference: " + (notes || "Not recorded"));
    lines.push("Matching lines: " + finding.totalMatches + " (showing " + finding.matches.length + ")");
    if (!finding.matches.length) lines.push("No keyword match; manual review required.");
    for (const match of finding.matches) lines.push("Text line " + match.line + ": " + match.excerpt);
    if (finding.totalMatches > finding.matches.length) lines.push("Additional matching lines omitted; consult supplied text.");
  }
  lines.push("", "Final decision: To be made by an authorised reviewer.", "Handle this report as potentially confidential business information.");
  return lines.join("\n");
}
