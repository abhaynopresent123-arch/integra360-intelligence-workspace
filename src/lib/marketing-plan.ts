import {z} from "zod";
export const PLATFORMS=["Facebook","Instagram","LinkedIn","YouTube"] as const;
export const MONTHLY_AD_CAP=200000; // paise
export const ContentPlan=z.object({date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v),platform:z.enum(PLATFORMS),topic:z.string().trim().min(1).max(180),caption:z.string().trim().max(4000),status:z.enum(["draft","reviewed","published_manually"]),budgetMinor:z.number().int().min(0).max(MONTHLY_AD_CAP),reportedSpendMinor:z.number().int().min(0).max(100000000),leads:z.number().int().min(0).max(1000000),qualifiedLeads:z.number().int().min(0).max(1000000)}).refine(v=>v.qualifiedLeads<=v.leads,"Qualified leads cannot exceed total leads");
export type ContentItem=z.infer<typeof ContentPlan>&{id:string};
export function monthlyTotals(items:readonly ContentItem[],month:string){
 const rows=items.filter(i=>i.date.slice(0,7)===month);
 const budget=rows.reduce((s,i)=>s+i.budgetMinor,0),spend=rows.reduce((s,i)=>s+i.reportedSpendMinor,0),leads=rows.reduce((s,i)=>s+i.leads,0),qualified=rows.reduce((s,i)=>s+i.qualifiedLeads,0);
 return {budget,spend,leads,qualified,remaining:MONTHLY_AD_CAP-budget,overspend:Math.max(0,spend-MONTHLY_AD_CAP)};
}
export function canPlan(items:readonly ContentItem[],item:ContentItem){
 return monthlyTotals([...items.filter(i=>i.id!==item.id),item],item.date.slice(0,7)).budget<=MONTHLY_AD_CAP;
}
export const CONTENT_IDEAS=[
 {topic:"How to assess a civil construction tender",script:"Hook: Before bidding, check whether your company qualifies. Explain comparable work experience, turnover, bid security, deadlines and cash flow. End: Verify the official notice and amendments before bidding."},
 {topic:"Manpower planning for project sites",script:"Hook: A headcount alone is not a manpower plan. Explain trades, shifts, skills, availability and safety induction. End: Confirm requirements with the site manager and applicable rules."},
 {topic:"Understanding a BOQ",script:"Hook: A BOQ helps translate work scope into quantities. Explain units, quantity, rate and amount. End: Cross-check drawings and site conditions before pricing."},
 {topic:"Contract review basics",script:"Hook: Read more than the contract price. Explain scope, payment terms, variation rules and dispute clauses. End: Seek qualified local legal review."},
 {topic:"Cost versus profit in business",script:"Hook: Revenue is not profit. Explain direct cost, allocated overhead and markup with a hypothetical example. End: Keep tax and fees separate and consult your accountant."},
 {topic:"Using AI responsibly in business",script:"Hook: AI can accelerate drafts, not replace accountability. Explain verifying results, protecting confidential data and human sign-off. End: Review before sharing."},
] as const;
