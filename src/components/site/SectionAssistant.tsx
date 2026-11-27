import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {Button} from "@/components/ui/button";
export const SECTION_GUIDANCE={
 civil:{label:"Civil engineering",items:[["How do I plan a tender?","Start with scope, eligibility, BOQ, deadlines, bid security and working capital. Verify all requirements in the original documents."],["How do I estimate quantities?","Record dimensions, units, deductions, wastage and assumptions. Use the free rectangular concrete calculator for a preliminary estimate."]]},
 hr:{label:"HR & manpower",items:[["How do I plan manpower?","Identify trades, headcount, location, shift pattern, wages, duration, accommodation and safety requirements."],["How do I prepare payroll?","Collect attendance, payable days, wage components and lawful deductions; confirm local requirements with a qualified adviser."]]},
 legal:{label:"Legal & contracts",items:[["What should I review in a contract?","Identify parties, scope, payment, acceptance, variations, liability, termination and dispute clauses. Obtain qualified legal review."],["What should I prepare for a legal enquiry?","Describe the jurisdiction, issue, key dates and desired outcome. Do not share confidential records in public forms."]]},
 finance:{label:"Finance & accounts",items:[["How do I estimate project cost?","Separate labour, materials, equipment, overhead, finance costs, taxes and contingency. Check cash timing."],["How do I plan cash flow?","List expected receipts, payment dates, payroll, suppliers and reserves. Compare scenarios before committing funds."]]},
 ai:{label:"AI & automation",items:[["Where should I use AI?","Start with repetitive low-risk tasks, verified source data, a human review step and a measurable benefit."],["How is AI spending controlled?","AI access is currently closed to public users. Founder requests require explicit budget and authorization checks."]]},
 academy:{label:"Training & learning",items:[["How can I learn tendering?","Practice reading scope, eligibility and bid checklists using official notices. Ask for a workshop suited to your experience."],["How do I choose a training programme?","Identify the skill, current level, learning objective and practical task you want to complete."]]},
} as const;
export type GuideSection=keyof typeof SECTION_GUIDANCE;
export function SectionAssistant({section}:{section:GuideSection}){
 const g=SECTION_GUIDANCE[section];const [selected,setSelected]=useState<number|null>(null);
 const item=selected===null?undefined:g.items[selected];
 return <section className="mt-6 space-y-3 rounded-xl border border-border bg-card p-4"><h2 className="font-display text-2xl">{g.label} assistant</h2><p className="text-xs text-muted-foreground">Free guided help · Prewritten answers, not live AI. AI chat is not yet available to the public.</p><div className="space-y-2">{g.items.map(([q],i)=><Button key={q} className="h-auto w-full whitespace-normal text-left justify-start" variant="outline" onClick={()=>setSelected(i)}>{q}</Button>)}</div>{item&&<div aria-live="polite" className="rounded border border-border p-3 space-y-2"><p className="text-sm font-semibold">{item[0]}</p><p className="text-sm">{item[1]}</p></div>}<Link to="/contact" search={{division:section}} className="text-primary text-sm underline">Ask for professional support</Link></section>;
}
