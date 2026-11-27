import {describe,it,expect} from "vitest";
import {pageExcerpts,validPdfHeader} from "./tender-pdf";
describe("PDF screening evidence",()=>{
 it("recognizes PDF headers without trusting filename",()=>{expect(validPdfHeader(new TextEncoder().encode("%PDF-1.7"))).toBe(true);expect(validPdfHeader(new TextEncoder().encode("not a pdf"))).toBe(false);});
 it("keeps source page references and missing categories",()=>{const rows=pageExcerpts([{page:2,text:"Annual turnover required."},{page:5,text:"Submission deadline."}]);expect(rows.find(r=>r.label==="Turnover")?.excerpts).toEqual([{page:2,text:"Annual turnover required."}]);expect(rows.find(r=>r.label==="Deadline")?.excerpts[0]?.page).toBe(5);expect(rows.find(r=>r.label==="Experience")?.excerpts).toEqual([]);});
});
