import {useQuery,useQueryClient} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {useState} from "react";
import {Button} from "@/components/ui/button";
import {supabase} from "@/integrations/supabase/client";
import {useWorkspace} from "@/lib/workspace";
import {getAiIntegrationStatus} from "@/lib/ai.functions";
import {AI_FEATURES} from "@/lib/ai-input";
import {requestPermitted} from "@/lib/ai-operations";
export function AiOperations(){
 const ws=useWorkspace(),qc=useQueryClient(),getStatus=useServerFn(getAiIntegrationStatus);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const key=["ai-operations",ws.userId];
 const q=useQuery({queryKey:key,enabled:ws.isOwner===true,staleTime:0,queryFn:async()=>{
  const owner=await supabase.rpc("is_platform_owner");if(owner.error||owner.data!==true)throw new Error("Owner required");
  const [gate,settings,usage,status]=await Promise.all([
   supabase.from("ai_release_gate").select("mode,consumed,consumed_at").eq("id",true).single(),
   supabase.from("platform_settings").select("ai_enabled,ai_max_output_tokens,ai_daily_requests_per_user,ai_monthly_token_cap").eq("id",true).single(),
   supabase.from("ai_usage").select("id,feature,status,created_at,reserved_tokens,input_tokens,output_tokens").order("created_at",{ascending:false}).limit(50),
   getStatus()
  ]);
  if(gate.error||settings.error||usage.error||!gate.data||!settings.data)throw new Error("Controls unavailable");
  return {gate:gate.data,settings:settings.data,usage:usage.data??[],status};
 }});
 async function stop(){if(busy||!ws.isOwner)return;setBusy(true);setMessage("");try{
 const r=await supabase.from("platform_settings").update({ai_enabled:false}).eq("id",true).select("ai_enabled").single();
 if(r.error||r.data?.ai_enabled!==false)throw new Error();
 await qc.invalidateQueries({queryKey:key});await qc.invalidateQueries({queryKey:["ai-beta-status",ws.userId]});
 setMessage("Database AI switch is off. Already in-flight calls cannot be recalled.");
 }catch{setMessage("Stop not confirmed. Disable AI at the hosting runtime and database immediately.");}finally{setBusy(false);}}
 if(!ws.isOwner)return null;
 return <section className="space-y-3 rounded-xl border border-border p-4"><h2 className="font-display text-2xl">AI operations control center</h2><p className="text-sm text-muted-foreground">Global founder-only beta. Existing partner AI grants do not activate provider access. No automatic approvals, payments, submissions or external messages.</p><Button variant="destructive" disabled={busy} onClick={()=>void stop()}>Stop new AI requests</Button><Button variant="outline" className="ml-2" onClick={()=>void q.refetch()}>Refresh status</Button><p role="status">{message}</p>{q.isPending?<p>Checking controls…</p>:q.isError||!q.data?<p role="alert">Controls unavailable. Do not enable AI until setup is verified.</p>:<><div className="grid gap-3 sm:grid-cols-2"><div className="rounded border p-3">Provider request status: {q.data.status.enabled?"One test may be available":"Not enabled"}</div><div className="rounded border p-3">Database switch: {q.data.settings.ai_enabled?"On":"Off"}</div><div className="rounded border p-3">Release gate: {q.data.gate.consumed?"Consumed; review required":requestPermitted(q.data.gate)?"One-time test armed":"Locked"}</div><div className="rounded border p-3">Monthly allocation: {q.data.status.budget?"₹"+(q.data.status.budget.monthly_paise/100).toFixed(2):"Unavailable"}</div><div className="rounded border p-3">Reserved estimate: {q.data.status.budget?"₹"+(q.data.status.budget.reserved_paise/100).toFixed(2):"Unavailable"}</div><div className="rounded border p-3">Output token limit: {q.data.settings.ai_max_output_tokens}</div></div><p className="text-xs">Estimates are not provider invoices. A failed or interrupted request consumes the single-test authorization. No renewal or budget reset is available here.</p><h3 className="font-semibold">Recent request history (up to 50)</h3>{q.data.usage.length===0?<p>No AI attempts recorded.</p>:q.data.usage.map(u=><article key={u.id} className="rounded border p-2 text-sm">{AI_FEATURES[u.feature as keyof typeof AI_FEATURES]?.label??u.feature} · {u.status} · {new Date(u.created_at).toLocaleString()} · Reserved {u.reserved_tokens} tokens · Reported {u.input_tokens??"unknown"} input / {u.output_tokens??"unknown"} output</article>)}</>}
 <h3 className="font-semibold">Human approval requirements</h3><p className="text-sm">Review source evidence and AI drafts before issuing bids, contracts, payments, legal notices, payroll or public communications. Private ERP records are never automatically sent to the AI provider.</p></section>;
}
