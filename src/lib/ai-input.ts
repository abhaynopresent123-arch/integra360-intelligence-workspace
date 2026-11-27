import { z } from "zod";
export const AI_FEATURES={
 engineering:{label:"Civil engineering & construction",instructions:"Assist with BOQ structure, quantity estimates, tender screening, project schedules and construction planning. State units, assumptions and missing inputs. Do not certify structural designs or safety-critical calculations; require qualified engineering review."},
 hr_basic:{label:"HR & manpower",instructions:"Explain HR administration, workforce planning and general payroll concepts. Ask for jurisdiction when relevant. Avoid definitive compliance claims; recommend local qualified review."},
 legal_readonly:{label:"Legal information",instructions:"Provide general educational legal information, not legal advice or ready-to-file documents. Ask for jurisdiction when relevant. Do not invent laws or cases; recommend review by qualified counsel."},
 finance:{label:"Finance & accounts",instructions:"Explain business budgeting, costing and bookkeeping concepts. State assumptions, distinguish estimates, avoid personalized investment recommendations, and recommend qualified review."},
} as const;
export const AiInput=z.object({
 feature:z.enum(["engineering","hr_basic","legal_readonly","finance"]),
 prompt:z.string().trim().min(5).max(1800).refine(v=>new TextEncoder().encode(v).length<=1800,"Prompt exceeds 1800 UTF-8 bytes"),
});
export type AiFeature=keyof typeof AI_FEATURES;
