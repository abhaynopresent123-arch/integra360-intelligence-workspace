import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {useQueryClient} from "@tanstack/react-query";
import {Button} from "@/components/ui/button";
import {useWorkspace} from "@/lib/workspace";
import {supabase} from "@/integrations/supabase/client";
import {WORKFLOWS,prepareWorkDraft,prepareAssistantPrompt} from "@/lib/business-workflow";
import {allocateBilling} from "@/lib/usage-billing";
import {parseRupees,formatPaise} from "@/lib/partner-commercial-policy";
import {BusinessAI} from "@/components/workspace/BusinessAI";
const panel="space-y-3 rounded-xl border border-border bg-card p-4";
const field="field mt-1 w-full";
export function BusinessWorkflowCenter(){
 const ws=useWorkspace();
 if(!ws.isOwner)return null;
 return <WorkflowSession key={ws.userId+":"+ws.organizationId}/>;
}
function WorkflowSession(){
 const ws=useWorkspace(),qc=useQueryClient();
 const [workflow,setWorkflow]=useState("construction"),[title,setTitle]=useState(""),[scope,setScope]=useState(""),[reference,setReference]=useState(""),[reviewed,setReviewed]=useState(false),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const w=WORKFLOWS.find(x=>x.id===workflow);
 let draft:ReturnType<typeof prepareWorkDraft>|null=null,prompt:ReturnType<typeof prepareAssistantPrompt>|null=null;
 try{const input={workflow,title,scope,reference,reviewed};draft=prepareWorkDraft(input);prompt=prepareAssistantPrompt(input);}catch{/* incomplete draft */}
 async function save(){
  if(!draft||busy)return;
  setBusy(true);setMessage("");
  try{
   const [aal,live,owner]=await Promise.all([supabase.auth.mfa.getAuthenticatorAssuranceLevel(),supabase.rpc("session_is_live"),supabase.rpc("is_platform_owner")]);
   if(aal.error||aal.data?.currentLevel!=="aal2"||live.error||!live.data||owner.error||!owner.data)throw Error();
   const r=await supabase.from("business_tasks").insert({...draft,organization_id:ws.organizationId,created_by:ws.userId}).select("id").single();
   if(r.error||!r.data)throw Error();
   await qc.invalidateQueries({queryKey:["business-tasks",ws.userId,ws.organizationId]});
   setMessage("Draft saved. Review and assign it in Tasks & approvals.");setTitle("");setScope("");setReference("");setReviewed(false);
  }catch{setMessage("Save not confirmed. Check your session and task register before retrying.");}finally{setBusy(false);}
 }
 return <section className="space-y-4"><header className={panel}><p className="eyebrow">Business workflow center · Founder beta</p><h2 className="font-display text-3xl">Start work in one place</h2><p>Plan a task, prepare an assistant prompt, review evidence and assign approved work. Local preparation is free; live AI remains restricted by the existing release gate.</p><div className="flex flex-wrap gap-2"><Link className="underline text-primary" to="/workspace/tenders">Find tenders</Link><Link className="underline text-primary" to="/workspace/enquiries">Customer enquiries</Link><Link className="underline text-primary" to="/workspace/modules" search={{section:"knowledge"}}>KnowledgeCore</Link><Link className="underline text-primary" to="/workspace/modules" search={{section:"documents"}}>Documents</Link><Link className="underline text-primary" to="/workspace/modules" search={{section:"tasks"}}>Tasks & approvals</Link></div></header>
 <section className={panel}><h3 className="font-semibold">1. Prepare work</h3><label className="block">Workflow<select className={field} value={workflow} disabled={busy} onChange={e=>{setWorkflow(e.target.value);setReviewed(false);}}>{WORKFLOWS.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label><label className="block">Task title<input className={field} maxLength={200} value={title} disabled={busy} onChange={e=>{setTitle(e.target.value);setReviewed(false);}}/></label><label className="block">Non-confidential scope<textarea rows={5} className={field} maxLength={2000} value={scope} disabled={busy} onChange={e=>{setScope(e.target.value);setReviewed(false);}}/></label><label className="block">Source / evidence reference<input className={field} maxLength={500} value={reference} disabled={busy} onChange={e=>{setReference(e.target.value);setReviewed(false);}}/></label>
 <ol className="list-decimal pl-5 text-sm space-y-1">{w?.steps.map(s=><li key={s}>{s}</li>)}</ol><label className="flex gap-2 text-sm"><input type="checkbox" checked={reviewed} disabled={busy} onChange={e=>setReviewed(e.target.checked)}/>I reviewed this scope for confidential information, personal identifiers and authorization.</label>
 {draft&&<textarea className={field} readOnly rows={8} aria-label="Prepared task draft" value={draft.description}/>}<Button disabled={!draft||busy} onClick={()=>void save()}>Save draft for founder review</Button><p role="status">{message}</p></section>
 <section className={panel}><h3 className="font-semibold">2. Prepare assistant question</h3><p className="text-sm">Review the prompt locally. It is not automatically sent or copied into the AI request. The existing founder-only one-test gate remains unchanged.</p>{prompt&&<><textarea className={field} readOnly rows={8} aria-label="Prepared assistant prompt" value={prompt.prompt}/><p className="text-xs">{prompt.withinLimit?"Within current prompt byte limit.":"Exceeds the current 1800-byte limit. Shorten the scope before use."}</p></>}<BusinessAI/></section>
 <BillingPreview/><section className={panel}><h3 className="font-semibold">3. Review and execute</h3><p>Use the existing task register to approve and assign work to authorized partners. No AI-generated task is automatically approved, dispatched or paid.</p><Link className="underline text-primary" to="/workspace/modules" search={{section:"tasks"}}>Open task register</Link></section></section>;
}
function BillingPreview(){
 const [a,setA]=useState("100"),[b,setB]=useState("300"),[shared,setShared]=useState("40");
 let result:ReturnType<typeof allocateBilling>|null=null;
 try{result=allocateBilling([{payerId:"Example payer A",directPaise:parseRupees(a)},{payerId:"Example payer B",directPaise:parseRupees(b)}],parseRupees(shared));}catch{/* invalid illustrative figures */}
 return <section className={panel}><h3 className="font-semibold">AI consumption allocation · Illustration only</h3><p className="text-sm">Allocate shared costs in proportion to actual direct usage and apply cost plus 10% markup once per payer period. This is not a verified bill or payment.</p><div className="grid gap-2 sm:grid-cols-3"><label>Payer A direct cost (INR)<input className={field} value={a} inputMode="decimal" onChange={e=>setA(e.target.value)}/></label><label>Payer B direct cost (INR)<input className={field} value={b} inputMode="decimal" onChange={e=>setB(e.target.value)}/></label><label>Shared cost (INR)<input className={field} value={shared} inputMode="decimal" onChange={e=>setShared(e.target.value)}/></label></div>{result?<>{result.lines.map(l=><div key={l.payerId} className="rounded border border-border p-2 text-sm"><strong>{l.payerId}</strong><p>Allocated shared cost: {formatPaise(l.sharedPaise)} · Markup: {formatPaise(l.markupPaise)} · Total before taxes: {formatPaise(l.beforeTaxPaise)}</p></div>)}<p className="text-xs">Unallocated shared cost: {formatPaise(result.unallocatedSharedPaise)}</p></>:<p role="alert">Enter valid nonnegative INR values.</p>}</section>;
}
