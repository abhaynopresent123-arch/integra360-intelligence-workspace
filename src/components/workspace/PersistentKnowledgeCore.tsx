import {useState,type FormEvent} from "react";
import {useQuery,useQueryClient} from "@tanstack/react-query";
import {Button} from "@/components/ui/button";
import {useWorkspace} from "@/lib/workspace";
import {KnowledgePartnerTerms} from "@/components/workspace/KnowledgePartnerTerms";
import {knowledgeWings,wingLabels,emptyKnowledge,approvedMatches,exportKnowledge,importKnowledge,referenceBrief,type KnowledgeInput,type KnowledgeEntry} from "@/lib/knowledge-core";
import {addKnowledge,changeKnowledgeGrant,changeKnowledgeShare,knowledgeStagingEnabled,listKnowledge,ownerAccessData,reviewKnowledge,saveAgreement,setAgreementStatus} from "@/lib/knowledgecore-db";

const panel="space-y-3 rounded-xl border border-border bg-card p-4";
const field="field mt-1 w-full";
const unchecked={rights:false,sanitized:false,accurate:false};
function useNotes(owner:boolean){
 const ws=useWorkspace();
 return useQuery({queryKey:["knowledgecore-db",ws.userId,ws.organizationId,owner],queryFn:()=>listKnowledge(owner?ws.organizationId:undefined),enabled:knowledgeStagingEnabled,staleTime:0,gcTime:0,retry:false,refetchInterval:10000,refetchOnWindowFocus:"always",refetchOnMount:"always"});
}
export function PersistentKnowledgeCore(){
 const ws=useWorkspace();
 if(!knowledgeStagingEnabled||!ws.isOwner)return null;
 return <OwnerLibrary key={ws.userId+":"+ws.organizationId}/>;
}
function OwnerLibrary(){
 const ws=useWorkspace(),qc=useQueryClient(),q=useNotes(true);
 const [form,setForm]=useState<KnowledgeInput>(emptyKnowledge);
 const [review,setReview]=useState(""),[checks,setChecks]=useState(unchecked);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const entries=q.isSuccess&&!q.isFetching?q.data:[];
 async function run(action:()=>Promise<void>,success:string){
  if(busy)return;setBusy(true);setMessage("");
  try{await action();await qc.invalidateQueries({queryKey:["knowledgecore-db",ws.userId]});setMessage(success);}
  catch{setMessage("Change not confirmed. Recheck your MFA and permissions, then refresh the register before retrying.");}finally{setBusy(false);}
 }
 function update<K extends keyof KnowledgeInput>(k:K,v:KnowledgeInput[K]){setForm(old=>({...old,[k]:v}));}
 function add(e:FormEvent){e.preventDefault();void run(async()=>{await addKnowledge(ws.organizationId,[form]);setForm(emptyKnowledge());},"Draft saved to database.");}
 async function load(file:File){await run(async()=>{if(file.size>500000)throw Error();const rows=importKnowledge(await file.text(),()=>crypto.randomUUID()).map(({title,wing,source,summary,limitation})=>({title,wing,source,summary,limitation}));await addKnowledge(ws.organizationId,rows);},"Imported as drafts.");}
 function download(){const url=URL.createObjectURL(new Blob([exportKnowledge(entries)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="integra360-approved-knowledge.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <section className="space-y-4"><header className={panel}><p className="eyebrow">Staging only · Supabase persistent library</p><h2 className="font-display text-3xl">KnowledgeCore</h2><p>Save authorized, anonymized guidance. Never upload raw employer records, private chats, personal data or credentials. All writes require founder MFA and database authorization.</p><KnowledgePartnerTerms founder/></header>
 <p role="status">{message}</p>{q.isError?<div role="alert">Library unavailable. Verify your authenticator session and staging database.<Button variant="outline" onClick={()=>void q.refetch()}>Retry</Button></div>:null}
 <form onSubmit={add} className={panel}><h3 className="font-semibold">Create knowledge draft</h3>
 <label className="block">Title<input className={field} required maxLength={160} value={form.title} onChange={e=>update("title",e.target.value)}/></label>
 <label className="block">Department<select className={field} value={form.wing} onChange={e=>update("wing",e.target.value as KnowledgeInput["wing"])}>{knowledgeWings.map(w=><option key={w} value={w}>{wingLabels[w]}</option>)}</select></label>
 <label className="block">Authorized source reference<input className={field} required maxLength={240} value={form.source} onChange={e=>update("source",e.target.value)}/></label>
 <label className="block">Sanitized guidance<textarea className={field} required maxLength={4000} value={form.summary} onChange={e=>update("summary",e.target.value)}/></label>
 <label className="block">Limitations<textarea className={field} required maxLength={1000} value={form.limitation} onChange={e=>update("limitation",e.target.value)}/></label>
 <Button disabled={busy||!q.isSuccess} type="submit">Save draft</Button></form>
 <section className={panel}><h3 className="font-semibold">Review and withdraw</h3><p className="text-xs">Up to 500 latest notes in the selected company. Corrections require a new draft. Review is a human attestation.</p>{q.isFetching?<p>Checking library…</p>:entries.map(e=><article key={e.id} className="space-y-2 rounded border border-border p-3"><h4 className="font-semibold">{e.title} · {e.status}</h4><p className="text-sm whitespace-pre-wrap break-words">{e.summary}</p><p className="text-sm break-words">{e.source} · {e.limitation}</p>
 {e.status==="draft"&&<Button variant="outline" disabled={busy} onClick={()=>{setReview(e.id);setChecks(unchecked);}}>Review</Button>}
 {e.status!=="withdrawn"&&<Button variant="outline" disabled={busy} onClick={()=>void run(()=>reviewKnowledge(ws.organizationId,e.id,"withdrawn"),"Knowledge withdrawn.")}>Withdraw</Button>}
 {review===e.id&&e.status==="draft"&&<div className="space-y-2">{([{key:"rights",label:"Authorized reuse"},{key:"sanitized",label:"Checked for sensitive information"},{key:"accurate",label:"Checked accuracy and limitations"}] as const).map(c=><label key={c.key} className="flex gap-2"><input type="checkbox" checked={checks[c.key]} onChange={v=>setChecks(old=>({...old,[c.key]:v.target.checked}))}/>{c.label}</label>)}<Button disabled={busy||!checks.rights||!checks.sanitized||!checks.accurate} onClick={()=>void run(async()=>{await reviewKnowledge(ws.organizationId,e.id,"approved",checks);setReview("");setChecks(unchecked);},"Knowledge approved.")}>Approve</Button></div>}</article>)}</section>
 <KnowledgeSearch entries={entries} loading={q.isFetching}/>
 <section className={panel}><h3 className="font-semibold">Import / export</h3><p className="text-xs">Only authorized summaries. Imports are stored as drafts. Downloads contain approved plaintext; protect them.</p><input type="file" accept=".json,application/json" disabled={busy||!q.isSuccess} onChange={e=>{const file=e.target.files?.[0];if(file)void load(file);e.target.value="";}}/><Button variant="outline" disabled={busy||!entries.some(e=>e.status==="approved")} onClick={download}>Export approved</Button></section>
 <OwnerPermissions entries={entries}/>
 </section>;
}
function KnowledgeSearch({entries,loading=false}:{entries:KnowledgeEntry[];loading?:boolean}){
 const [query,setQuery]=useState(""),[wing,setWing]=useState(""),[purpose,setPurpose]=useState(""),[selected,setSelected]=useState<string[]>([]);
 const matches=approvedMatches(entries,query,wing),brief=referenceBrief(entries,selected,purpose);
 return <section className={panel}><h3 className="font-semibold">Search approved knowledge</h3><label className="block">Keywords<input className={field} value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="block">Department<select className={field} value={wing} onChange={e=>setWing(e.target.value)}><option value="">All departments</option>{knowledgeWings.map(w=><option key={w} value={w}>{wingLabels[w]}</option>)}</select></label>{loading?<p>Rechecking access…</p>:matches.length===0?<p>No approved authorized notes found.</p>:matches.map(e=><label key={e.id} className="flex gap-2 rounded border border-border p-2"><input type="checkbox" checked={selected.includes(e.id)} onChange={v=>setSelected(old=>v.target.checked?[...old,e.id]:old.filter(id=>id!==e.id))}/><span className="min-w-0 break-words"><strong>{e.title}</strong><span className="block text-sm whitespace-pre-wrap">{e.summary}</span><span className="block text-xs">Source: {e.source} · Limitations: {e.limitation}</span></span></label>)}
 <label className="block">Work purpose<input className={field} maxLength={300} value={purpose} onChange={e=>setPurpose(e.target.value)}/></label>{!loading&&brief&&<textarea aria-label="Reference brief" className={field} readOnly rows={8} value={brief}/>}</section>;
}
function OwnerPermissions({entries}:{entries:KnowledgeEntry[]}){
 const ws=useWorkspace(),qc=useQueryClient();
 const q=useQuery({queryKey:["knowledgecore-db",ws.userId,"access"],queryFn:ownerAccessData,staleTime:0,gcTime:0,retry:false,refetchOnWindowFocus:"always"});
 const [org,setOrg]=useState(""),[reference,setReference]=useState(""),[from,setFrom]=useState(""),[until,setUntil]=useState(""),[user,setUser]=useState(""),[wing,setWing]=useState<KnowledgeInput["wing"]>("engineering"),[note,setNote]=useState(""),[attest,setAttest]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const data=q.isSuccess&&!q.isFetching?q.data:null;
 const agreement=data?.agreements.find(a=>a.organization_id===org);
 async function run(action:()=>Promise<void>){if(busy)return;setBusy(true);setMessage("");try{await action();await qc.invalidateQueries({queryKey:["knowledgecore-db",ws.userId]});setMessage("Change confirmed.");}catch{setMessage("Change not confirmed; refresh and verify permissions.");}finally{setBusy(false);}}
 return <section className={panel}><h3 className="font-semibold">Founder partner access management</h3><p className="text-xs">Record only executed, reviewed agreements. Saving terms sets the agreement to pending; activation is separate. No money or equity is transferred. Grant access by individual, department and note.</p><p role="status">{message}</p>
 {!data?<p role="status">Access settings unavailable or loading. <Button variant="outline" onClick={()=>void q.refetch()}>Refresh</Button></p>:<>
 <label className="block">Partner company<select className={field} value={org} onChange={e=>{setOrg(e.target.value);setUser("");setReference("");setFrom("");setUntil("");setNote("");setAttest(false);}}><option value="">Select company</option>{data.companies.map(c=><option key={c.id} value={c.id}>{c.name} · {c.status}</option>)}</select></label>
 {org&&<><p>Agreement: {agreement?.status??"Not recorded"} {agreement&&" · "+agreement.valid_until}</p><label className="block">Agreement reference (non-sensitive)<input className={field} maxLength={240} value={reference} onChange={e=>{setReference(e.target.value);setAttest(false);}}/></label><label className="block">Valid from (local time)<input className={field} type="datetime-local" value={from} onChange={e=>{setFrom(e.target.value);setAttest(false);}}/></label><label className="block">Valid until (local time)<input className={field} type="datetime-local" value={until} onChange={e=>{setUntil(e.target.value);setAttest(false);}}/></label>
 <Button variant="outline" disabled={busy||!reference||!from||!until} onClick={()=>void run(()=>saveAgreement(org,reference,from,until,!!agreement))}>Save as pending</Button>
 {agreement&&<><label className="flex gap-2"><input type="checkbox" checked={attest} onChange={e=>setAttest(e.target.checked)}/>Executed agreement verified; 15% / 15% / cost plus 10% terms accepted.</label><div className="flex flex-wrap gap-2"><Button disabled={busy||!attest||agreement.status==="active"} onClick={()=>void run(async()=>{await setAgreementStatus(org,"active");setAttest(false);})}>Activate agreement</Button><Button variant="outline" disabled={busy||agreement.status==="suspended"} onClick={()=>void run(()=>setAgreementStatus(org,"suspended"))}>Suspend</Button><Button variant="outline" disabled={busy||agreement.status==="revoked"} onClick={()=>void run(()=>setAgreementStatus(org,"revoked"))}>Revoke</Button></div>
 <label className="block">Active member (user ID)<select className={field} value={user} onChange={e=>setUser(e.target.value)}><option value="">Select member</option>{data.members.filter(m=>m.organization_id===org).map(m=><option key={m.user_id} value={m.user_id}>{m.user_id}</option>)}</select></label><label className="block">Department<select className={field} value={wing} onChange={e=>setWing(e.target.value as KnowledgeInput["wing"])}>{knowledgeWings.map(w=><option key={w} value={w}>{wingLabels[w]}</option>)}</select></label>
 <Button disabled={busy||!user||data.grants.some(g=>g.organization_id===org&&g.user_id===user&&g.wing===wing)} onClick={()=>void run(()=>changeKnowledgeGrant(org,user,wing,true))}>Grant department</Button>
 {data.grants.filter(g=>g.organization_id===org).map(g=><div key={g.user_id+g.wing} className="flex flex-wrap items-center gap-2 text-xs break-all"><span>{g.user_id} · {wingLabels[g.wing]}</span><Button size="sm" variant="outline" disabled={busy} onClick={()=>void run(()=>changeKnowledgeGrant(org,g.user_id,g.wing,false))}>Revoke</Button></div>)}
 <label className="block">Approved note from selected owner library<select className={field} value={note} onChange={e=>setNote(e.target.value)}><option value="">Select note</option>{entries.filter(n=>n.status==="approved").map(n=><option key={n.id} value={n.id}>{n.title}</option>)}</select></label><Button disabled={busy||!note||data.shares.some(s=>s.organization_id===org&&s.note_id===note)} onClick={()=>void run(()=>changeKnowledgeShare(org,note,true))}>Share approved note</Button>
 {data.shares.filter(s=>s.organization_id===org).map(s=><div key={s.note_id} className="flex flex-wrap items-center gap-2 text-sm"><span>{entries.find(n=>n.id===s.note_id)?.title??s.note_id}</span><Button size="sm" variant="outline" disabled={busy} onClick={()=>void run(()=>changeKnowledgeShare(org,s.note_id,false))}>Remove share</Button></div>)}</>}</>}</>}
 </section>;
}
export function PartnerKnowledgeCore(){
 const ws=useWorkspace();
 if(!knowledgeStagingEnabled||ws.isOwner)return null;
 return <PartnerLibrary key={ws.userId+":"+ws.organizationId}/>;
}
function PartnerLibrary(){
 const q=useNotes(false);
 return <section className={panel}><p className="eyebrow">Staging only · Read-only</p><h2 className="font-display text-2xl">KnowledgeCore for partners</h2><p className="text-xs">Approved notes shared with your authorized company memberships. Access is rechecked on each request. No AI charges or export.</p>
 {q.isError?<p role="alert">KnowledgeCore unavailable. Verify your authenticator session and permissions.</p>:<KnowledgeSearch entries={q.isSuccess&&!q.isFetching?q.data:[]} loading={q.isFetching}/>}<Button variant="outline" onClick={()=>void q.refetch()}>Recheck access</Button></section>;
}
