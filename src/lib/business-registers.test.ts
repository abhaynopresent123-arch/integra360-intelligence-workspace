import { describe, expect, it } from "vitest";
import { blankRow, dailyHours, emptyBook, parseBackup, payrollAmounts, registerCsv, registerMetrics, timeline, validDate, validateRow } from "./business-registers";

const schedule = { ...blankRow("schedule"), project:"HRT", activity:"Invert", start:"2026-11-17",end:"2026-11-18", unit:"m", planned:"60", actual:"50" };
const daily = { ...blankRow("daily"), project:"HRT", date:"2026-11-17", activity:"Invert", unit:"m", planned:"30",actual:"25",hours:"12",handover:"0.5",otherStop:"1" };
const finance = { ...blankRow("finance"), project:"Example",reference:"R1",due:"2026-12-01",expected:"1000",paid:"2026-12-02",actual:"900" };
const payroll = { ...blankRow("payroll"), employee:"E01",project:"Example",period:"2026-11-01",days:"20",rate:"500",otHours:"4",otRate:"100",allowances:"200",pf:"300",esi:"50",other:"150",employerPf:"300",employerOther:"50" };
const legal = { ...blankRow("legal"), project:"Example",reference:"C1",obligation:"Review renewal",due:"2026-11-01",owner:"Admin" };
const academy = { ...blankRow("academy"), topic:"Concrete",date:"2026-12-01",audience:"Engineers",objective:"Explain mix design" };

describe("business registers", () => {
  it("validates dates, sequence and shift stoppages", () => {
    expect(validDate("2026-02-30")).toBe(false);
    expect(validDate("2028-02-29")).toBe(true);
    expect(validateRow("schedule",schedule)).toEqual(schedule);
    expect(()=>validateRow("schedule",{...schedule,end:"2026-11-16"})).toThrow();
    expect(dailyHours(validateRow("daily",daily))).toBe(10.5);
    expect(()=>validateRow("daily",{...daily,otherStop:"12"})).toThrow();
  });
  it("groups production by project, activity and unit and creates inclusive Gantt bars", () => {
    const metrics=registerMetrics("schedule",[schedule,{...schedule,unit:"m3"}],"2026-11-25");
    expect(metrics.filter(m=>m.label.includes("actual / planned"))).toHaveLength(2);
    expect(metrics.find(m=>m.label.includes("Past planned"))?.value).toBe("2");
    expect(timeline([schedule])).toMatchObject([{left:0,width:100}]);
    expect(timeline([])).toEqual([]);
  });
  it("separates expected and actual cash by currency", () => {
    const rows=[validateRow("finance",finance),validateRow("finance",{...finance,reference:"P1",type:"Payment",actual:"100",expected:"200"}),validateRow("finance",{...finance,currency:"USD"})];
    const metrics=registerMetrics("finance",rows,"2026-11-25");
    expect(metrics.find(m=>m.label==="INR — actual receipts / payments / net")?.value).toBe("900 / 100 / 800");
    expect(metrics.some(m=>m.label.startsWith("USD —"))).toBe(true);
    expect(()=>validateRow("finance",{...finance,paid:""})).toThrow();
  });
  it("calculates wages without deducting employer contributions from net pay", () => {
    expect(payrollAmounts(validateRow("payroll",payroll))).toEqual({gross:10600,deductions:500,net:10100,employerCost:10950});
    expect(()=>validateRow("payroll",{...payroll,pf:"999999"})).toThrow();
  });
  it("requires closure evidence and marketing approval references", () => {
    expect(()=>validateRow("legal",{...legal,status:"Completed"})).toThrow();
    expect(registerMetrics("legal",[validateRow("legal",legal)],"2026-11-25").find(m=>m.label==="Overdue open obligations")?.value).toBe("1");
    expect(()=>validateRow("academy",{...academy,status:"Approved"})).toThrow();
    expect(()=>validateRow("academy",{...academy,status:"Published",source:"Reviewed"})).toThrow();
  });
  it("round-trips validated backups, rejects cross-org backups and neutralises CSV formulas", () => {
    const book=emptyBook();book.schedule=[schedule];book.daily=[daily];book.finance=[finance];book.payroll=[payroll];book.legal=[legal];book.academy=[academy];
    const text=JSON.stringify({version:1,organizationId:"org-a",registers:book});
    expect(parseBackup(text,"org-a")).toEqual(book);
    expect(()=>parseBackup(text,"org-b")).toThrow();
    expect(()=>parseBackup(JSON.stringify({version:1,organizationId:"org-a",registers:{...book,payroll:[payroll,payroll]}}),"org-a")).toThrow(/duplicate/i);
    expect(()=>parseBackup(JSON.stringify({version:1,organizationId:"org-a",registers:{...book,daily:[{...daily,actual:"bad"}]}}),"org-a")).toThrow();
    expect(registerCsv("academy",[{...academy,topic:"=1+1"}])).toContain('"\'=1+1"');
    expect(registerCsv("payroll",[payroll])).toContain('"10100"');
  });
});
