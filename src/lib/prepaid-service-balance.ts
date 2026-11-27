/**
 * Pure state machine for a SINGLE payer and billing period.
 * NOT a real wallet, payment API, database ledger or authorization boundary.
 * Persist transitions atomically in a trusted server transaction before use.
 * All monetary amounts are integer INR paise. No provider calls.
 */
import { markupPaise } from "./usage-billing";
type Hold = Readonly<{
  requestId: string;
  maximumPaise: bigint;
  status: "held" | "settled" | "released";
  chargedPaise: bigint;
}>;
type Credit = Readonly<{ receiptId: string; paise: bigint }>;
export type PrepaidState = Readonly<{
  payerId: string;
  periodId: string;
  periodLimitPaise: bigint;
  credits: readonly Credit[];
  holds: readonly Hold[];
}>;
function money(n: bigint): bigint {
  if (typeof n !== "bigint" || n < 0n) throw new Error("Invalid amount");
  return n;
}
function id(value: string): string {
  if (typeof value !== "string" || !value.trim() || value.trim() !== value)
    throw new Error("Invalid identifier");
  return value;
}
export function createPrepaidState(payerId:string,periodId:string,periodLimitPaise:bigint): PrepaidState {
  return {payerId:id(payerId),periodId:id(periodId),periodLimitPaise:money(periodLimitPaise),credits:[],holds:[]};
}
export function chargeEstimate(costPaise:bigint, taxPaise:bigint):bigint {
  return money(costPaise) + markupPaise(costPaise) + money(taxPaise);
}
export function creditSummary(s:PrepaidState) {
  const creditedPaise=s.credits.reduce((a,b)=>a+b.paise,0n);
  const heldPaise=s.holds.filter(h=>h.status==="held").reduce((a,b)=>a+b.maximumPaise,0n);
  const spentPaise=s.holds.reduce((a,b)=>a+b.chargedPaise,0n);
  return {creditedPaise,heldPaise,spentPaise,
    balancePaise:creditedPaise-spentPaise,
    availablePaise:creditedPaise-spentPaise-heldPaise,
    remainingLimitPaise:s.periodLimitPaise-spentPaise-heldPaise};
}
// Caller must independently verify settled gateway receipt, currency, payer and amount.
export function recordVerifiedCredit(s:PrepaidState,receiptId:string,paise:bigint):PrepaidState {
  id(receiptId); money(paise);
  if(paise===0n) throw new Error("Credit must be positive");
  const existing=s.credits.find(c=>c.receiptId===receiptId);
  if(existing) {
    if(existing.paise!==paise) throw new Error("Conflicting receipt replay");
    return s;
  }
  return {...s,credits:[...s.credits,{receiptId,paise}]};
}
// maxChargePaise must include markup, disclosed taxes and any authorized overhead.
export function reserveCharge(s:PrepaidState,requestId:string,maxChargePaise:bigint):PrepaidState {
  id(requestId); money(maxChargePaise);
  if(maxChargePaise===0n) throw new Error("Use free service path for zero-cost request");
  const existing=s.holds.find(h=>h.requestId===requestId);
  if(existing) {
    if(existing.maximumPaise!==maxChargePaise || existing.status!=="held") throw new Error("Conflicting or completed request");
    return s;
  }
  const summary=creditSummary(s);
  if(maxChargePaise>summary.availablePaise) throw new Error("Insufficient credit");
  if(maxChargePaise>summary.remainingLimitPaise) throw new Error("Spending limit exceeded");
  return {...s,holds:[...s.holds,{requestId,maximumPaise:maxChargePaise,status:"held",chargedPaise:0n}]};
}
// Trusted caller supplies reconciled total, not user-provided tokens or money.
// Period-level rounding and shared overhead reconciliation are separate steps.
export function settleCharge(s:PrepaidState,requestId:string,actualChargePaise:bigint):PrepaidState {
  id(requestId); money(actualChargePaise);
  const h=s.holds.find(h=>h.requestId===requestId);
  if(!h) throw new Error("Reservation required");
  if(h.status==="settled") {
    if(h.chargedPaise!==actualChargePaise) throw new Error("Conflicting settlement replay");
    return s;
  }
  if(h.status!=="held") throw new Error("Reservation already released");
  if(actualChargePaise>h.maximumPaise) throw new Error("Charge exceeds authorization; reconcile manually");
  return {...s,holds:s.holds.map(x=>x.requestId===requestId
    ? {...x,status:"settled",chargedPaise:actualChargePaise}:x)};
}
// Only release after confirmed no-charge/cancellation, not an ambiguous timeout.
export function releaseCharge(s:PrepaidState,requestId:string):PrepaidState {
  id(requestId);
  const h=s.holds.find(h=>h.requestId===requestId);
  if(!h) throw new Error("Reservation required");
  if(h.status==="released") return s;
  if(h.status!=="held") throw new Error("Settled charge requires audited credit/refund");
  return {...s,holds:s.holds.map(x=>x.requestId===requestId ? {...x,status:"released"}:x)};
}
