import {createServerFn} from "@tanstack/react-start";
import {requireSupabaseAuth} from "@/integrations/supabase/auth-middleware";
import {FeedInput,FEED_SECTORS,normalizeTed,type FeedSector,type FeedNotice} from "@/lib/tender-feed";
const cache=new Map<FeedSector,{at:number;notices:FeedNotice[]}>();
const pending=new Map<FeedSector,Promise<{at:number;notices:FeedNotice[]}>>();
async function load(sector:FeedSector){
 const existing=cache.get(sector);
 if(existing&&Date.now()-existing.at<60000)return existing;
 const running=pending.get(sector);if(running)return running;
 const request=(async()=>{
  const response=await fetch("https://api.ted.europa.eu/v3/notices/search",{
   method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},
   body:JSON.stringify({query:FEED_SECTORS[sector].query+" SORT BY publication-date DESC",fields:["publication-number","notice-title","buyer-name","buyer-country","publication-date","deadline-receipt-tender-date-lot"],scope:"ACTIVE",limit:50,page:1,paginationMode:"PAGE_NUMBER"}),
   signal:AbortSignal.timeout(15000),redirect:"error",
  });
  if(!response.ok)throw new Error("TED unavailable");
  const raw=await response.text();if(raw.length>2000000)throw new Error("Response too large");
  const result={at:Date.now(),notices:normalizeTed(JSON.parse(raw))};cache.set(sector,result);return result;
 })();
 pending.set(sector,request);try{return await request;}finally{pending.delete(sector);}
}
export const searchTenderFeed=createServerFn({method:"POST"})
 .middleware([requireSupabaseAuth])
 .inputValidator((input:unknown)=>FeedInput.parse(input))
 .handler(async({data,context})=>{
  const owner=await context.supabase.rpc("is_platform_owner");
  if(owner.error||!owner.data)return {ok:false as const,message:"Founder access required."};
  try{const result=await load(data.sector);return {ok:true as const,...result};}
  catch{return {ok:false as const,message:"The official TED feed could not be loaded. Open the source portal or retry later."};}
 });
