import { useQuery,useQueryClient } from "@tanstack/react-query";
import { useState,type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { draftPriceText,parseDraftPrice } from "@/lib/commercial-pricing";
import { useWorkspace } from "@/lib/workspace";
function PriceRow({row}:{row:Tables<"service_catalogue">}){
 const [price,setPrice]=useState(draftPriceText(row.price_minor));
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const qc=useQueryClient();
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;setBusy(true);setMessage("");
  try{
   const owner=await supabase.rpc("is_platform_owner");
   if(owner.error||!owner.data)throw new Error("Owner access required");
   const q=await supabase.from("service_catalogue").update({price_minor:parseDraftPrice(price)}).eq("code",row.code).select("code").single();
   if(q.error||!q.data)throw q.error??new Error("Price not saved");
   await qc.invalidateQueries({queryKey:["commercial-beta"]});setMessage("Draft price saved. No charge enabled.");
  }catch(e){setMessage((e as {message?:string})?.message??"Save failed");}finally{setBusy(false);}
 }
 return <form className="space-y-2 rounded border border-border p-3" onSubmit={save}><label className="block text-sm font-medium">{row.label}<input className="field mt-1 w-full" inputMode="decimal" placeholder="Not decided (INR)" value={price} disabled={busy} onChange={e=>setPrice(e.target.value)}/></label><Button type="submit" variant="outline" size="sm" disabled={busy}>Save draft price</Button><p className="text-xs" role="status">{message}</p></form>;
}
export function CommercialSettings(){
 const ws=useWorkspace();
 const q=useQuery({queryKey:["commercial-beta",ws.userId],enabled:ws.isOwner===true,queryFn:async()=>{
  const owner=await supabase.rpc("is_platform_owner");
  if(owner.error||!owner.data)throw new Error("Owner access required");
  const [catalogue,orders]=await Promise.all([supabase.from("service_catalogue").select("*").order("code"),supabase.from("commercial_orders").select("id,service_code,amount_minor,currency,status,created_at").order("created_at",{ascending:false}).limit(100)]);
  if(catalogue.error||orders.error)throw catalogue.error??orders.error;
  return {catalogue:catalogue.data??[],orders:orders.data??[]};
 }});
 if(!ws.isOwner)return null;
 return <section className="space-y-4 rounded-xl border border-border p-4"><h2 className="font-display text-2xl">Commercial planning</h2><p className="text-sm text-muted-foreground">Draft INR prices only. No checkout, collection, public AI entitlement or document delivery is enabled. Finance AI billing unit is undecided; leave its price blank until defined.</p>
 {q.isPending?<p>Loading catalogue…</p>:q.isError||!q.data?<p role="alert">Commercial migration not available or access denied. <Button variant="outline" onClick={()=>void q.refetch()}>Retry</Button></p>:<>
 <div className="grid gap-2 sm:grid-cols-2">{q.data.catalogue.map(row=><PriceRow key={row.code} row={row}/>)}</div>
 <h3 className="font-semibold">Order ledger (read-only)</h3>{q.data.orders.length===0?<p>No orders recorded. Checkout is disabled.</p>:q.data.orders.map(o=><p className="text-sm" key={o.id}>{o.service_code} · {o.currency} {draftPriceText(o.amount_minor)} · {o.status}</p>)}
 </>}
 </section>;
}
