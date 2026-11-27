import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState,type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { AI_WORKFLOWS,FIRST_TEST_PROMPT } from "@/lib/ai-operations";
import { AI_FEATURES,AiInput,type AiFeature } from "@/lib/ai-input";
import { askBusinessAI,getAiIntegrationStatus } from "@/lib/ai.functions";
import { useWorkspace } from "@/lib/workspace";
export function BusinessAI({fixedFeature,title,initialPrompt=""}:{fixedFeature?:AiFeature;title?:string;initialPrompt?:string}={}){
 const ws=useWorkspace();
 const ask=useServerFn(askBusinessAI);
 const getStatus=useServerFn(getAiIntegrationStatus);
 const status=useQuery({queryKey:["ai-beta-status",ws.userId],queryFn:()=>getStatus(),enabled:ws.isOwner===true,staleTime:0});
 const [feature,setFeature]=useState<AiFeature>(fixedFeature??"engineering");
 const [prompt,setPrompt]=useState(initialPrompt);
 const [submitted,setSubmitted]=useState("");
 const [answer,setAnswer]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [consent,setConsent]=useState(false);
 async function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||!consent||!status.data?.enabled)return;
  const parsed=AiInput.safeParse({feature,prompt});
  if(!parsed.success){setMessage("Enter a question of 5–1800 UTF-8 bytes.");return;}
  setBusy(true);setMessage("");setAnswer("");setSubmitted(parsed.data.prompt);
  try{
   const result=await ask({data:parsed.data});
   if(result.ok){setAnswer(result.answer);if(result.partial)setMessage("The response may be incomplete.");}
   else setMessage(result.message);
  }catch{setMessage("AI request failed. Review the reservation before making another request.");}
  finally{setBusy(false);void status.refetch();}
 }
 if(!ws.isOwner)return null;
 return <section className="space-y-3 rounded-xl border border-border p-4">
  <h2 className="font-display text-2xl">{title??"Business AI"} · Founder beta</h2>
  <p className="text-sm text-muted-foreground">{status.isPending?"Checking AI status…":status.isError?"AI status unavailable.":status.data?.message}</p>
  {status.data?.budget&&<div className="rounded border border-border p-3 text-sm"><p>Monthly AI allocation: ₹{(status.data.budget.monthly_paise/100).toFixed(2)}</p><p>Conservative usage reserved: ₹{(status.data.budget.reserved_paise/100).toFixed(2)}</p><p className="text-xs text-muted-foreground">UTC calendar month. Reservation estimate, not provider invoice. Failed attempts count.</p></div>}
  <p className="text-xs text-muted-foreground">Educational information only. Each question is a separate request, with no automatic follow-up or private record retrieval. Tender review uses only the public notice details you explicitly submit. Verify advice with qualified professionals.</p>
  <div className="flex flex-wrap gap-2">{AI_WORKFLOWS[feature].map(w=><Button key={w.label} type="button" variant="outline" size="sm" disabled={busy} onClick={()=>{setPrompt(w.prompt);setConsent(false);}}>{w.label}</Button>)}{feature==="engineering"&&<Button variant="outline" type="button" disabled={busy} onClick={()=>{setPrompt(FIRST_TEST_PROMPT);setConsent(false);}}>Prepare approved one-time test</Button>}</div>
  <p className="text-xs">Workflow presets prepare drafts only. During this release, only the approved engineering test can be sent if separately unlocked.</p>
  <form onSubmit={send} className="space-y-3">
   {!fixedFeature&&<label className="block">Assistant<select disabled={busy} className="field mt-1 w-full" value={feature} onChange={e=>{setFeature(e.target.value as AiFeature);setAnswer("");setMessage("");}}>{(Object.keys(AI_FEATURES) as AiFeature[]).map(f=><option key={f} value={f}>{AI_FEATURES[f].label}</option>)}</select></label>}
   <label className="block">Question<textarea className="field mt-1 w-full" rows={4} maxLength={1800} value={prompt} disabled={busy} onChange={e=>setPrompt(e.target.value)}/></label>
   <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/>I understand my question is sent to an external AI provider. I will not include personal identifiers, employee records, confidential contracts or credentials.</label>
   <Button type="submit" disabled={busy||!status.data?.enabled||!consent||feature!=="engineering"||prompt.trim()!==FIRST_TEST_PROMPT}>{busy?"Requesting answer…":"Ask assistant"}</Button>
  </form>
  {message&&<p role="status" className="text-sm">{message}</p>}
  {submitted&&<div className="ml-8 rounded-lg border border-border bg-muted p-3"><p className="text-xs font-medium">Your question</p><p className="whitespace-pre-wrap break-words text-sm">{submitted}</p></div>}
  {answer&&<div className="rounded border border-border p-3"><h3 className="mb-2 font-semibold">AI response</h3><p className="whitespace-pre-wrap break-words text-sm">{answer}</p></div>}
 </section>;
}
