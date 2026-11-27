import {useState} from "react";
import {useQueryClient} from "@tanstack/react-query";
import {Button} from "@/components/ui/button";
import {supabase} from "@/integrations/supabase/client";
import {useWorkspace} from "@/lib/workspace";
import {quote,progress,payroll,cashflow,validNumber} from "@/lib/operating-tools";
import type {TaskDepartment} from "@/lib/business-tasks";
const modes={
 crm:{label:"Customer quotation",department:"customer_service",fields:["Quantity","Unit rate","Markup %","Tax %"]},
 project:{label:"Project progress",department:"engineering",fields:["Planned quantity","Actual quantity","Contract target"]},
 hr:{label:"Attendance & wage estimate",department:"hr",fields:["Scheduled days","Payable days","Full-period basic pay","Earned allowances","Verified deductions"]},
 finance:{label:"Cash-flow forecast",department:"finance",fields:["Opening cash","Expected receipts","Expected payments","Minimum reserve"]},
 marketing:{label:"Marketing content brief",department:"marketing",fields:[]}
} as const;
type Mode=keyof typeof modes;
export function OperatingTools(){
 const ws=useWorkspace(),qc=useQueryClient(),[mode,setMode]=useState<Mode>("crm"),[values,setValues]=useState<string[]>([]),[reference,setReference]=useState(""),[title,setTitle]=useState(""),[currency,setCurrency]=useState("INR"),[unit,setUnit]=useState("m³"),[notes,setNotes]=useState(""),[due,setDue]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const m=modes[mode],money=mode==="crm"||mode==="hr"||mode==="finance";
 const valid=m.fields.every((_,i)=>validNumber(values[i]??""))&&(!money||/^[A-Z]{3}$/.test(currency));
 const n=(i:number)=>Number(values[i]??"");
 const result=!valid?null:mode==="crm"?quote(n(0),n(1),n(2),n(3)):mode==="project"?progress(n(0),n(1),n(2)):mode==="hr"?payroll(n(0),n(1),n(2),n(3),n(4)):mode==="finance"?cashflow(n(0),n(1),n(2),n(3)):null;
 const lines=result?Object.entries(result).map(([k,v])=>k.replace(/([A-Z])/g," $1")+": "+(money?currency+" ":"")+v):[];
 const body=[m.label,mode==="project"?"Measurement unit: "+unit:"",...m.fields.map((f,i)=>f+": "+(values[i]??"")),money?"Currency: "+currency:"",...lines,notes.trim(),"Draft only — verify evidence, applicable rules, taxes and approvals before use."].filter(Boolean).join("\n");
 async function save(){if(busy||!ws.isOwner||!title.trim()||(!result&&mode!=="marketing")||(mode==="marketing"&&!notes.trim()))return;setBusy(true);setMessage("");try{
 const r=await supabase.from("business_tasks").insert({organization_id:ws.organizationId,created_by:ws.userId,department:m.department as TaskDepartment,title:title.trim(),description:body,source_reference:reference.trim(),due_date:due||null}).select("id").single();
 if(r.error||!r.data)throw Error();await qc.invalidateQueries({queryKey:["business-tasks",ws.userId,ws.organizationId]});setMessage("Draft saved to Business tasks & approvals. Nothing was sent or paid.");
 }catch{setMessage("Draft not confirmed. Check permissions and inputs.");}finally{setBusy(false);}}
 if(!ws.isOwner)return null;
 return <section className="space-y-3 rounded-xl border border-border p-4"><h2 className="font-display text-2xl">Business operating tools</h2><p className="text-sm text-muted-foreground">Free local calculations and draft preparation for the selected company. Save to the private approval queue. No external AI or payment.</p><div className="flex flex-wrap gap-2">{Object.entries(modes).map(([k,v])=><Button key={k} variant={mode===k?"default":"outline"} disabled={busy} onClick={()=>{setMode(k as Mode);setValues([]);setTitle("");setReference("");setNotes("");setDue("");setMessage("");}}>{v.label}</Button>)}</div>
 <p className="text-xs">{mode==="crm"?"Single line quotation; enter actual tax and markup. Use source enquiry/reference; no invoice or customer dispatch.":mode==="project"?"Compare cumulative measurements in the same unit and scope; overrun is not capped.":mode==="hr"?"Basic pay is prorated by payable days. Enter verified earned allowances and deductions; no automatic statutory calculation or wage release.":mode==="finance"?"Planning forecast, not double-entry accounting or bank reconciliation. Opening cash must be nonnegative here; note overdrafts separately.":"Describe audience, channel, objective, factual source and draft copy. No automatic publishing."}</p>
 <label className="block">Draft title<input className="field mt-1 w-full" value={title} maxLength={200} disabled={busy} onChange={e=>setTitle(e.target.value)}/></label><label className="block">Customer / project / employee reference (avoid personal identifiers)<input className="field mt-1 w-full" value={reference} maxLength={500} disabled={busy} onChange={e=>setReference(e.target.value)}/></label>
 <div className="grid gap-2 sm:grid-cols-2">{m.fields.map((f,i)=><label key={f}>{f}<input className="field mt-1 w-full" inputMode="decimal" value={values[i]??""} maxLength={18} disabled={busy} onChange={e=>setValues(old=>{const next=[...old];next[i]=e.target.value;return next;})}/></label>)}{money&&<label>Currency<input className="field mt-1 w-full" maxLength={3} value={currency} onChange={e=>setCurrency(e.target.value.toUpperCase())}/></label>}{mode==="project"&&<label>Measurement unit<input className="field mt-1 w-full" maxLength={20} value={unit} onChange={e=>setUnit(e.target.value)}/></label>}<label>Due date<input className="field mt-1 w-full" type="date" value={due} onChange={e=>setDue(e.target.value)}/></label></div>
 {lines.length>0&&<div className="rounded border p-3 text-sm">{lines.map(l=><p key={l}>{l}</p>)}</div>}{mode!=="marketing"&&!result&&<p className="text-xs">Enter valid values to calculate.</p>}
 <label className="block">{mode==="marketing"?"Audience, channel, source and content draft":"Scope, assumptions and review notes"}<textarea className="field mt-1 w-full" rows={4} maxLength={3500} value={notes} onChange={e=>setNotes(e.target.value)}/></label><Button disabled={busy||!title.trim()||(!result&&mode!=="marketing")||(mode==="marketing"&&!notes.trim())} onClick={()=>void save()}>Save to approval queue</Button><p role="status">{message}</p></section>;
}
