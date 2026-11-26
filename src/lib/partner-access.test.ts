import {describe,it,expect} from "vitest";
import {allowed,anyScope} from "./partner-access";
describe("partner permissions",()=>{
 it("denies by default",()=>{expect(allowed([],"hr_records","view")).toBe(false);expect(anyScope([],"hr_records","view")).toBe(false);});
 it("applies company-wide grant across project scopes",()=>{
  const g=[{tool:"hr_records",action:"view",project_id:null}];
  expect(allowed(g,"hr_records","view","p1")).toBe(true);
  expect(allowed(g,"finance_records","view","p1")).toBe(false);
  expect(allowed(g,"hr_records","edit","p1")).toBe(false);
 });
 it("does not expand a project grant to other records",()=>{
  const g=[{tool:"hr_records",action:"edit",project_id:"p1"}];
  expect(allowed(g,"hr_records","edit","p1")).toBe(true);
  expect(allowed(g,"hr_records","edit","p2")).toBe(false);
  expect(allowed(g,"hr_records","edit",null)).toBe(false);
  expect(anyScope(g,"hr_records","edit")).toBe(true);
 });
});
