import { describe, expect, it } from "vitest";
import { allocateBilling, markupPaise } from "./usage-billing";

describe("usage-based cost recovery", () => {
  it("adds ten percent to cost, before tax", () => {
    const result = allocateBilling([{payerId:"a",directPaise:10000n}],2000n);
    expect(result.lines).toEqual([{payerId:"a",directPaise:10000n,sharedPaise:2000n,costPaise:12000n,markupPaise:1200n,beforeTaxPaise:13200n}]);
  });
  it("distributes approved overhead proportional to verified direct cost", () => {
    const result = allocateBilling([{payerId:"a",directPaise:300n},{payerId:"b",directPaise:700n}],100n);
    expect(result.lines.map(r=>r.sharedPaise)).toEqual([30n,70n]);
    expect(result.unallocatedSharedPaise).toBe(0n);
  });
  it("assigns rounding residuals deterministically without charging idle users", () => {
    const result = allocateBilling([{payerId:"b",directPaise:1n},{payerId:"idle",directPaise:0n},{payerId:"a",directPaise:1n}],1n);
    expect(result.lines.map(r=>r.sharedPaise)).toEqual([0n,0n,1n]);
    expect(result.lines.find(r=>r.payerId==="idle")?.beforeTaxPaise).toBe(0n);
  });
  it("retains overhead with Integra360 if no usage occurs", () => {
    expect(allocateBilling([],123n)).toEqual({lines:[],unallocatedSharedPaise:123n});
    const result=allocateBilling([{payerId:"idle",directPaise:0n}],123n);
    expect(result.lines[0]?.beforeTaxPaise).toBe(0n);
    expect(result.unallocatedSharedPaise).toBe(123n);
  });
  it("rounds markup once per payer period, half up", () => {
    expect(markupPaise(4n)).toBe(0n);
    expect(markupPaise(5n)).toBe(1n);
    expect(markupPaise(15n)).toBe(2n);
  });
  it("handles amounts larger than JS safe integers exactly", () => {
    const n=900719925474099300n;
    expect(markupPaise(n)).toBe(90071992547409930n);
  });
  it("rejects negative amounts and repeated or empty payer IDs", () => {
    expect(()=>allocateBilling([], -1n)).toThrow();
    expect(()=>allocateBilling([{payerId:"a",directPaise:-1n}],0n)).toThrow();
    expect(()=>allocateBilling([{payerId:"a",directPaise:1n},{payerId:"a",directPaise:2n}],0n)).toThrow();
    expect(()=>allocateBilling([{payerId:"",directPaise:1n}],0n)).toThrow();
  });
  it("conserves the shared cost pool across many allocations", () => {
    for (let p=0n;p<100n;p++) {
      const r=allocateBilling([{payerId:"a",directPaise:7n},{payerId:"b",directPaise:31n},{payerId:"c",directPaise:13n}],p);
      expect(r.lines.reduce((s,x)=>s+x.sharedPaise,0n)).toBe(p);
    }
  });
});
