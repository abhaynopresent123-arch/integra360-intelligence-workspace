import {useQuery,useQueryClient} from "@tanstack/react-query";
import {useState,type ReactNode,type FormEvent} from "react";
import {useNavigate} from "@tanstack/react-router";
import {Logo} from "@/components/site/Logo";
import {ServiceArt} from "@/components/ui/ServiceArt";
import {Button} from "@/components/ui/button";
import {supabase} from "@/integrations/supabase/client";
import {mfaScreen,validTotp} from "@/lib/mfa-policy";
export function AuthenticatorGate({children}:{children:ReactNode}){
 const qc=useQueryClient(),navigate=useNavigate();
 const [factor,setFactor]=useState(""),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const q=useQuery({queryKey:["authenticator-gate"],staleTime:0,refetchOnMount:"always",refetchOnWindowFocus:true,queryFn:async()=>{
  const [a,f]=await Promise.all([supabase.auth.mfa.getAuthenticatorAssuranceLevel(),supabase.auth.mfa.listFactors()]);
  if(a.error||f.error||!a.data||!f.data)throw Error("Could not check login security");
  const screen=mfaScreen(a.data.currentLevel,a.data.nextLevel);
  const factors=f.data.totp.filter(x=>x.status==="verified").map(x=>({id:x.id,label:x.friendly_name||"Authenticator app"}));
  return {screen,factors};
 }});
 async function signOut(){setBusy(true);try{await qc.cancelQueries();await supabase.auth.signOut();qc.clear();void navigate({to:"/auth",replace:true});}finally{setBusy(false);}}
 async function verify(e:FormEvent){e.preventDefault();if(busy||!validTotp(code))return;const id=factor||q.data?.factors[0]?.id;if(!id||!q.data?.factors.some(x=>x.id===id))return;
  setBusy(true);setMessage("");try{
   const c=await supabase.auth.mfa.challenge({factorId:id});if(c.error||!c.data)throw Error();
   const v=await supabase.auth.mfa.verify({factorId:id,challengeId:c.data.id,code:code.trim()});if(v.error)throw Error();
   const a=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();if(a.error||a.data.currentLevel!=="aal2")throw Error();
   setCode("");window.location.reload();
  }catch{setCode("");setMessage("Verification failed. Check the authenticator code and try again.");}finally{setBusy(false);}
 }
 if(q.isFetchedAfterMount&&!q.isError&&q.data?.screen==="allow")return <>{children}</>;
 const challenge=q.isFetchedAfterMount&&!q.isError&&q.data?.screen==="challenge"&&q.data.factors.length>0;
 return <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-blueprint p-5"><Logo/><section className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-6"><ServiceArt kind="access"/><h1 className="font-display text-3xl">Verify your login</h1>{q.isPending||!q.isFetchedAfterMount&&!q.isError?<p>Checking account security…</p>:challenge?<form onSubmit={verify} className="space-y-3"><p className="text-sm">Enter the six-digit code from your authenticator app.</p><label className="block">Authenticator<select className="field mt-1" value={factor||q.data?.factors[0]?.id||""} disabled={busy} onChange={e=>setFactor(e.target.value)}>{q.data?.factors.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select></label><label className="block">Verification code<input className="field mt-1" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} disabled={busy} onChange={e=>setCode(e.target.value.replace(/\D/g,""))}/></label><Button type="submit" disabled={busy||!validTotp(code)}>Verify and open workspace</Button></form>:<><p role="alert">Login verification is unavailable. Do not bypass this screen. Try again or contact the account administrator.</p><Button variant="outline" disabled={busy} onClick={()=>void q.refetch()}>Check again</Button></>}<p role="status" className="text-sm">{message}</p><Button variant="outline" disabled={busy} onClick={()=>void signOut()}>Sign out</Button></section></main>;
}
