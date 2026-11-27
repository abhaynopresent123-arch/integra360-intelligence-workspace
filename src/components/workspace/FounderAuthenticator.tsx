import {useState,type FormEvent} from "react";
import {useQuery} from "@tanstack/react-query";
import {ServiceArt} from "@/components/ui/ServiceArt";
import {Button} from "@/components/ui/button";
import {supabase} from "@/integrations/supabase/client";
import {useWorkspace} from "@/lib/workspace";
import {validTotp} from "@/lib/mfa-policy";
type Setup={id:string;secret:string};
export function FounderAuthenticator(){
 const ws=useWorkspace(),[setup,setSetup]=useState<Setup|null>(null),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const q=useQuery({queryKey:["founder-authenticator",ws.userId],enabled:ws.isOwner===true,queryFn:async()=>{
  const [f,a]=await Promise.all([supabase.auth.mfa.listFactors(),supabase.auth.mfa.getAuthenticatorAssuranceLevel()]);
  if(f.error||a.error)throw Error("Security status unavailable");
  return {count:f.data.totp.filter(x=>x.status==="verified").length,current:a.data.currentLevel};
 }});
 async function enroll(){if(busy||setup||!ws.isOwner||q.data?.count!==0)return;setBusy(true);setMessage("");try{
  const owner=await supabase.rpc("is_platform_owner");if(owner.error||owner.data!==true)throw Error();
  const r=await supabase.auth.mfa.enroll({factorType:"totp",friendlyName:"Integra360 "+new Date().toISOString().slice(0,19)});if(r.error||!r.data||!r.data.totp.secret)throw Error();
  setSetup({id:r.data.id,secret:r.data.totp.secret});
 }catch{setMessage("Setup could not start. Check that authenticator enrollment is enabled in Supabase.");}finally{setBusy(false);}}
 async function verify(e:FormEvent){e.preventDefault();if(!setup||busy||!validTotp(code))return;setBusy(true);setMessage("");try{
  const c=await supabase.auth.mfa.challenge({factorId:setup.id});if(c.error||!c.data)throw Error();
  const v=await supabase.auth.mfa.verify({factorId:setup.id,challengeId:c.data.id,code:code.trim()});if(v.error)throw Error();
  setSetup(null);setCode("");await q.refetch();setMessage("Authenticator verified. Keep your authenticator safe and test a fresh sign-in before mandatory enforcement.");
 }catch{setCode("");setMessage("Verification not confirmed. Check your six-digit code and try again.");}finally{setBusy(false);}}
 async function cancel(){if(!setup||busy)return;setBusy(true);setMessage("");try{
  const r=await supabase.auth.mfa.unenroll({factorId:setup.id});if(r.error)throw Error();
  setSetup(null);setCode("");setMessage("Unverified setup cancelled.");
 }catch{setMessage("Cancellation not confirmed. Do not remove any verified authenticator.");}finally{setBusy(false);}}
 if(!ws.isOwner)return null;
 return <section id="login-security" className="space-y-3 rounded-xl border border-border bg-card p-4"><header className="flex items-center gap-3"><ServiceArt kind="access" className="size-12"/><div><h2 className="font-display text-2xl">Login security</h2><p className="text-sm text-muted-foreground">Add a free authenticator app code to your password.</p></div></header><p className="text-sm">{q.isPending?"Checking authenticator…":q.isError?"Security status unavailable.":q.data?.count? "Authenticator verified · "+q.data.current:"No verified authenticator yet."}</p><p className="text-xs">Enrollment is voluntary for this protected release. The workspace asks for a verified factor on later logins; mandatory database enforcement will be introduced only after successful sign-in and recovery testing. Do not share setup codes or passwords, including in screenshots.</p>{q.data?.count===0&&!setup&&<Button disabled={busy} onClick={()=>void enroll()}>Set up authenticator</Button>}{setup&&<form onSubmit={verify} className="space-y-3 rounded-lg border border-border p-3"><p className="text-sm">In your authenticator app, add a time-based account named Integra360. Enter this setup key manually. Keep it private.</p><details><summary className="cursor-pointer text-primary">Reveal private setup key</summary><code className="mt-2 block break-all select-all text-sm">{setup.secret}</code></details><label className="block">Six-digit authenticator code<input className="field mt-1" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))} disabled={busy}/></label><div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy||!validTotp(code)}>Verify setup</Button><Button type="button" variant="outline" disabled={busy} onClick={()=>void cancel()}>Cancel unverified setup</Button></div></form>}<p role="status" className="text-sm">{message}</p><Button variant="outline" disabled={busy} onClick={()=>void q.refetch()}>Refresh status</Button></section>;
}
