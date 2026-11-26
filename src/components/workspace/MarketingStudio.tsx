import {useState} from "react";
import {Button} from "@/components/ui/button";
import {useWorkspace} from "@/lib/workspace";
import {CONTENT_IDEAS,PLATFORMS,ContentPlan,monthlyTotals,canPlan,type ContentItem} from "@/lib/marketing-plan";
const rupees=(n:number)=>(n/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
function minor(v:string){if(!/^\d{1,6}(\.\d{1,2})?$/.test(v))return NaN;const [a="0",b=""]=v.split(".");return Number(a)*100+Number(b.padEnd(2,"0"));}
export function MarketingStudio(){
 const ws=useWorkspace();
 const [items,setItems]=useState<ContentItem[]>([]);
 const [date,setDate]=useState(new Date().toISOString().slice(0,10));
 const [platform,setPlatform]=useState<ContentItem["platform"]>("Instagram");
 const [topic,setTopic]=useState(""),[caption,setCaption]=useState("");
 const [budget,setBudget]=useState("0"),[spend,setSpend]=useState("0"),[leads,setLeads]=useState("0"),[qualified,setQualified]=useState("0");
 const [status,setStatus]=useState<ContentItem["status"]>("draft"),[editing,setEditing]=useState<string|null>(null),[message,setMessage]=useState("");
 const [month,setMonth]=useState(new Date().toISOString().slice(0,7));
 const totals=monthlyTotals(items,month);
 function save(){
  const parsed=ContentPlan.safeParse({date,platform,topic,caption,status,budgetMinor:minor(budget),reportedSpendMinor:minor(spend),leads:Number(leads),qualifiedLeads:Number(qualified)});
  if(!parsed.success){setMessage("Check date, topic, amounts and lead counts.");return;}
  const item={...parsed.data,id:editing??crypto.randomUUID()};
  if(!canPlan(items,item)){setMessage("Planned advertising exceeds ₹2,000 for the selected month.");return;}
  setItems(old=>[...old.filter(i=>i.id!==item.id),item]);setMonth(date.slice(0,7));setEditing(null);setTopic("");setCaption("");setBudget("0");setSpend("0");setLeads("0");setQualified("0");setStatus("draft");setMessage("Saved in this browser session only.");
 }
 function edit(i:ContentItem){setEditing(i.id);setDate(i.date);setPlatform(i.platform);setTopic(i.topic);setCaption(i.caption);setBudget((i.budgetMinor/100).toFixed(2));setSpend((i.reportedSpendMinor/100).toFixed(2));setLeads(String(i.leads));setQualified(String(i.qualifiedLeads));setStatus(i.status);setMessage("");}
 async function copy(){try{await navigator.clipboard.writeText(JSON.stringify({version:1,items},null,2));setMessage("Plan copied as JSON for your records.");}catch{setMessage("Clipboard not available.");}}
 if(!ws.isOwner)return null;
 return <section className="my-6 space-y-4 rounded-xl border border-border p-4">
  <header><h2 className="font-display text-2xl">Marketing studio · Planning beta</h2><p className="text-sm text-muted-foreground">Session-only content calendar and advertising worksheet. No connected social accounts, AI video generation, automated posting, campaign activation or external spend controls. Do not enter customer personal data.</p></header>
  <label className="block">Reporting month<input className="field mt-1" type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label>
  <div className="grid gap-2 sm:grid-cols-3">{[["Planned",rupees(totals.budget)],["Unallocated",rupees(totals.remaining)],["Reported spend",rupees(totals.spend)],["Leads",String(totals.leads)],["Qualified leads",String(totals.qualified)],["Cost per qualified lead",totals.qualified?rupees(totals.spend/totals.qualified):"—"]].map(([k,v])=><div key={k} className="rounded border border-border p-3"><p className="text-xs">{k}</p><p className="font-semibold">{v}</p></div>)}</div>
  {totals.overspend>0&&<p role="alert">Reported spend exceeds the budget by {rupees(totals.overspend)}. Review the actual advertising account immediately.</p>}
  <h3 className="font-semibold">Educational video script starters</h3><div className="flex flex-wrap gap-2">{CONTENT_IDEAS.map(i=><Button key={i.topic} variant="outline" size="sm" onClick={()=>{if(caption&&!window.confirm("Replace draft text?"))return;setTopic(i.topic);setCaption(i.script);}}>{i.topic}</Button>)}</div>
  <div className="grid gap-3 sm:grid-cols-2">
   <label>Planned date<input className="field mt-1 w-full" type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
   <label>Platform<select className="field mt-1 w-full" value={platform} onChange={e=>setPlatform(e.target.value as ContentItem["platform"])}>{PLATFORMS.map(p=><option key={p}>{p}</option>)}</select></label>
   <label>Topic<input className="field mt-1 w-full" maxLength={180} value={topic} onChange={e=>setTopic(e.target.value)}/></label>
   <label>Status<select className="field mt-1 w-full" value={status} onChange={e=>setStatus(e.target.value as ContentItem["status"])}><option value="draft">Draft</option><option value="reviewed">Reviewed</option><option value="published_manually">Published manually (self-reported)</option></select></label>
   <label className="sm:col-span-2">Caption / script<textarea className="field mt-1 w-full" maxLength={4000} rows={6} value={caption} onChange={e=>setCaption(e.target.value)}/></label>
   <label>Planned advertising (INR)<input className="field mt-1 w-full" inputMode="decimal" value={budget} onChange={e=>setBudget(e.target.value)}/></label>
   <label>Reported actual spend (INR)<input className="field mt-1 w-full" inputMode="decimal" value={spend} onChange={e=>setSpend(e.target.value)}/></label>
   <label>Total leads<input className="field mt-1 w-full" type="number" min="0" step="1" value={leads} onChange={e=>setLeads(e.target.value)}/></label>
   <label>Qualified leads<input className="field mt-1 w-full" type="number" min="0" step="1" value={qualified} onChange={e=>setQualified(e.target.value)}/></label>
  </div>
  <Button onClick={save}>{editing?"Update plan":"Add to plan"}</Button> <Button variant="outline" disabled={!items.length} onClick={()=>void copy()}>Copy plan</Button>
  <p role="status" className="text-sm">{message}</p>
  <h3 className="font-semibold">Content calendar · {month}</h3>{items.filter(i=>i.date.slice(0,7)===month).sort((a,b)=>a.date.localeCompare(b.date)).map(i=><article key={i.id} className="space-y-2 rounded border border-border p-3"><h4 className="font-medium">{i.topic}</h4><p className="text-sm">{i.date} · {i.platform} · {i.status.replaceAll("_"," ")} · {rupees(i.budgetMinor)} planned</p><p className="whitespace-pre-wrap break-words text-sm">{i.caption}</p><Button size="sm" variant="outline" onClick={()=>edit(i)}>Edit</Button> <Button size="sm" variant="ghost" onClick={()=>{if(window.confirm("Remove this planning item?")){setItems(old=>old.filter(x=>x.id!==i.id));if(editing===i.id)setEditing(null);}}}>Remove</Button></article>)}
  <p className="text-xs text-muted-foreground">All values are manual, not platform analytics. Refreshing or leaving this workspace clears the plan. Copy it before leaving. The ₹2,000 ceiling limits planned allocations only; set actual spend limits with the ad platform before activation.</p>
 </section>;
}
