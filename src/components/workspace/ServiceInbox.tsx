import { useQuery,useQueryClient } from "@tanstack/react-query";
import { useState,type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { SERVICE_TYPES,SERVICE_STATUSES,assignmentPayload } from "@/lib/service-enquiries";
import { useWorkspace } from "@/lib/workspace";
const field="w-full rounded border border-border bg-background p-2 text-sm";
type Company=Pick<Tables<"organizations">,"id"|"name"|"status">;
function RequestCard({row,companies}:{row:Tables<"service_enquiries">;companies:Company[]}){
 const qc=useQueryClient();
 const [org,setOrg]=useState(row.assigned_org_id??"");
 const [status,setStatus]=useState(row.status);
 const [notes,setNotes]=useState(row.owner_notes??"");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;
  if(org!== (row.assigned_org_id??"")&&org&&!window.confirm("Assign this request and share its contact details with the selected authorized company?"))return;
  setBusy(true);setMessage("");
  try{
   const owner=await supabase.rpc("is_platform_owner");
   if(owner.error||!owner.data)throw new Error("Owner authorization required");
   if(org && org!==row.assigned_org_id && !companies.some(c=>c.id===org&&c.status==="active"))throw new Error("Select an active company.");
   const payload=assignmentPayload(org,status,notes);
   const result=await supabase.from("service_enquiries").update(payload).eq("id",row.id).select("id").single();
   if(result.error||!result.data)throw result.error??new Error("Request not updated");
   await qc.invalidateQueries({queryKey:["service-inbox"]});setMessage("Request updated.");
  }catch(e){setMessage((e as {message?:string})?.message??"Update failed");}
  finally{setBusy(false);}
 }
 return <article className="space-y-3 rounded-xl border border-border p-4">
  <h3 className="font-semibold break-words">{SERVICE_TYPES[row.service_type as keyof typeof SERVICE_TYPES]??row.service_type} · {row.location}</h3>
  <p className="text-sm break-words">{row.name} · {row.phone}{row.email?" · "+row.email:""}</p>
  <p className="text-sm text-muted-foreground">{row.workers_needed??"Unspecified"} workers · Start: {row.start_date??"To discuss"} · Received {new Date(row.created_at).toLocaleString()}</p>
  <p className="whitespace-pre-wrap break-words text-sm">{row.details}</p>
  <form onSubmit={save} className="space-y-3">
   <div className="grid gap-3 sm:grid-cols-2">
   <label>Responsible company<select className={field} value={org} onChange={e=>{const v=e.target.value;setOrg(v);if(!v)setStatus("new");else if(status==="new")setStatus("assigned");}}><option value="">Unassigned</option>{companies.filter(c=>c.status==="active"||c.id===row.assigned_org_id).map(c=><option key={c.id} value={c.id}>{c.name}{c.status!=="active"?" (suspended)":""}</option>)}</select></label>
   <label>Status<select className={field} value={status} onChange={e=>setStatus(e.target.value)}>{SERVICE_STATUSES.map(s=><option key={s} value={s}>{s.replace("_"," ")}</option>)}</select></label>
   </div>
   <label className="block">Coordination notes (visible to authorized assignees)<textarea className={field} rows={3} maxLength={4000} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
   <p className="text-xs text-muted-foreground">Do not include confidential owner-only information here. Assignment is an internal workflow, not an accepted quotation or legal contract.</p>
   <Button type="submit" disabled={busy}>Save assignment</Button>
   <p role="status" aria-live="polite" className="text-sm">{message}</p>
  </form>
 </article>;
}
export function ServiceInbox(){
 const ws=useWorkspace();
 const [filter,setFilter]=useState("");
 const [search,setSearch]=useState("");
 const q=useQuery({queryKey:["service-inbox",ws.userId],enabled:ws.isOwner===true,queryFn:async()=>{
  const owner=await supabase.rpc("is_platform_owner");
  if(owner.error||!owner.data)throw new Error("Owner access required");
  const [requests,companies]=await Promise.all([supabase.from("service_enquiries").select("*").order("created_at",{ascending:false}).limit(500),supabase.from("organizations").select("id,name,status").order("name")]);
  if(requests.error)throw requests.error;if(companies.error)throw companies.error;
  return {requests:requests.data??[],companies:companies.data??[]};
 }});
 if(!ws.isOwner)return null;
 if(q.isPending)return <p>Loading physical service requests…</p>;
 if(q.isError||!q.data)return <p role="alert">Service inbox unavailable. <Button variant="outline" onClick={()=>void q.refetch()}>Retry</Button></p>;
 const {requests,companies}=q.data;
 const shown=requests.filter(r=>(!filter||r.status===filter)&&[r.name,r.location,r.service_type,r.details].some(s=>s.toLowerCase().includes(search.toLowerCase())));
 return <section className="space-y-4 border-b border-border pb-8 mb-8">
  <h1 className="font-display text-3xl">Physical service requests</h1>
  <p className="text-muted-foreground">Owner-wide inbox across companies. Assign to Integra360 for independent work or an authorized partner for collaboration.</p>
  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{SERVICE_STATUSES.map(s=><div key={s} className="rounded border border-border p-3"><p className="text-xs">{s.replace("_"," ")}</p><p className="text-xl font-semibold">{requests.filter(r=>r.status===s).length}</p></div>)}</div>
  <p className="text-xs">Latest {requests.length} requests, up to 500.</p>
  <div className="grid gap-3 sm:grid-cols-2"><label>Search<input className={field} value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Filter status<select className={field} value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All</option>{SERVICE_STATUSES.map(s=><option key={s}>{s}</option>)}</select></label></div>
  {shown.length===0&&<p>No matching requests.</p>}
  {shown.map(row=><RequestCard key={row.id+":"+row.status+":"+row.assigned_org_id+":"+row.owner_notes} row={row} companies={companies}/>)}
 </section>;
}
