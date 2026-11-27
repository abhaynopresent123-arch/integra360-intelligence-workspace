import {z} from "zod";
export const FEED_SECTORS={
 construction:{label:"Construction works",query:"classification-cpv=45*"},
 tunnels:{label:"Tunnels and underground works",query:'FT~"tunnel" AND classification-cpv=45*'},
 hydro:{label:"Hydropower and water infrastructure",query:'(FT~"hydropower" OR FT~"hydroelectric" OR FT~"water infrastructure") AND classification-cpv=45*'},
 staffing:{label:"Manpower and recruitment",query:"classification-cpv=796*"},
 engineering:{label:"Engineering consultancy",query:"classification-cpv=713*"},
} as const;
export type FeedSector=keyof typeof FEED_SECTORS;
export const FeedInput=z.object({organizationId:z.string().uuid(),sector:z.enum(["construction","tunnels","hydro","staffing","engineering"])}).strict();
export type FeedNotice={id:string;title:string;buyer:string|null;country:string|null;publicationDate:string|null;deadlineDates:string[];url:string};
const object=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
function strings(v:unknown):string[]{
 if(typeof v==="string")return v.trim()?[v.trim()]:[];
 if(Array.isArray(v))return v.flatMap(strings);
 return [];
}
function localized(v:unknown):string[]{
 const o=object(v);if(!o)return strings(v);
 const english=strings(o["eng"]);return english.length?english:Object.values(o).flatMap(strings);
}
function date(v:string){
 const raw=v.slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(raw)||!Number.isFinite(Date.parse(raw))||new Date(raw).toISOString().slice(0,10)!==raw)return null;
 return raw;
}
export function normalizeTed(raw:unknown):FeedNotice[]{
 const payload=object(raw);
 if(!payload||!Array.isArray(payload["notices"]))throw new Error("Unexpected TED response format");
 const seen=new Set<string>();const result:FeedNotice[]=[];
 for(const value of payload["notices"].slice(0,50)){
  const n=object(value);if(!n)continue;
  const id=strings(n["publication-number"])[0];
  const title=localized(n["notice-title"])[0];
  if(!id||!/^\d{1,10}-\d{4}$/.test(id)||!title||seen.has(id))continue;
  seen.add(id);
  const deadlineDates=[...new Set(strings(n["deadline-receipt-tender-date-lot"]).map(date).filter((d):d is string=>d!==null))].sort();
  result.push({id,title:title.slice(0,300),buyer:localized(n["buyer-name"]).join("; ").slice(0,300)||null,country:strings(n["buyer-country"]).join(", ").slice(0,120)||null,publicationDate:date(strings(n["publication-date"])[0]??""),deadlineDates,url:"https://ted.europa.eu/en/notice/"+id+"/html"});
 }
 return result;
}
export function deadlineLabel(dates:readonly string[],today:string){
 if(!dates.length)return "Deadline not supplied — verify original";
 if(dates.every(d=>d<today))return "Reported dates past — check amendments";
 if(dates.includes(today))return "Reported deadline today — verify exact time";
 return dates.length>1?"Multiple lot dates — verify each lot":"Reported date "+dates[0]+" — verify time zone";
}
