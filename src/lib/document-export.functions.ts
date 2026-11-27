import {createServerFn} from "@tanstack/react-start";
import {requireSupabaseAuth} from "@/integrations/supabase/auth-middleware";
import {DocumentInput,buildDocument} from "@/lib/document-export";
export const exportFounderDraft=createServerFn({method:"POST"})
 .middleware([requireSupabaseAuth])
 .inputValidator((input:unknown)=>DocumentInput.parse(input))
 .handler(async({data,context})=>{
  const owner=await context.supabase.rpc("is_platform_owner");
  if(owner.error||!owner.data)return {ok:false as const,message:"Founder access required."};
  const file=buildDocument(data);
  let binary="";
  for(const byte of file.bytes)binary+=String.fromCharCode(byte);
  return {ok:true as const,base64:btoa(binary),mime:file.mime,extension:file.extension};
 });
