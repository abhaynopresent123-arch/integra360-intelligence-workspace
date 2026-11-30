import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { FIRST_TEST_PROMPT,requestPermitted } from "@/lib/ai-operations";
import { AiInput,AI_FEATURES } from "@/lib/ai-input";

// Global runtime gate AND database owner controls must both be enabled.
// Never put provider credentials in VITE_* variables or return them to clients.
export const AI_FEATURES_ENABLED = false; // Legacy tender assistant stays disabled.
function providerConfigured(){
 return process.env["INTEGRA_AI_ENABLED"]==="true"&&Boolean(process.env["OPENAI_API_KEY"]&&process.env["INTEGRA_AI_MODEL"]);
}
export const getAiIntegrationStatus=createServerFn({method:"GET"})
 .middleware([requireSupabaseAuth])
 .handler(async({context})=>{
  const owner=await context.supabase.rpc("is_platform_owner");
  if(context.claims.aal!=="aal2"||owner.error||!owner.data)return {enabled:false,message:"Founder-only AI beta.",budget:null};
  const gate=await context.supabase.from("ai_release_gate").select("mode,consumed").eq("id",true).single();
  const settings=await context.supabase.from("platform_settings").select("ai_enabled").eq("id",true).single();
  const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
  const budgetResult=await supabaseAdmin.rpc("ai_budget_status",{_model:process.env["INTEGRA_AI_MODEL"]??""});
  const budget=z.object({configured:z.boolean(),monthly_paise:z.number().int().nonnegative(),reserved_paise:z.number().int().nonnegative(),legacy_usage:z.boolean()}).safeParse(budgetResult.data);
  const enabled=!gate.error&&requestPermitted(gate.data)&&providerConfigured()&&!settings.error&&settings.data?.ai_enabled===true&&!budgetResult.error&&budget.success&&budget.data.configured&&!budget.data.legacy_usage&&budget.data.reserved_paise<budget.data.monthly_paise;
  return {enabled,message:enabled?"One controlled engineering test is available.":"AI is locked, test already consumed, or provider/budget not configured.",budget:budget.success?budget.data:null};
 });
const AssistInput=z.object({tenderId:z.string().uuid()});
export const requestTenderAssist=createServerFn({method:"POST"})
 .middleware([requireSupabaseAuth])
 .inputValidator((input:unknown)=>AssistInput.parse(input))
 .handler(async({data,context})=>{
  const {data:tender,error}=await context.supabase.from("tenders").select("id").eq("id",data.tenderId).maybeSingle();
  if(error||!tender)throw new Error("Tender not found.");
  return {status:"not_enabled" as const,summary:null};
 });
export const askBusinessAI=createServerFn({method:"POST"})
 .middleware([requireSupabaseAuth])
 .inputValidator((input:unknown)=>AiInput.parse(input))
 .handler(async({data,context})=>{
  const owner=await context.supabase.rpc("is_platform_owner");
  if(context.claims.aal!=="aal2"||owner.error||!owner.data)return {ok:false as const,message:"Founder-only AI beta."};
  if(data.feature!=="engineering"||data.prompt!==FIRST_TEST_PROMPT)return {ok:false as const,message:"Only the approved hypothetical engineering test is permitted during this release."};
  if(!providerConfigured())return {ok:false as const,message:"AI is not configured or is disabled."};
  const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
  const reserved=await supabaseAdmin.rpc("ai_reserve_budget",{_user_id:context.userId,_feature:data.feature,_model:process.env["INTEGRA_AI_MODEL"]!});
  if(reserved.error||!reserved.data)return {ok:false as const,message:"AI is disabled, a usage limit was reached, or quota setup is incomplete."};
  const id=reserved.data;
  let ok=false,inputTokens=0,outputTokens=0;
  try{
   const quota=await supabaseAdmin.from("ai_usage").select("reserved_tokens").eq("id",id).eq("user_id",context.userId).single();
   if(quota.error||!quota.data)throw new Error("Quota unavailable");
   const max=quota.data.reserved_tokens-2500;
   if(!Number.isInteger(max)||max<200||max>4000)throw new Error("Invalid limit");
   // Recheck the caller immediately before the billable call.
   const live=await context.supabase.rpc("is_platform_owner");
   if(live.error||!live.data)throw new Error("Session not authorized");
   const response=await fetch("https://api.openai.com/v1/responses",{
    method:"POST",headers:{"Authorization":"Bearer "+process.env["OPENAI_API_KEY"],"Content-Type":"application/json"},
    body:JSON.stringify({model:process.env["INTEGRA_AI_MODEL"],instructions:"You are Integra360's educational assistant. Do not claim to perform external actions. No access to private records or live legal sources. "+AI_FEATURES[data.feature].instructions,input:data.prompt,max_output_tokens:max,store:false,service_tier:"default"}),
    signal:AbortSignal.timeout(25000),
   });
   if(!response.ok)throw new Error("Provider unavailable");
   const result=await response.json() as {status?:string;output?:{content?:{type?:string;text?:string}[]}[];usage?:{input_tokens?:number;output_tokens?:number}};
   const token=(n:unknown)=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0&&n<=2147483647?n:0;
   inputTokens=token(result.usage?.input_tokens);outputTokens=token(result.usage?.output_tokens);
   const answer=result.output?.flatMap(item=>item.content??[]).filter(item=>item.type==="output_text"&&typeof item.text==="string").map(item=>item.text).join("\n").trim();
   if(!answer)throw new Error("No response");
   ok=true;
   return {ok:true as const,answer,partial:result.status!=="completed"};
  }catch{
   return {ok:false as const,message:"AI could not answer. The attempt may still count toward usage. Review charges before another attempt."};
  }finally{
   // No client-controlled accounting; reservations remain charged even if completion fails.
   try{await supabaseAdmin.rpc("ai_complete_server",{_id:id,_user_id:context.userId,_ok:ok,_input_tokens:inputTokens,_output_tokens:outputTokens});}catch{/* reservation still counts */}
  }
 });
