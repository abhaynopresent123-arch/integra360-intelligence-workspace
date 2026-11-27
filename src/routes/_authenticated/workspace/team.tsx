import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { FounderAuthenticator } from "@/components/workspace/FounderAuthenticator";
import { AiOperations } from "@/components/workspace/AiOperations";
import { CommercialSettings } from "@/components/workspace/CommercialSettings";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/lib/workspace";

export const Route = createFileRoute("/_authenticated/workspace/team")({ component: OwnerAccess });

const tools = [
  ["Tender intelligence","tenders",["view","create","edit","delete"]],
  ["Civil engineering","engineering_records",["view","create","edit","delete"]],
  ["HR and manpower","hr_records",["view","create","edit","delete"]],
  ["Legal","legal_records",["view","create","edit","delete"]],
  ["Finance","finance_records",["view","create","edit","delete"]],
  ["Projects","projects",["create","edit"]],
  ["Service enquiries","service_enquiries",["view","edit"]],
  ["Assigned approved tasks","business_tasks",["view"]],
  ["Civil AI (not live)","engineering_ai",["use"]],
  ["HR AI (not live)","hr_ai",["use"]],
  ["Legal AI (not live)","legal_ai",["use"]],
  ["Finance AI (not live)","finance_ai",["use"]],
] as const;
const field = "w-full rounded-md border border-border bg-background p-2 text-sm";
const panel = "space-y-3 rounded-xl border border-border p-4";
function OwnerAccess() {
  const ws = useWorkspace();
  const qc = useQueryClient();
  const [name,setName] = useState("");
  const [person,setPerson] = useState("");
  const [project,setProject] = useState("");
  const [projectName,setProjectName] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const key = ["owner-console",ws.organizationId];
  const query = useQuery({queryKey:key,enabled:ws.isOwner === true,queryFn:async()=>{
    const owner = await supabase.rpc("is_platform_owner");
    if (owner.error || !owner.data) throw new Error("Owner authority required");
    const [org,members,profiles,grants,projects,audit] = await Promise.all([
      supabase.from("organizations").select("id,name,kind,status").eq("id",ws.organizationId).single(),
      supabase.from("user_roles").select("*").eq("organization_id",ws.organizationId),
      supabase.from("profiles").select("id,email,display_name").order("email").limit(1000),
      supabase.from("access_grants").select("*").eq("organization_id",ws.organizationId),
      supabase.from("projects").select("id,name").eq("organization_id",ws.organizationId).eq("status","active"),
      supabase.from("audit_log").select("id,at,action,entity").order("at",{ascending:false}).limit(20),
    ]);
    for(const response of [org,members,profiles,grants,projects,audit]) if(response.error) throw response.error;
    return {org:org.data!,members:members.data??[],profiles:profiles.data??[],grants:grants.data??[],projects:projects.data??[],audit:audit.data??[]};
  }});
  async function act(run:()=>PromiseLike<{error:{message:string}|null}>,success:string){
    if(busy) return;
    setBusy(true);setMessage("");
    try {
      const owner=await supabase.rpc("is_platform_owner");
      if(owner.error||!owner.data) throw new Error("Owner session is not authorized");
      const result=await run();
      if(result.error) throw result.error;
      await qc.invalidateQueries({queryKey:["owner-console"]});
      await qc.invalidateQueries({queryKey:["workspace"]});
      setMessage(success);
    } catch(e){setMessage("Action failed: "+(e instanceof Error?e.message:(e as {message?:string})?.message??"Unknown error"));}
    finally{setBusy(false);}
  }
  if(!ws.isOwner) return <p>Owner access required.</p>;
  if(query.isPending) return <p>Loading access control…</p>;
  if(query.isError || !query.data) return <p role="alert">Owner access could not be verified. Reload or sign in again.</p>;
  const {org,members,profiles,grants,projects,audit}=query.data;
  const member=members.find(m=>m.user_id===person);
  const eligible=profiles.filter(p=>p.id!==ws.userId && p.email);
  return <div className="space-y-5">
    <header><p className="eyebrow">Founder command centre · Beta</p><h1 className="font-display text-3xl">Access control</h1><p className="text-muted-foreground">Manage the selected organisation: {org.name}. Changes are written to the database under owner-only policies.</p></header>
    <p role="status" aria-live="polite">{message}</p>
    <FounderAuthenticator />
    <section className={panel}>
      <h2 className="font-semibold">Register a partner company</h2>
      <label className="block">Company name<input className={field} value={name} maxLength={120} onChange={e=>setName(e.target.value)}/></label>
      <Button disabled={busy||!name.trim()} onClick={()=>void act(()=>supabase.from("organizations").insert({name:name.trim(),slug:"partner-"+crypto.randomUUID(),kind:"partner",created_by:ws.userId}),"Partner registered. Select it from Switch workspace.")}>Create partner company</Button>
      <p className="text-sm text-muted-foreground">New companies receive no user permissions automatically.</p>
      {org.kind==="partner"&&<Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm("Change company access for "+org.name+"?"))void act(()=>supabase.from("organizations").update({status:org.status==="active"?"suspended":"active"}).eq("id",org.id),"Company status updated.");}}>{org.status==="active"?"Suspend company":"Restore company"}</Button>}
      <p className="text-sm">Company status: {org.status}</p>
    </section>
    <section className={panel}>
      <h2 className="font-semibold">People and permissions</h2>
      <p className="text-sm text-muted-foreground">Create a verified authentication user in Cloud Users first. They must sign in once to create a profile. Public signup remains closed. The restricted partner interface requires successful beta acceptance before deployment.</p>
      <label className="block">Registered person<select className={field} value={person} onChange={e=>{setPerson(e.target.value);setProject("");}}><option value="">Select a person</option>{eligible.map(p=><option key={p.id} value={p.id}>{p.email}</option>)}</select></label>
      {person&&!member&&<Button disabled={busy} onClick={()=>void act(()=>supabase.from("user_roles").insert({organization_id:org.id,user_id:person,role:"partner",status:"active"}),"Membership added. Grant specific permissions below.")}>Add to this company</Button>}
      {member&&<>
        <p className="text-sm">Membership: {member.status}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm("Change access for this member?"))void act(()=>supabase.from("user_roles").update({status:member.status==="active"?"suspended":"active"}).eq("id",member.id),"Membership status updated.");}}>{member.status==="active"?"Suspend member":"Restore member"}</Button>
          <Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm("Revoke all explicit permissions in this company?"))void act(()=>supabase.from("access_grants").delete().eq("organization_id",org.id).eq("user_id",person),"All explicit grants revoked.");}}>Revoke all grants</Button>
          <Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm("Sign this user out everywhere, including other companies?"))void act(()=>supabase.rpc("revoke_user_sessions",{_user_id:person,_reason:"Owner requested revocation"}),"Session revocation requested.");}}>Sign out everywhere</Button>
        </div>
        <label className="block">Scope for wing records<select className={field} value={project} onChange={e=>setProject(e.target.value)}><option value="">Entire company</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        {tools.filter(t=>!project||t[1].endsWith("_records")).map(([label,tool,actions])=><fieldset className="rounded border border-border p-3" key={tool}><legend>{label}</legend><div className="flex flex-wrap gap-2">
          {actions.map(action=>{
            const grant=grants.find(g=>g.user_id===person&&g.tool===tool&&g.action===action&&g.project_id===(project||null));
            return <label className="flex items-center gap-2 rounded border border-border p-2 text-sm" key={action}><input type="checkbox" checked={Boolean(grant)} disabled={busy||member.status!=="active"||org.status!=="active"} onChange={e=>{if(e.target.checked)void act(()=>supabase.from("access_grants").insert({organization_id:org.id,user_id:person,tool,action,project_id:project||null,granted_by:ws.userId}),"Permission granted.");else if(grant)void act(()=>supabase.from("access_grants").delete().eq("id",grant.id),"Permission revoked.");}}/>{action}</label>;
          })}
        </div></fieldset>)}
        <p className="text-xs text-muted-foreground">Company-wide grants also cover project records. Suspending membership blocks its business access without deleting grants. AI grants do not enable a live AI provider.</p>
      </>}
    </section>
    <section className={panel}>
      <h2 className="font-semibold">Projects</h2>
      <label className="block">Project name<input className={field} value={projectName} maxLength={200} onChange={e=>setProjectName(e.target.value)}/></label>
      <Button disabled={busy||!projectName.trim()||org.status!=="active"} onClick={()=>void act(()=>supabase.from("projects").insert({organization_id:org.id,name:projectName.trim(),created_by:ws.userId}),"Project created.")}>Create project</Button>
      {projects.map(p=><p key={p.id}>{p.name}</p>)}
    </section>
    <div id="ai-operations" className="scroll-mt-6"><AiOperations /></div>
    <CommercialSettings />
    <section className={panel}>
      <h2 className="font-semibold">Recent audit events (all companies)</h2>
      {audit.map(a=><p className="text-sm" key={a.id}>{new Date(a.at).toLocaleString()} · {a.entity} · {a.action}</p>)}
    </section>
  </div>;
}
