import { useState,type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { SERVICE_TYPES,servicePayload } from "@/lib/service-enquiries";
const field="field mt-2 w-full";
export function ServiceRequest(){
  const [busy,setBusy]=useState(false);
  const [sent,setSent]=useState(false);
  const [error,setError]=useState("");
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return;
    const form=new FormData(e.currentTarget);
    if(form.get("service_website"))return;
    setBusy(true);setError("");
    try{
      const payload=servicePayload(Object.fromEntries(form.entries()));
      const result=await supabase.from("service_enquiries").insert(payload);
      if(result.error)throw new Error("Your request could not be saved. Please retry.");
      setSent(true);
    }catch(e){setError(e instanceof Error?e.message:"Unable to send request.");}
    finally{setBusy(false);}
  }
  return <section className="scroll-mt-24 mx-auto max-w-2xl px-5 pb-16" id="physical-services">
    <h2 className="mb-3 font-display text-3xl">Need workers or construction help?</h2>
    <p className="mb-6 text-muted-foreground">Individuals, firms, contractors and government offices can ask for labour, skilled workers, site staff and construction help. Sending this form does not confirm a price, booking or contract.</p>
    {sent?<div role="status" className="rounded-xl border border-primary p-6">Your service request has been received for review. <Button variant="outline" onClick={()=>setSent(false)}>Send another request</Button></div>:
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-border bg-card p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label>Name<input className={field} name="name" required maxLength={120} autoComplete="name"/></label>
        <label>Phone<input className={field} name="phone" type="tel" required maxLength={20} autoComplete="tel"/></label>
        <label>Email (optional)<input className={field} name="email" type="email" maxLength={254} autoComplete="email"/></label>
        <label>Work site / town / country<input className={field} name="location" required minLength={2} maxLength={200}/></label>
        <label>Type of work<select className={field} name="service_type">{Object.entries(SERVICE_TYPES).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
        <label>Workers needed (optional)<input className={field} name="workers_needed" type="number" min={1} max={5000} step={1}/></label>
        <label>When should work start? (optional)<input className={field} name="start_date" type="date"/></label>
      </div>
      <label className="block">Tell us about the work and your company (if any)<textarea className={field} name="details" required minLength={10} maxLength={4000} rows={5}/></label>
      <div hidden><input name="service_website" tabIndex={-1} autoComplete="off"/></div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" required/>I agree that Integra360 may use these details to respond and share necessary information with an authorized service partner for this request. Do not include confidential documents or sensitive worker information.</label>
      <p className="text-xs text-muted-foreground">Read our <a href="/about#privacy" className="underline">privacy notice</a> and <a href="/about#terms" className="underline">website terms</a>.</p>
      {error&&<p role="alert" className="break-words text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={busy}>{busy?"Sending…":"Send work request"}</Button>
    </form>}
  </section>;
}
