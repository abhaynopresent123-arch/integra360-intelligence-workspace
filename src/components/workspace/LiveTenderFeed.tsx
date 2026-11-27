import {useState} from "react";
import {useServerFn} from "@tanstack/react-start";
import {Button} from "@/components/ui/button";
import {searchTenderFeed} from "@/lib/tender-feed.functions";
import {FEED_SECTORS,deadlineLabel,type FeedSector,type FeedNotice} from "@/lib/tender-feed";
import {useWorkspace} from "@/lib/workspace";
export function LiveTenderFeed({permitted=false}:{permitted?:boolean}){
 const ws=useWorkspace(),search=useServerFn(searchTenderFeed);
 const [sector,setSector]=useState<FeedSector>("construction"),[filter,setFilter]=useState("");
 const [data,setData]=useState<{at:number;notices:FeedNotice[]}|null>(null);
 const [shortlist,setShortlist]=useState<string[]>([]);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 async function refresh(){
  if(busy||(!ws.isOwner&&!permitted))return;
  setBusy(true);setMessage("");setData(null);setShortlist([]);
  try{const result=await search({data:{sector,organizationId:ws.organizationId}});if(result.ok)setData(result);else setMessage(result.message);}
  catch{setMessage("Feed request failed. Please use the official portal.");}finally{setBusy(false);}
 }
 if(!ws.isOwner&&!permitted)return null;
 const notices=data?.notices.filter(n=>[n.title,n.buyer,n.country,n.id].some(s=>s?.toLowerCase().includes(filter.toLowerCase())))??[];
 const today=new Date().toISOString().slice(0,10);
 async function copyShortlist(){
  if(!data)return;
  const chosen=data.notices.filter(n=>shortlist.includes(n.id));
  try{await navigator.clipboard.writeText(chosen.map(n=>[n.id,n.title,n.buyer??"Buyer not supplied",n.country??"Country not supplied",n.deadlineDates.join(", ")||"Deadline not supplied",n.url].join("\n")).join("\n\n"));setMessage("Shortlist copied for review. Only authorized users can add records.");}catch{setMessage("Clipboard unavailable. Open each original notice.");}
 }
 return <section className="my-6 space-y-4 rounded-xl border border-border p-4">
  <header><h2 className="font-display text-2xl">Official procurement feed · TED beta</h2><p className="text-sm text-muted-foreground">On-demand EU procurement search for the founder and authorized tender viewers. No automated submission, eligibility promise, paid subscription or background scheduler. Results are discovery leads, not verified bids.</p></header>
  <label className="block">Sector<select className="field mt-1 w-full" value={sector} disabled={busy} onChange={e=>{setSector(e.target.value as FeedSector);setData(null);setShortlist([]);setMessage("");}}>{(Object.keys(FEED_SECTORS) as FeedSector[]).map(k=><option key={k} value={k}>{FEED_SECTORS[k].label}</option>)}</select></label>
  <Button disabled={busy} onClick={()=>void refresh()}>{busy?"Loading official notices…":"Search official feed"}</Button>
  <a href="https://ted.europa.eu/en/" target="_blank" rel="noopener noreferrer" className="ml-3 text-sm underline">TED portal</a>
  {message&&<p role="status" className="text-sm">{message}</p>}
  {data&&<>
   <p className="text-xs">Fetched {new Date(data.at).toLocaleString()} · Up to 50 notices · Verify all deadlines and amendments at source.</p>
   <label className="block">Filter returned notices<input className="field mt-1 w-full" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
   <p className="text-sm">{notices.length} displayed · {shortlist.length} shortlisted</p>
   <Button variant="outline" disabled={!shortlist.length} onClick={()=>void copyShortlist()}>Copy shortlist</Button>
   {notices.length===0&&<p>No matching notices in the returned page.</p>}
   {notices.map(n=><article className="space-y-2 rounded border border-border p-3" key={n.id}>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={shortlist.includes(n.id)} onChange={e=>setShortlist(old=>e.target.checked?[...old,n.id]:old.filter(id=>id!==n.id))}/>Shortlist for review</label>
    <h3 className="font-semibold break-words">{n.title}</h3><p className="text-sm">{[n.id,n.buyer,n.country,n.publicationDate].filter(Boolean).join(" · ")}</p>
    <p className="text-sm">{deadlineLabel(n.deadlineDates,today)}{n.deadlineDates.length>1?" ("+n.deadlineDates.join(", ")+")":""}</p>
    <a href={n.url} target="_blank" rel="noopener noreferrer" className="text-primary underline">Open original notice</a>
   </article>)}
   <p className="text-xs">Shortlist is temporary; copy for review or ask an authorized user to enter verified notices into the tender register. English is used where provided; no automatic translation. No private company data sent to TED.</p>
  </>}
 </section>;
}
