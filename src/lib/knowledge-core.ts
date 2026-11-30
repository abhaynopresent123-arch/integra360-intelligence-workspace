import { z } from "zod";
export const knowledgeWings=["engineering","hr","legal","finance","tenders","operations"] as const;
export const wingLabels:Record<typeof knowledgeWings[number],string>={engineering:"Civil & engineering",hr:"HR & manpower",legal:"Legal & compliance",finance:"Finance & accounts",tenders:"Tender intelligence",operations:"Business operations"};
export const KnowledgeInput=z.object({
 title:z.string().trim().min(1).max(160),
 wing:z.enum(knowledgeWings),
 source:z.string().trim().min(1).max(240),
 summary:z.string().trim().min(1).max(4000),
 limitation:z.string().trim().min(1).max(1000),
}).strict();
export type KnowledgeInput=z.infer<typeof KnowledgeInput>;
export type KnowledgeEntry=KnowledgeInput&{id:string;status:"draft"|"approved"|"withdrawn"};
export const emptyKnowledge=():KnowledgeInput=>({title:"",wing:"engineering",source:"",summary:"",limitation:""});
export function makeDraft(input:unknown,id:string):KnowledgeEntry{return {...KnowledgeInput.parse(input),id,status:"draft"};}
export function approve(entry:KnowledgeEntry,checks:{rights:boolean;sanitized:boolean;accurate:boolean}):KnowledgeEntry{
 if(entry.status!=="draft"||!checks.rights||!checks.sanitized||!checks.accurate)throw new Error("Complete all review checks for a draft.");
 return {...entry,status:"approved"};
}
export function approvedMatches(entries:KnowledgeEntry[],query:string,wing:string=""){
 const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 return entries.filter(e=>e.status==="approved"&&(!wing||e.wing===wing)&&words.every(w=>[e.title,e.summary,e.source,e.limitation,wingLabels[e.wing]].join(" ").toLowerCase().includes(w)));
}
export function exportKnowledge(entries:KnowledgeEntry[]){
 return JSON.stringify({version:1,entries:entries.filter(e=>e.status==="approved").map(({title,wing,source,summary,limitation})=>({title,wing,source,summary,limitation}))},null,2);
}
export function importKnowledge(text:string,makeId:()=>string):KnowledgeEntry[]{
 if(new TextEncoder().encode(text).length>500000)throw new Error("File too large.");
 const parsed=z.object({version:z.literal(1),entries:z.array(KnowledgeInput).max(100)}).strict().parse(JSON.parse(text));
 return parsed.entries.map(e=>makeDraft(e,makeId()));
}
export function referenceBrief(entries:KnowledgeEntry[],ids:string[],purpose:string){
 const selected=entries.filter(e=>e.status==="approved"&&ids.includes(e.id));
 if(!selected.length||!purpose.trim())return "";
 return ["REVIEW BRIEF — not AI-generated",purpose.trim(),"Approved reference notes (verify applicability before use):",...selected.map((e,i)=>`[${i+1}] ${e.title}\nSource: ${e.source}\nGuidance: ${e.summary}\nLimitations: ${e.limitation}`),"Human review required before issuing any advice or document."].join("\n\n");
}
