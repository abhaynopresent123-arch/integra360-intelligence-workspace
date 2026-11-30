import { useQuery,useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState,type FormEvent } from "react";
import { ServiceArt,type ArtKind } from "@/components/ui/ServiceArt";
import { BusinessWorkflowCenter } from "@/components/workspace/BusinessWorkflowCenter";
import { KnowledgeCore } from "@/components/workspace/KnowledgeCore";
import { MarketingStudio } from "@/components/workspace/MarketingStudio";
import { OperatingTools } from "@/components/workspace/OperatingTools";
import { BusinessTasks } from "@/components/workspace/BusinessTasks";
import { DocumentStudio } from "@/components/workspace/DocumentStudio";
import { BusinessAI } from "@/components/workspace/BusinessAI";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { WINGS,emptyRecord,recordPayload,RECORD_STATUSES,type Wing,type RecordForm } from "@/lib/business-records";
import { useWorkspace } from "@/lib/workspace";

const sections=[{key:"workflow",label:"Start work",art:"ai"},{key:"departments",label:"Department records",art:"civil"},{key:"tools",label:"Calculators",art:"tools"},{key:"tasks",label:"Tasks & approvals",art:"tasks"},{key:"documents",label:"Documents",art:"documents"},{key:"marketing",label:"Marketing plans",art:"marketing"},{key:"knowledge",label:"KnowledgeCore",art:"academy"}] as const;
type ModuleSection=typeof sections[number]["key"];
const wingArt:Record<Wing,ArtKind>={engineering:"civil",hr:"hr",legal:"legal",finance:"finance"};
export const Route=createFileRoute("/_authenticated/workspace/modules")({
  head:()=>({meta:[{title:"Business ERP | Integra360"},{name:"robots",content:"noindex, nofollow"}]}),
  validateSearch:(raw:Record<string,unknown>):{section?:ModuleSection;wing?:Wing}=>{
    const section=sections.find(x=>x.key===raw["section"])?.key;
    const wing=(Object.keys(WINGS) as Wing[]).find(x=>x===raw["wing"]);
    return {...(section?{section}:{}),...(wing?{wing}:{})};
  },
  component:BusinessManagement,
});
const field="w-full rounded-md border border-border bg-background p-2 text-sm";
const panel="space-y-3 rounded-xl border border-border p-4";
function BusinessManagement(){
 const ws=useWorkspace(),search=Route.useSearch(),section=search.section??"departments",wing=search.wing??"engineering";
 if(!ws.isOwner)return null;
 return <div className="space-y-5"><header className="rounded-2xl border border-border bg-blueprint p-5"><p className="eyebrow">Your company · {ws.organizationName}</p><h1 className="mt-2 font-display text-4xl">Manage your business</h1><p className="mt-2 text-sm text-muted-foreground">Choose a work area. Drafts, estimates and records stay private. Review before use.</p></header><nav aria-label="Business tools" className="grid grid-cols-2 gap-2 xl:grid-cols-6">{sections.map(s=><Link key={s.key} to="/workspace/modules" search={{section:s.key,...(s.key==="departments"?{wing}:{})}} aria-current={section===s.key?"page":undefined} className={"flex min-h-20 items-center gap-2 rounded-xl border p-2 text-sm font-medium "+(section===s.key?"border-primary bg-accent":"border-border bg-card hover:border-primary")}><ServiceArt kind={s.art} className="size-10"/><span>{s.label}</span></Link>)}</nav>{section==="workflow"?<BusinessWorkflowCenter/>:section==="departments"?<DepartmentRecords key={wing} initialWing={wing}/>:section==="tools"?<OperatingTools key={ws.organizationId}/>:section==="tasks"?<BusinessTasks key={ws.organizationId}/>:section==="documents"?<DocumentStudio/>:section==="knowledge"?<KnowledgeCore/>:<MarketingStudio/>}</div>;
}
function DepartmentRecords({initialWing}:{initialWing:Wing}){
  const ws=useWorkspace();
  const qc=useQueryClient();
  const [wing,setWing]=useState<Wing>(initialWing);
  const [form,setForm]=useState<RecordForm>(emptyRecord);
  const [editing,setEditing]=useState<string|null>(null);
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const key=["business-records",ws.userId,ws.organizationId,wing];
  const records=useQuery({queryKey:key,enabled:ws.isOwner===true,queryFn:async()=>{
    const owner=await supabase.rpc("is_platform_owner");
    if(owner.error||!owner.data)throw new Error("Owner access required");
    const [rows,projects]=await Promise.all([
      supabase.from("org_records").select("*").eq("organization_id",ws.organizationId).eq("wing",wing).order("created_at",{ascending:false}).limit(500),
      supabase.from("projects").select("id,name,status").eq("organization_id",ws.organizationId).order("name"),
    ]);
    if(rows.error)throw rows.error;if(projects.error)throw projects.error;
    return {rows:rows.data??[],projects:projects.data??[]};
  }});
  function reset(){setForm(emptyRecord());setEditing(null);}
  function change(k:keyof RecordForm,v:string){setForm(old=>({...old,[k]:v}));}
  function edit(row:Tables<"org_records">){
    setEditing(row.id);setForm({title:row.title,category:row.category??"",reference:row.reference??"",party:row.party??"",record_date:row.record_date??"",amount:row.amount===null?"":String(row.amount),currency:row.currency??"",status:row.status,notes:row.notes??"",project_id:row.project_id??""});setMessage("");
  }
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return;setBusy(true);setMessage("");
    try{
      const owner=await supabase.rpc("is_platform_owner");
      if(owner.error||!owner.data)throw new Error("Owner access required");
      const data=recordPayload(form,wing);
      const result=editing
       ? await supabase.from("org_records").update(data).eq("id",editing).eq("organization_id",ws.organizationId).eq("wing",wing).select("id").single()
       : await supabase.from("org_records").insert({...data,wing,organization_id:ws.organizationId,created_by:ws.userId}).select("id").single();
      if(result.error||!result.data)throw result.error??new Error("Record not saved");
      reset();await qc.invalidateQueries({queryKey:key});setMessage("Record saved.");
    }catch(e){setMessage("Could not save: "+((e as {message?:string})?.message??"Unknown error"));}finally{setBusy(false);}
  }
  async function remove(id:string){
    if(busy||!window.confirm("Permanently delete this record? This cannot be undone."))return;
    setBusy(true);setMessage("");
    try{
      const owner=await supabase.rpc("is_platform_owner");
      if(owner.error||!owner.data)throw new Error("Owner access required");
      const result=await supabase.from("org_records").delete().eq("id",id).eq("organization_id",ws.organizationId).eq("wing",wing).select("id").single();
      if(result.error||!result.data)throw result.error??new Error("Record not deleted");
      if(editing===id)reset();await qc.invalidateQueries({queryKey:key});setMessage("Record deleted.");
    }catch(e){setMessage("Could not delete: "+((e as {message?:string})?.message??"Unknown error"));}finally{setBusy(false);}
  }
  if(!ws.isOwner)return <p>Partner ERP access is paused until security acceptance.</p>;
  if(records.isPending)return <p>Loading business records…</p>;
  if(records.isError||!records.data)return <p role="alert">Business records could not be loaded. Sign in again or retry.</p>;
  const {rows,projects}=records.data;
  const shown=rows.filter(row=>(!filter||row.status===filter)&&[row.title,row.reference,row.category,row.party].some(v=>(v??"").toLowerCase().includes(search.toLowerCase())));
  return <div className="space-y-5">
    <p className="text-sm text-muted-foreground">Private company records. These are manual registers, not automated payroll, legal advice or accounting ledgers.</p>
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{(Object.keys(WINGS) as Wing[]).map(w=><Button key={w} variant={wing===w?"default":"outline"} className="h-auto min-h-16 justify-start px-2 py-2" disabled={busy} onClick={()=>{setWing(w);reset();setFilter("");setSearch("");setMessage("");}}><ServiceArt kind={wingArt[w]} className="size-7"/><span className="whitespace-normal">{WINGS[w].label}</span></Button>)}</div>
    <BusinessAI key={wing} fixedFeature={wing==="hr"?"hr_basic":wing==="legal"?"legal_readonly":wing} title={WINGS[wing].label+" AI assistant"} />
    <div className="grid grid-cols-3 gap-2">{RECORD_STATUSES.map(s=><div key={s} className="rounded-lg border border-border p-3"><p className="text-xs">{s.replace("_"," ")}</p><p className="text-xl font-semibold">{rows.filter(r=>r.status===s).length}</p></div>)}</div>
    <p className="text-xs text-muted-foreground">Counts cover the latest {rows.length} records (up to 500). No cross-currency totals.</p>
    <p role="status" aria-live="polite">{message}</p>
    <form className={panel} onSubmit={save}>
      <h2 className="font-semibold">{editing?"Edit record":"Add record"} · {WINGS[wing].label}</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <label>Title<input className={field} required maxLength={300} value={form.title} onChange={e=>change("title",e.target.value)}/></label>
        <label>Category<select className={field} value={form.category} onChange={e=>change("category",e.target.value)}><option value="">Uncategorized</option>{WINGS[wing].categories.map(c=><option key={c}>{c}</option>)}</select></label>
        <label>Reference<input className={field} maxLength={120} value={form.reference} onChange={e=>change("reference",e.target.value)}/></label>
        <label>Client / party / employee reference<input className={field} maxLength={300} value={form.party} onChange={e=>change("party",e.target.value)}/></label>
        <label>Record date<input className={field} type="date" value={form.record_date} onChange={e=>change("record_date",e.target.value)}/></label>
        <label>Project<select className={field} value={form.project_id} onChange={e=>change("project_id",e.target.value)}><option value="">Company-wide</option>{projects.filter(p=>p.status==="active"||p.id===form.project_id).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Amount (optional)<input className={field} inputMode="decimal" value={form.amount} onChange={e=>change("amount",e.target.value)}/></label>
        <label>Currency (e.g. INR)<input className={field} maxLength={3} value={form.currency} onChange={e=>change("currency",e.target.value)}/></label>
        <label>Status<select className={field} value={form.status} onChange={e=>change("status",e.target.value)}>{RECORD_STATUSES.map(s=><option key={s} value={s}>{s.replace("_"," ")}</option>)}</select></label>
      </div>
      <label className="block">Notes<textarea className={field} rows={4} maxLength={10000} value={form.notes} onChange={e=>change("notes",e.target.value)}/></label>
      <p className="text-xs text-muted-foreground">Avoid storing government IDs, bank credentials, medical details or other unnecessary sensitive personal data.</p>
      <div className="flex gap-2"><Button type="submit" disabled={busy||!form.title.trim()}>Save record</Button>{editing&&<Button type="button" variant="outline" disabled={busy} onClick={reset}>Cancel</Button>}</div>
    </form>
    <section className={panel}>
      <h2 className="font-semibold">Register</h2>
      <div className="grid gap-2 sm:grid-cols-2"><label>Search<input className={field} value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Filter status<select className={field} value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All statuses</option>{RECORD_STATUSES.map(s=><option key={s} value={s}>{s.replace("_"," ")}</option>)}</select></label></div>
      {shown.length===0&&<p>No matching records.</p>}
      {shown.map(row=><article key={row.id} className="space-y-2 rounded-md border border-border p-3"><h3 className="font-medium">{row.title}</h3><p className="text-sm text-muted-foreground">{[row.category,row.reference,row.party,row.record_date,row.status.replace("_"," "),projects.find(p=>p.id===row.project_id)?.name].filter(Boolean).join(" · ")}</p>{row.amount!==null&&<p>{row.currency} {row.amount.toLocaleString()}</p>}{row.notes&&<p className="whitespace-pre-wrap break-words text-sm">{row.notes}</p>}<div className="flex gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={()=>edit(row)}>Edit</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>void remove(row.id)}>Delete</Button></div></article>)}
    </section>
  </div>;
}
