import {describe,it,expect} from "vitest";
import {prepareWorkDraft,prepareAssistantPrompt,WORKFLOWS} from "./business-workflow";
const sample={workflow:"construction",title:"Programme",scope:"Hypothetical 60 metre work package.",reference:"Synthetic reference",reviewed:true};
describe("business work draft",()=>{
 it("creates a draft for each department without external action",()=>{for(const w of WORKFLOWS){const d=prepareWorkDraft({...sample,workflow:w.id});expect(d.department).toBe(w.department);expect(d.description).toContain("not AI-generated");expect(d.description).toContain("No external action authorized");expect(d).not.toHaveProperty("status");}});
 it("requires reviewed scope and rejects unknown fields or workflow",()=>{expect(()=>prepareWorkDraft({...sample,reviewed:false})).toThrow();expect(()=>prepareWorkDraft({...sample,workflow:"unknown"})).toThrow();expect(()=>prepareWorkDraft({...sample,status:"approved"})).toThrow();});
 it("prepares an advisory prompt and detects byte limits",()=>{expect(prepareAssistantPrompt(sample).withinLimit).toBe(true);expect(prepareAssistantPrompt({...sample,scope:"अ".repeat(1000)}).withinLimit).toBe(false);});
});
