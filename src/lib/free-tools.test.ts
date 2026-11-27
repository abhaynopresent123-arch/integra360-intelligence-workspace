import {describe,it,expect} from "vitest";
import {estimate} from "./free-tools";
describe("local public calculators",()=>{
 it("calculates rectangular concrete volume",()=>expect(estimate("civil",12,3,.35)).toBeCloseTo(12.6));
 it("calculates gross labour cost",()=>expect(estimate("hr",10,500,20)).toBe(100000));
 it("shows negative operating surplus",()=>expect(estimate("finance",100,80,40)).toBe(-20));
 it("rejects negative, infinite and missing dimensions",()=>{expect(()=>estimate("civil",0,1,1)).toThrow();expect(()=>estimate("hr",Infinity,1,1)).toThrow();expect(()=>estimate("finance",-1,1,1)).toThrow();});
});
