import {describe,it,expect} from "vitest";
import {ContentPlan,monthlyTotals,canPlan,type ContentItem} from "./marketing-plan";
const row:ContentItem={id:"a",date:"2026-12-01",platform:"Instagram",topic:"Tender checklist",caption:"Review official source",status:"draft",budgetMinor:150000,reportedSpendMinor:0,leads:0,qualifiedLeads:0};
describe("marketing plan",()=>{
 it("enforces total monthly planned ceiling across platforms",()=>{
  expect(canPlan([row],{...row,id:"b",budgetMinor:50000,platform:"Facebook"})).toBe(true);
  expect(canPlan([row],{...row,id:"b",budgetMinor:50001})).toBe(false);
  expect(canPlan([row],{...row,id:"b",budgetMinor:200000,date:"2027-01-01"})).toBe(true);
 });
 it("counts replacement not duplicate when editing",()=>expect(canPlan([row],{...row,budgetMinor:200000})).toBe(true));
 it("flags reported overspend without hiding actual values",()=>expect(monthlyTotals([{...row,reportedSpendMinor:220000,leads:8,qualifiedLeads:3}],"2026-12")).toMatchObject({remaining:50000,overspend:20000,leads:8,qualified:3}));
 it("rejects impossible dates and counts",()=>{expect(ContentPlan.safeParse({...row,date:"2026-02-30"}).success).toBe(false);expect(ContentPlan.safeParse({...row,qualifiedLeads:2}).success).toBe(false);});
});
