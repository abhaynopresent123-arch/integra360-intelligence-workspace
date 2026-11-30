import {PersistentKnowledgeCore} from "@/components/workspace/PersistentKnowledgeCore";
import {knowledgeStagingEnabled} from "@/lib/knowledgecore-db";
import {useState,type FormEvent} from "react";
import {BookOpen,ShieldCheck,Search} from "lucide-react";
import {KnowledgePartnerTerms} from "@/components/workspace/KnowledgePartnerTerms";
import {Button} from "@/components/ui/button";
import {useWorkspace} from "@/lib/workspace";
import {knowledgeWings,wingLabels,emptyKnowledge,makeDraft,approve,approvedMatches,exportKnowledge,importKnowledge,referenceBrief,type KnowledgeEntry,type KnowledgeInput} from "@/lib/knowledge-core";

const panel="space-y-3 rounded-xl border border-border bg-card p-4";
const field="field mt-1 w-full";
const unchecked={rights:false,sanitized:false,accurate:false};

export function KnowledgeCore(){
 const ws=useWorkspace();
 if(!ws.isOwner)return null;
 return knowledgeStagingEnabled?<PersistentKnowledgeCore/>:<KnowledgeSession key={ws.userId+":"+ws.organizationId}/>;
}
function KnowledgeSession(){
 const [entries,setEntries]=useState<KnowledgeEntry[]>([]);
 const [form,setForm]=useState<KnowledgeInput>(emptyKnowledge);
 const [review,setReview]=useState("");
 const [checks,setChecks]=useState(unchecked);
 const [query,setQuery]=useState("");
 const [wing,setWing]=useState("");
 const [purpose,setPurpose]=useState("");
 const [selected,setSelected]=useState<string[]>([]);
 const [message,setMessage]=useState("");
 const matches=approvedMatches(entries,query,wing);
 const brief=referenceBrief(entries,selected,purpose);
 function change<K extends keyof KnowledgeInput>(key:K,value:KnowledgeInput[K]){setForm(old=>({...old,[key]:value}));}
 function add(e:FormEvent<HTMLFormElement>){e.preventDefault();try{if(entries.length>=100)throw new Error("Session limit reached.");const entry=makeDraft(form,crypto.randomUUID());setEntries(old=>[entry,...old]);setForm(emptyKnowledge());setMessage("Draft added for review.");}catch{setMessage("Check required fields and the 100-entry session limit.");}}
 function accept(entry:KnowledgeEntry){try{const next=approve(entry,checks);setEntries(old=>old.map(e=>e.id===next.id?next:e));setReview("");setChecks(unchecked);setMessage("Approved for this session's reference search.");}catch{setMessage("Complete all three review checks.");}}
 function withdraw(id:string){setEntries(old=>old.map(e=>e.id===id?{...e,status:"withdrawn"}:e));setSelected(old=>old.filter(x=>x!==id));setMessage("Entry withdrawn from search and reference briefs.");}
 async function load(file:File){try{if(file.size>500000)throw new Error("Too large");const imported=importKnowledge(await file.text(),()=>crypto.randomUUID());if(entries.length+imported.length>100)throw new Error("Session limit");setEntries(old=>[...imported,...old]);setMessage("Imported as drafts. Review each entry again.");}catch{setMessage("Invalid KnowledgeCore JSON or session/file limit exceeded.");}}
 function save(){const blob=new Blob([exportKnowledge(entries)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="integra360-knowledgecore-approved.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setMessage("Approved notes exported. Protect the downloaded file.");}
 return <section className="space-y-4">
 <header className={panel}><BookOpen className="size-8 text-primary" aria-hidden="true"/><h2 className="font-display text-3xl">Integra360 KnowledgeCore</h2><p>Turn authorized professional experience into reusable guidance, checklists and drafting references.</p><p className="text-sm text-muted-foreground">Founder preview · Session-only. Notes are not saved to a server or browser storage. Refreshing, leaving this tool or switching company clears the session. Export approved notes before leaving.</p></header>
 <KnowledgePartnerTerms founder/>
 <div className={panel}><ShieldCheck className="size-6 text-primary" aria-hidden="true"/><h3 className="font-semibold">Knowledge safety</h3><p className="text-sm">Enter only your own authorized, anonymized summaries. Do not paste raw chats, employer records, personal identifiers, unpublished tender details or credentials. No automatic redaction, model training, public sharing or AI calls.</p><p role="status" aria-live="polite" className="text-sm">{message}</p></div>
 <div className="grid grid-cols-3 gap-2">{(["draft","approved","withdrawn"] as const).map(s=><div className={panel} key={s}><p className="text-xs capitalize">{s}</p><p className="text-2xl font-semibold">{entries.filter(e=>e.status===s).length}</p></div>)}</div>
 <form className={panel} onSubmit={add}><h3 className="font-semibold">Add a knowledge note</h3>
 <label className="block">Title<input className={field} required maxLength={160} value={form.title} onChange={e=>change("title",e.target.value)}/></label>
 <label className="block">Department<select className={field} value={form.wing} onChange={e=>change("wing",e.target.value as KnowledgeInput["wing"])}>{knowledgeWings.map(w=><option value={w} key={w}>{wingLabels[w]}</option>)}</select></label>
 <label className="block">Source / authorization reference<input className={field} required maxLength={240} value={form.source} onChange={e=>change("source",e.target.value)}/></label>
 <label className="block">Generalized guidance or checklist<textarea className={field} rows={5} required maxLength={4000} value={form.summary} onChange={e=>change("summary",e.target.value)}/></label>
 <label className="block">Limitations / when to verify<textarea className={field} rows={3} required maxLength={1000} value={form.limitation} onChange={e=>change("limitation",e.target.value)}/></label><Button type="submit">Add draft</Button></form>
 <section className={panel}><h3 className="font-semibold">Review queue and library</h3><p className="text-sm text-muted-foreground">Only reviewed and approved notes enter search. Withdraw outdated guidance. Corrections can be added as a new draft.</p>
 {entries.length===0&&<p>No notes yet.</p>}
 {entries.map(e=><article key={e.id} className="space-y-2 rounded-lg border border-border p-3"><h4 className="font-semibold break-words">{e.title}</h4><p className="text-xs capitalize">{wingLabels[e.wing]} · {e.status}</p><p className="text-sm break-words">Source: {e.source}</p><p className="whitespace-pre-wrap break-words text-sm">{e.summary}</p><p className="text-sm break-words">Limitations: {e.limitation}</p>
 {e.status==="draft"&&<Button variant="outline" size="sm" onClick={()=>{setReview(e.id);setChecks(unchecked);}}>Review</Button>}
 {e.status!=="withdrawn"&&<Button variant="outline" size="sm" onClick={()=>withdraw(e.id)}>Withdraw</Button>}
 {review===e.id&&e.status==="draft"&&<div className="space-y-2 border-t border-border pt-2">{([{key:"rights",label:"I have rights and authorization to reuse this knowledge."},{key:"sanitized",label:"I reviewed it for confidential and personal information."},{key:"accurate",label:"I checked accuracy, source and limitations."}] as const).map(c=><label className="flex gap-2 text-sm" key={c.key}><input type="checkbox" checked={checks[c.key]} onChange={v=>setChecks(old=>({...old,[c.key]:v.target.checked}))}/>{c.label}</label>)}<Button disabled={!checks.rights||!checks.sanitized||!checks.accurate} onClick={()=>accept(e)}>Approve note</Button></div>}</article>)}</section>
 <section className={panel}><h3 className="flex items-center gap-2 font-semibold"><Search className="size-5"/>Search approved knowledge</h3><label className="block">Keywords<input className={field} value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="block">Department<select className={field} value={wing} onChange={e=>setWing(e.target.value)}><option value="">All departments</option>{knowledgeWings.map(w=><option key={w} value={w}>{wingLabels[w]}</option>)}</select></label><p className="text-sm">{matches.length} matching approved notes</p>{matches.map(e=><label key={e.id} className="flex items-start gap-2 rounded border border-border p-2"><input type="checkbox" checked={selected.includes(e.id)} onChange={v=>setSelected(old=>v.target.checked?[...old,e.id]:old.filter(id=>id!==e.id))}/><span className="break-words min-w-0"><strong>{e.title}</strong><span className="block text-xs">{e.source}</span><span className="block text-sm whitespace-pre-wrap">{e.summary}</span></span></label>)}
 <label className="block">Document or work purpose<input className={field} maxLength={300} value={purpose} onChange={e=>setPurpose(e.target.value)}/></label><p className="text-xs text-muted-foreground">Selected references remain selected across filters. This creates a source-linked reference brief, not a generated AI answer.</p>{brief&&<textarea className={field} readOnly rows={10} value={brief} aria-label="Reference brief"/>}</section>
 <section className={panel}><h3 className="font-semibold">Import / export approved notes</h3><p className="text-sm text-muted-foreground">Use only KnowledgeCore JSON (maximum 500 KB, 100 entries). Imported entries require fresh review. Files are read locally, not uploaded.</p><label className="block">Import notes<input className={field} type="file" accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];if(f)void load(f);e.target.value="";}}/></label><Button variant="outline" disabled={!entries.some(e=>e.status==="approved")} onClick={save}>Export approved notes</Button></section>
 </section>;
}
