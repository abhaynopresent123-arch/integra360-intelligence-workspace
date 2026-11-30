import { describe, expect, it } from "vitest";
import { createPrepaidState, creditSummary, recordVerifiedCredit, reserveCharge, settleCharge, releaseCharge, chargeEstimate } from "./prepaid-service-balance";
const funded=()=>recordVerifiedCredit(createPrepaidState("payer","2026-12",8000n),"receipt",10000n);
describe("prepaid service credit preview",()=>{
 it("adds markup and tax to authorized estimate",()=>expect(chargeEstimate(1000n,50n)).toBe(1150n));
 it("credits settled receipts idempotently",()=>{
  const s=funded();
  expect(recordVerifiedCredit(s,"receipt",10000n)).toBe(s);
  expect(()=>recordVerifiedCredit(s,"receipt",10001n)).toThrow();
 });
 it("blocks a request without funds",()=>{
  expect(()=>reserveCharge(createPrepaidState("payer","month",100n),"request",1n)).toThrow("Insufficient credit");
 });
 it("reserves and settles actual charge releasing the unused amount",()=>{
  const s=reserveCharge(funded(),"r",3000n);
  expect(creditSummary(s).availablePaise).toBe(7000n);
  const done=settleCharge(s,"r",2200n);
  expect(creditSummary(done)).toMatchObject({balancePaise:7800n,availablePaise:7800n,heldPaise:0n,spentPaise:2200n,remainingLimitPaise:5800n});
  expect(settleCharge(done,"r",2200n)).toBe(done);
  expect(()=>settleCharge(done,"r",2201n)).toThrow();
 });
 it("enforces period cap across multiple outstanding requests",()=>{
  const s=reserveCharge(funded(),"a",6000n);
  expect(()=>reserveCharge(s,"b",2100n)).toThrow("Spending limit");
  expect(creditSummary(reserveCharge(s,"b",2000n)).remainingLimitPaise).toBe(0n);
 });
 it("does not reserve twice or reopen completed requests",()=>{
  const s=reserveCharge(funded(),"a",1000n);
  expect(reserveCharge(s,"a",1000n)).toBe(s);
  expect(()=>reserveCharge(s,"a",1001n)).toThrow();
  expect(()=>reserveCharge(settleCharge(s,"a",1000n),"a",1000n)).toThrow();
 });
 it("rejects settlement above consented maximum and without a hold",()=>{
  expect(()=>settleCharge(funded(),"missing",10n)).toThrow();
  const s=reserveCharge(funded(),"r",1000n);
  expect(()=>settleCharge(s,"r",1001n)).toThrow();
  expect(creditSummary(s).heldPaise).toBe(1000n);
 });
 it("releases confirmed cancellations without billing",()=>{
  const s=releaseCharge(reserveCharge(funded(),"r",1000n),"r");
  expect(creditSummary(s).availablePaise).toBe(10000n);
  expect(releaseCharge(s,"r")).toBe(s);
  expect(()=>settleCharge(s,"r",0n)).toThrow();
  expect(()=>releaseCharge(settleCharge(reserveCharge(funded(),"a",100n),"a",50n),"a")).toThrow();
 });
 it("rejects negative amounts, invalid identifiers and zero recharge",()=>{
  expect(()=>createPrepaidState("","month",0n)).toThrow();
  expect(()=>createPrepaidState("payer","month",-1n)).toThrow();
  expect(()=>recordVerifiedCredit(funded(),"x",0n)).toThrow();
  expect(()=>reserveCharge(funded(),"x",-1n)).toThrow();
  expect(()=>settleCharge(reserveCharge(funded(),"x",100n),"x",-1n)).toThrow();
 });
});
