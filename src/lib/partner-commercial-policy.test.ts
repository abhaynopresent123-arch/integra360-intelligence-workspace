import {describe,it,expect} from "vitest";
import {partnerCommercialPreview,parseRupees,formatPaise} from "./partner-commercial-policy";
describe("KnowledgeCore partner commercial preview",()=>{
 it("keeps 15% capital, 15% service profit and cost plus 10% AI distinct",()=>{
  expect(partnerCommercialPreview(100000000n,50000000n,40000000n,200000n)).toEqual({capitalParticipation:15000000n,serviceProfit:10000000n,serviceProfitShare:1500000n,aiCost:200000n,aiMarkup:20000n,aiChargeBeforeTax:220000n});
 });
 it("does not charge a profit share on losses or AI markup on zero usage",()=>{
  const p=partnerCommercialPreview(0n,100n,200n,0n);expect(p.serviceProfit).toBe(-100n);expect(p.serviceProfitShare).toBe(0n);expect(p.aiChargeBeforeTax).toBe(0n);
 });
 it("rounds half up per preview total",()=>{expect(partnerCommercialPreview(10n,10n,0n,5n).aiMarkup).toBe(1n);expect(partnerCommercialPreview(10n,10n,0n,5n).capitalParticipation).toBe(2n);});
 it("rejects invalid monetary inputs",()=>{expect(()=>partnerCommercialPreview(-1n,0n,0n,0n)).toThrow();expect(()=>partnerCommercialPreview(0n,-1n,0n,0n)).toThrow();expect(()=>parseRupees("1.001")).toThrow();expect(()=>parseRupees("-1")).toThrow();expect(parseRupees("12.5")).toBe(1250n);expect(formatPaise(-105n)).toBe("−₹1.05");});
});
