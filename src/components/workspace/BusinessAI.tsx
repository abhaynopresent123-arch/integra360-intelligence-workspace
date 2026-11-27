import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState,type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { AI_FEATURES,AiInput,type AiFeature } from "@/lib/ai-input";
import { askBusinessAI,getAiIntegrationStatus } from "@/lib/ai.functions";
import { useWorkspace } from "@/lib/workspace";
export function BusinessAI(){
 const ws=useWorkspace();
 const ask=useServerFn(askBusinessAI);
 const getStatus=useServerFn(getAiIntegrationStatus);
 const status=useQuery({queryKey:["ai-beta-status",ws.userId],queryFn:()=>getStatus(),enabled:ws.isOwner===true,staleTime:0});
 const [feature,setFeature]=useState<AiFeature>("engineering");
 const [prompt,setPrompt]=useState("");
 const [answer,setAnswer]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [consent,setConsent]=useState(false);
 async function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||!consent||!status.data?.enabled)return;
  const parsed=AiInput.safeParse({feature,prompt});
  if(!parsed.success){setMessage("Enter a question of 5–1800 UTF-8 bytes.");return;}
  setBusy(true);setMessage("");setAnswer("");
  try{
   const result=await ask({data:parsed.data});
   if(result.ok){setAnswer(result.answer);if(result.partial)setMessage("The response may be incomplete.");}
   else setMessage(result.message);
  }catch{setMessage("AI request failed. Please retry later.");}
  finally{setBusy(false);void status.refetch();}
 }
 if(!ws.isOwner)return null;
 return <section className="space-y-3 rounded-xl border border-border p-4">
  <h2 className="font-display text-2xl">Business AI · Founder beta</h2>
  <p className="text-sm text-muted-foreground">{status.isPending?"Checking AI status…":status.isError?"AI status unavailable.":status.data?.message}</p>
  {status.data?.budget&&<div className="rounded border border-border p-3 text-sm"><p>Monthly AI allocation: ₹{(status.data.budget.monthly_paise/100).toFixed(2)}</p><p>Conservative usage reserved: ₹{(status.data.budget.reserved_paise/100).toFixed(2)}</p><p className="text-xs text-muted-foreground">UTC calendar month. Reservation estimate, not provider invoice. Failed attempts count.</p></div>}
  <p className="text-xs text-muted-foreground">Educational information only. No live sources, automated actions, private record retrieval or paid exports. Verify advice with qualified professionals.</p>
  <form onSubmit={send} className="space-y-3">
   <label className="block">Assistant<select disabled={busy} className="field mt-1 w-full" value={feature} onChange={e=>{setFeature(e.target.value as AiFeature);setAnswer("");setMessage("");}}>{(Object.keys(AI_FEATURES) as AiFeature[]).map(f=><option key={f} value={f}>{AI_FEATURES[f].label}</option>)}</select></label>
   <label className="block">Question<textarea className="field mt-1 w-full" rows={4} maxLength={1800} value={prompt} disabled={busy} onChange={e=>setPrompt(e.target.value)}/></label>
   <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/>I understand my question is sent to an external AI provider. I will not include personal identifiers, employee records, confidential contracts or credentials.</label>
   <Button type="submit" disabled={busy||!status.data?.enabled||!consent||!prompt.trim()}>{busy?"Requesting answer…":"Ask assistant"}</Button>
  </form>
  {message&&<p role="status" className="text-sm">{message}</p>}
  {answer&&<div className="rounded border border-border p-3"><h3 className="mb-2 font-semibold">AI response</h3><p className="whitespace-pre-wrap break-words text-sm">{answer}</p></div>}
 </section>;
}
