import {describe,it,expect} from "vitest";
import {makeDraft,approve,approvedMatches,exportKnowledge,importKnowledge,referenceBrief} from "./knowledge-core";
const input={title:"Site checklist",wing:"engineering",source:"Original general checklist",summary:"Review inspection evidence",limitation:"Check contract requirements"} as const;
const checks={rights:true,sanitized:true,accurate:true};
describe("KnowledgeCore local review",()=>{
 it("requires all review checks and a draft",()=>{const d=makeDraft(input,"1");expect(()=>approve(d,{...checks,rights:false})).toThrow();expect(()=>approve({...d,status:"withdrawn"},checks)).toThrow();expect(approve(d,checks).status).toBe("approved");});
 it("searches approved entries only and respects wing",()=>{const d=makeDraft(input,"1"),a=approve(makeDraft(input,"2"),checks);expect(approvedMatches([d,a,{...a,id:"3",status:"withdrawn"}],"inspection evidence","engineering").map(e=>e.id)).toEqual(["2"]);expect(approvedMatches([a],"inspection","hr")).toEqual([]);});
 it("exports only approved entries and imports all as drafts",()=>{const d=makeDraft(input,"1"),a=approve(makeDraft(input,"2"),checks);expect(importKnowledge(exportKnowledge([d,a]),()=>"3")).toEqual([makeDraft(input,"3")]);});
 it("rejects malformed files, forged approval and blank source",()=>{expect(()=>importKnowledge('{"version":1,"entries":[{"status":"approved"}]}',()=>"1")).toThrow();expect(()=>makeDraft({...input,source:" "},"1")).toThrow();expect(()=>importKnowledge("x".repeat(500001),()=>"1")).toThrow();});
 it("excludes draft and withdrawn references from briefs",()=>{const d=makeDraft(input,"draft"),a=approve(makeDraft(input,"approved"),checks);expect(referenceBrief([d],"draft".split(","),"Prepare note")).toBe("");expect(referenceBrief([a,d],["approved","draft"],"Prepare note")).toContain("Source: Original general checklist");expect(referenceBrief([{...a,status:"withdrawn"}],["approved"],"Prepare note")).toBe("");});
});
