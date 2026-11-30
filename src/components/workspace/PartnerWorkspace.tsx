import { useQuery,useQueryClient } from "@tanstack/react-query";
import { useState,type FormEvent } from "react";
import { ServiceArt,type ArtKind } from "@/components/ui/ServiceArt";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { WINGS,emptyRecord,recordPayload,RECORD_STATUSES,type Wing,type RecordForm } from "@/lib/business-records";
import { PartnerKnowledgeCore } from "@/components/workspace/PersistentKnowledgeCore";
import { KnowledgePartnerTerms } from "@/components/workspace/KnowledgePartnerTerms";
import { HelpChat } from "@/components/site/HelpChat";
import { SectionAssistant } from "@/components/site/SectionAssistant";
import { LiveTenderFeed } from "@/components/workspace/LiveTenderFeed";
import { TenderSources } from "@/components/workspace/TenderSources";
import { allowed,anyScope } from "@/lib/partner-access";
import { SERVICE_TYPES } from "@/lib/service-enquiries";
import { useWorkspace } from "@/lib/workspace";

const field="w-full rounded-md border border-border bg-background p-2 text-sm";
const panel="space-y-3 rounded-xl border border-border p-4";
type Tab=Wing|"tenders"|"services";
const tabArt:Record<Tab,ArtKind>={engineering:"civil",hr:"hr",legal:"legal",finance:"finance",tenders:"tenders",services:"customers"};
export function PartnerWorkspace(){
 const ws=useWorkspace(),qc=useQueryClient();
 const [tab,setTab]=useState<Tab>("hr");
 const [form,setForm]=useState<RecordForm>(emptyRecord);
 const [editing,setEditing]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const base=["partner",ws.userId,ws.organizationId];
 const access=useQuery({queryKey:[...base,"access"],staleTime:0,refetchInterval:10000,refetchOnWindowFocus:true,queryFn:async()=>{
  const live=await supabase.rpc("session_is_live");
  const member=await supabase.rpc("current_user_is_member",{_org_id:ws.organizationId});
  if(live.error||!live.data||member.error||!member.data)throw new Error("Workspace access suspended.");
  const [g,p]=await Promise.all([
   supabase.from("access_grants").select("tool,action,project_id").eq("organization_id",ws.organizationId).eq("user_id",ws.userId),
   supabase.from("projects").select("id,name,status").eq("organization_id",ws.organizationId).order("name"),
  ]);
  if(g.error||p.error)throw g.error??p.error;
  return {grants:g.data??[],projects:p.data??[]};
 }});
 const grants=access.data?.grants??[];
 const taskAccess=access.isSuccess&&allowed(grants,"business_tasks","view");
 const assigned=useQuery({queryKey:[...base,"assigned-tasks",access.dataUpdatedAt],enabled:taskAccess,staleTime:0,gcTime:0,queryFn:async()=>{const q=await supabase.from("business_tasks").select("id,title,department,description,source_reference,due_date,status,review_note").eq("organization_id",ws.organizationId).eq("assigned_user_id",ws.userId).in("status",["approved","completed"]).order("due_date",{ascending:true,nullsFirst:false}).limit(200);if(q.error)throw q.error;return q.data??[];}});
 const wing=tab==="services"||tab==="tenders"?null:tab;
 const tool=wing?wing+"_records":tab==="services"?"service_enquiries":"tenders";
 const canView=tab==="tenders"?allowed(grants,tool,"view"):anyScope(grants,tool,"view");
 const key=[...base,"data",tab,access.dataUpdatedAt];
 const data=useQuery({queryKey:key,enabled:access.isSuccess&&canView,staleTime:0,gcTime:0,queryFn:async()=>{
  if(wing){
   const q=await supabase.from("org_records").select("*").eq("organization_id",ws.organizationId).eq("wing",wing).order("created_at",{ascending:false}).limit(500);
   if(q.error)throw q.error;return {records:q.data??[],tenders:[],services:[]};
  }
  if(tab==="tenders"){
   const q=await supabase.from("tenders").select("id,title,reference_no,buyer,deadline_at,decision").eq("organization_id",ws.organizationId).order("created_at",{ascending:false}).limit(500);
   if(q.error)throw q.error;return {records:[],tenders:q.data??[],services:[]};
  }
  const q=await supabase.from("service_enquiries").select("id,name,phone,email,location,service_type,workers_needed,start_date,details,status,owner_notes").eq("assigned_org_id",ws.organizationId).order("created_at",{ascending:false}).limit(500);
  if(q.error)throw q.error;return {records:[],tenders:[],services:q.data??[]};
 }});
 function reset(){setForm(emptyRecord());setEditing(null);}
 function edit(row:Tables<"org_records">){
  setEditing(row.id);setForm({title:row.title,category:row.category??"",reference:row.reference??"",party:row.party??"",record_date:row.record_date??"",amount:row.amount===null?"":String(row.amount),currency:row.currency??"",status:row.status,notes:row.notes??"",project_id:row.project_id??""});
 }
 function change(k:keyof RecordForm,v:string){setForm(old=>({...old,[k]:v}));}
 async function refresh(){await qc.invalidateQueries({queryKey:base});}
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||!wing)return;setBusy(true);setMessage("");
  try{
   const payload=recordPayload(form,wing);
   if(!allowed(grants,tool,editing?"edit":"create",payload.project_id)||!allowed(grants,tool,"view",payload.project_id))throw new Error("This scope is not authorized for saving and viewing.");
   const q=editing?await supabase.from("org_records").update(payload).eq("organization_id",ws.organizationId).eq("wing",wing).eq("id",editing).select("id").single():await supabase.from("org_records").insert({...payload,organization_id:ws.organizationId,wing,created_by:ws.userId}).select("id").single();
   if(q.error||!q.data)throw q.error??new Error("Save not confirmed.");
   reset();await refresh();setMessage("Record saved.");
  }catch(e){setMessage((e as {message?:string})?.message??"Save failed.");}finally{setBusy(false);}
 }
 async function remove(row:Tables<"org_records">){
  if(busy||!allowed(grants,tool,"delete",row.project_id)||!window.confirm("Delete this record permanently?"))return;
  setBusy(true);setMessage("");
  try{const q=await supabase.from("org_records").delete().eq("id",row.id).eq("organization_id",ws.organizationId).eq("wing",row.wing).select("id").single();if(q.error||!q.data)throw q.error??new Error("Delete not confirmed.");reset();await refresh();setMessage("Record deleted.");}catch(e){setMessage((e as {message?:string})?.message??"Delete failed.");}finally{setBusy(false);}
 }
 async function updateService(id:string,status:string){
  if(busy||!allowed(grants,"service_enquiries","edit")||!["in_progress","closed"].includes(status))return;
  setBusy(true);setMessage("");
  try{const q=await supabase.from("service_enquiries").update({status}).eq("id",id).eq("assigned_org_id",ws.organizationId).select("id").single();if(q.error||!q.data)throw q.error??new Error("Update not confirmed.");await refresh();setMessage("Status updated.");}catch(e){setMessage((e as {message?:string})?.message??"Update failed.");}finally{setBusy(false);}
 }
 if(access.isPending)return <p>Checking authorized access…</p>;
 if(access.isError||!access.data)return <p role="alert">Workspace access is unavailable or has been revoked. <Button variant="outline" onClick={()=>void access.refetch()}>Retry</Button></p>;
 const tabs:Tab[]=[...(Object.keys(WINGS) as Wing[]),"tenders","services"];
 const projects=access.data.projects;
 const canSave=wing&&allowed(grants,tool,editing?"edit":"create",form.project_id||null)&&allowed(grants,tool,"view",form.project_id||null);
 return <div className="space-y-4">
  <header><p className="eyebrow">Partner workspace · Restricted beta</p><h1 className="font-display text-3xl">{ws.organizationName}</h1><p className="text-muted-foreground">Only records and actions granted by the owner are available. AI, exports and payments are not enabled for partners.</p></header>
  <HelpChat scope="partner"/>
  <KnowledgePartnerTerms/>
  <PartnerKnowledgeCore/>
  <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">{tabs.map(t=>{const k=t==="services"?"service_enquiries":t==="tenders"?"tenders":t+"_records";return <Button key={t} className="h-auto min-h-16 justify-start whitespace-normal px-2 py-2" variant={tab===t?"default":"outline"} disabled={busy||!(t==="tenders"?allowed(grants,k,"view"):anyScope(grants,k,"view"))} onClick={()=>{setTab(t);reset();setMessage("");}}><ServiceArt kind={tabArt[t]} className="size-9"/><span className="text-left">{t==="services"?"Assigned services":t==="tenders"?"Tenders":WINGS[t].label}</span></Button>;})}</div>
  <p role="status" aria-live="polite">{message}</p>
  {taskAccess&&<details className={panel}><summary className="cursor-pointer font-semibold">My assigned approved tasks</summary><p className="text-xs">Read-only. Report completion to the founder using your agreed internal process; only the founder can approve or close tasks.</p>{assigned.isPending?<p>Loading tasks…</p>:assigned.isError?<p role="alert">Assigned work unavailable.</p>:assigned.data?.length?assigned.data.map(t=><article key={t.id} className="rounded border border-border p-3 space-y-1"><h3 className="font-medium">{t.title}</h3><p className="text-sm">{t.department} · {t.status} · {t.due_date??"No due date"}</p><p className="text-sm whitespace-pre-wrap break-words">{t.description}</p><p className="text-xs break-words">{t.source_reference}</p><p className="text-sm break-words">Review: {t.review_note}</p></article>):<p>No assigned approved work.</p>}</details>}
  {wing&&canView&&<SectionAssistant key={wing} section={wing==="engineering"?"civil":wing}/> }
  {tab==="tenders"&&allowed(grants,"tenders","view")&&<><LiveTenderFeed permitted /><details className="my-4"><summary className="cursor-pointer font-semibold">Other official procurement portals</summary><TenderSources /></details></>}
  {!canView?<p>No view permission for this section. Select another authorized section or contact the owner.</p>:data.isPending?<p>Loading permitted records…</p>:data.isError||!data.data?<p role="alert">Records unavailable. <Button variant="outline" onClick={()=>void data.refetch()}>Retry</Button></p>:<>
   {wing&&<>
    {(anyScope(grants,tool,"create")||editing)&&<form onSubmit={save} className={panel}>
     <h2 className="font-semibold">{editing?"Edit":"Add"} {WINGS[wing].label} record</h2>
     <div className="grid gap-3 sm:grid-cols-2">
      <label>Title<input className={field} required maxLength={300} value={form.title} onChange={e=>change("title",e.target.value)}/></label>
      <label>Category<select className={field} value={form.category} onChange={e=>change("category",e.target.value)}><option value="">Uncategorized</option>{WINGS[wing].categories.map(c=><option key={c}>{c}</option>)}</select></label>
      <label>Reference<input className={field} maxLength={120} value={form.reference} onChange={e=>change("reference",e.target.value)}/></label>
      <label>Party / employee reference<input className={field} maxLength={300} value={form.party} onChange={e=>change("party",e.target.value)}/></label>
      <label>Date<input type="date" className={field} value={form.record_date} onChange={e=>change("record_date",e.target.value)}/></label>
      <label>Project<select className={field} value={form.project_id} disabled={!!editing} onChange={e=>change("project_id",e.target.value)}><option value="">Company-wide (if authorized)</option>{projects.filter(p=>p.status==="active"||p.id===form.project_id).filter(p=>allowed(grants,tool,editing?"edit":"create",p.id)&&allowed(grants,tool,"view",p.id)).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label>Amount<input className={field} inputMode="decimal" value={form.amount} onChange={e=>change("amount",e.target.value)}/></label>
      <label>Currency<input className={field} maxLength={3} value={form.currency} onChange={e=>change("currency",e.target.value)}/></label>
      <label>Status<select className={field} value={form.status} onChange={e=>change("status",e.target.value)}>{RECORD_STATUSES.map(s=><option key={s} value={s}>{s.replace("_"," ")}</option>)}</select></label>
     </div>
     <label className="block">Notes<textarea className={field} rows={3} maxLength={10000} value={form.notes} onChange={e=>change("notes",e.target.value)}/></label>
     <p className="text-xs">Avoid unnecessary sensitive personal information. Select a permitted project or company-wide scope.</p>
     <Button type="submit" disabled={busy||!canSave||!form.title.trim()}>Save</Button> {editing&&<Button type="button" variant="outline" onClick={reset}>Cancel</Button>}
    </form>}
    <section className={panel}><h2 className="font-semibold">Permitted business records</h2>{data.data.records.filter(r=>allowed(grants,tool,"view",r.project_id)).map(r=><article className="space-y-2 rounded border border-border p-3" key={r.id}><h3 className="font-medium">{r.title}</h3><p className="text-sm">{[r.category,r.reference,r.party,r.record_date,r.status].filter(Boolean).join(" · ")}</p>{r.amount!==null&&<p>{r.currency} {r.amount}</p>}{r.notes&&<p className="whitespace-pre-wrap break-words text-sm">{r.notes}</p>}<div className="flex gap-2">{allowed(grants,tool,"edit",r.project_id)&&<Button variant="outline" size="sm" disabled={busy} onClick={()=>edit(r)}>Edit</Button>}{allowed(grants,tool,"delete",r.project_id)&&<Button variant="outline" size="sm" disabled={busy} onClick={()=>void remove(r)}>Delete</Button>}</div></article>)}</section>
   </>}
   {tab==="tenders"&&<section className={panel}><h2 className="font-semibold">Authorized tender records (read-only beta)</h2>{data.data.tenders.map(t=><article key={t.id} className="rounded border border-border p-3"><h3>{t.title}</h3><p className="text-sm">{[t.reference_no,t.buyer,t.deadline_at,t.decision].filter(Boolean).join(" · ")}</p></article>)}</section>}
   {tab==="services"&&<section className={panel}><h2 className="font-semibold">Assigned service requests</h2>{data.data.services.map(s=><article key={s.id} className="space-y-2 rounded border border-border p-3"><h3>{SERVICE_TYPES[s.service_type as keyof typeof SERVICE_TYPES]??s.service_type} · {s.location}</h3><p className="text-sm">{s.name} · {s.phone} {s.email??""} · {s.workers_needed??"Unspecified"} workers · {s.status}</p><p className="whitespace-pre-wrap break-words text-sm">{s.details}</p><p className="text-sm">{s.owner_notes}</p>{allowed(grants,tool,"edit")&&<div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>void updateService(s.id,"in_progress")}>In progress</Button><Button variant="outline" disabled={busy} onClick={()=>void updateService(s.id,"closed")}>Close request</Button></div>}</article>)}</section>}
   <p className="text-xs text-muted-foreground">Showing up to 500 records per section. All writes are subject to database authorization.</p>
  </>}
 </div>;
}
