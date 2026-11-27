import {describe,it,expect} from "vitest";
import {normalizeCapability,newReview,reviewOutcome,screenText,bidEstimate,calendarReminder} from "./tender-qualification";
describe("tender qualification",()=>{
 it("never infers unknown capability",()=>{expect(normalizeCapability({turnover:123}).turnover).toBe("");expect(normalizeCapability({equipment:"Crane"}).equipment).toBe("Crane");});
 it("requires evidence even when all boxes are marked met",()=>{const rows=newReview();expect(reviewOutcome(rows)).toContain("Incomplete");const met=rows.map(r=>({...r,status:"verified_met" as const}));expect(reviewOutcome(met)).toContain("Incomplete");expect(reviewOutcome(met.map(r=>({...r,evidence:"Reviewed source"})))).toContain("authorized review");expect(reviewOutcome([{requirement:"A",status:"verified_not_met",evidence:"No"}])).toContain("Unmet");});
 it("finds excerpts but does not invent missing evidence",()=>{const result=screenText("Minimum annual turnover is 10 million.\nSubmit before deadline.");expect(result.find(x=>x.label==="Turnover")?.excerpts).toHaveLength(1);expect(result.find(x=>x.label==="Experience")?.excerpts).toEqual([]);});
 it("calculates sequential overhead, contingency and markup",()=>{expect(bidEstimate([{quantity:2,rate:100}],10,10,10)?.price).toBeCloseTo(266.2);expect(bidEstimate([{quantity:-1,rate:100}],0,0,0)).toBeNull();});
 it("exports a future UTC deadline without accepting invalid dates",()=>{const now=new Date("2026-11-27T00:00:00Z");const ics=calendarReminder("abc","Tender deadline","2026-12-01T11:30:00Z",now);expect(ics).toContain("DTSTART:20261201T113000Z");expect(ics).toContain("TRIGGER:-P1D");expect(calendarReminder("abc","Tender","bad",now)).toBeNull();});
});
