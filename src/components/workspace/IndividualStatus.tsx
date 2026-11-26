import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
export function IndividualStatus({email}:{email:string}){
 const q=useQuery({queryKey:["individual-verification",email],staleTime:0,gcTime:0,queryFn:async()=>{
  const result=await supabase.rpc("individual_verification");
  if(result.error)throw result.error;
  const v=result.data;
  if(!v||typeof v!=="object"||Array.isArray(v))throw new Error("Verification unavailable");
  return {email:v["email_verified"]===true,phone:v["phone_verified"]===true};
 }});
 return <section className="max-w-md space-y-3 rounded-xl border border-border p-4 text-left">
  <h2 className="font-semibold">Individual services · Not open yet</h2>
  <p className="text-sm text-muted-foreground">Both email and mobile verification will be required for individual services. This screen does not create a membership, activate AI or enable checkout.</p>
  {q.isPending?<p>Checking verification…</p>:q.isError||!q.data?<p>Verification service unavailable. <Button variant="outline" onClick={()=>void q.refetch()}>Retry</Button></p>:<dl className="space-y-2 text-sm"><div className="flex justify-between"><dt>Email verification</dt><dd>{q.data.email?"Verified":"Not verified"}</dd></div><div className="flex justify-between"><dt>Mobile verification</dt><dd>{q.data.phone?"Verified":"Not verified"}</dd></div></dl>}
  <p className="text-xs">Phone OTP enrollment, self-registration and paid services are pending.</p>
 </section>;
}
