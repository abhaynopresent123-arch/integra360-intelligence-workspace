import {describe,expect,it} from "vitest";
import {AiInput} from "./ai-input";
describe("AI input",()=>{
 it("permits the four configured assistant types",()=>{
  for(const feature of ["engineering","hr_basic","legal_readonly","finance"])expect(AiInput.safeParse({feature,prompt:"Explain a basic business concept"}).success).toBe(true);
 });
 it("rejects unsupported assistants and empty prompts",()=>{
  expect(AiInput.safeParse({feature:"unknown",prompt:"Explain payroll"}).success).toBe(false);
  expect(AiInput.safeParse({feature:"hr_basic",prompt:"  "}).success).toBe(false);
 });
 it("bounds UTF-8 input size",()=>{
  expect(AiInput.safeParse({feature:"hr_basic",prompt:"a".repeat(1801)}).success).toBe(false);
  expect(AiInput.safeParse({feature:"hr_basic",prompt:"🙂".repeat(500)}).success).toBe(false);
 });
});
