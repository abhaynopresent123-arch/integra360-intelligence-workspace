import {describe,it,expect} from "vitest";
import {quote,progress,payroll,cashflow,validNumber} from "./operating-tools";
describe("operating tools",()=>{
 it("quotes using supplied markup and tax only",()=>{expect(quote(2,100,10,18)).toEqual({cost:200,net:220,taxAmount:39.6,total:259.6});expect(quote(0,100,0,0)).toBeNull();});
 it("shows physical variance without hiding overruns",()=>{expect(progress(40,30,100)).toEqual({plannedPercent:40,actualPercent:30,variance:-10,remaining:70});expect(progress(100,110,100)?.actualPercent).toBe(110);});
 it("prorates basic pay; user supplies allowances/deductions",()=>{expect(payroll(26,13,26000,1000,500)).toEqual({earned:13000,gross:14000,net:13500});expect(payroll(26,27,26000,0,0)).toBeNull();});
 it("flags cash reserve shortfalls",()=>expect(cashflow(1000,500,1300,400)).toEqual({closing:200,netMovement:-800,reserveGap:200}));
 it("rejects empty or exponential input",()=>{expect(validNumber("")).toBe(false);expect(validNumber("1e3")).toBe(false);});
});
