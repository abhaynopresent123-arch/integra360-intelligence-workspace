import type {SupabaseClient} from "@supabase/supabase-js";
import {z} from "zod";
import {supabase} from "@/integrations/supabase/client";
import type {Database} from "@/integrations/supabase/types";
import {KnowledgeInput,knowledgeWings,type KnowledgeEntry,type KnowledgeInput} from "@/lib/knowledge-core";

// Staging-only flag; never an authorization mechanism. All queries use the existing
// authenticated client and database RLS. Do not use the admin client or secrets.
export const knowledgeStagingEnabled=import.meta.env["VITE_KNOWLEDGECORE_STAGING"]==="true";
type Wing=KnowledgeInput["wing"];
type AgreementStatus="pending"|"active"|"suspended"|"revoked";
type Note=KnowledgeEntry&{organization_id:string;created_at:string};
type Agreement={organization_id:string;agreement_reference:string;status:AgreementStatus;valid_from:string;valid_until:string;capital_bps:number;service_profit_bps:number;ai_markup_bps:number};
type Grant={organization_id:string;user_id:string;wing:Wing};
type Share={organization_id:string;note_id:string};
type Table<R,I,U=never>={Row:R;Insert:I;Update:U;Relationships:[]};
type CandidateDb={public:Omit<Database["public"],"Tables">&{Tables:Database["public"]["Tables"]&{
 knowledgecore_notes:Table<Note,KnowledgeInput&{organization_id:string},{status:"approved"|"withdrawn";rights_checked?:boolean;sanitized_checked?:boolean;accuracy_checked?:boolean}>;
 knowledgecore_agreements:Table<Agreement,Pick<Agreement,"organization_id"|"agreement_reference"|"status"|"valid_from"|"valid_until">,Partial<Pick<Agreement,"agreement_reference"|"status"|"valid_from"|"valid_until">>>;
 knowledgecore_grants:Table<Grant,Grant>;
 knowledgecore_shares:Table<Share,Share>;
}}};
// Candidate types are isolated until the managed schema is deployed and regenerated.
const db=supabase as unknown as SupabaseClient<CandidateDb>;
const noteSchema=KnowledgeInput.extend({id:z.string().uuid(),status:z.enum(["draft","approved","withdrawn"])}).strict();
const noteColumns="id,title,wing,source,summary,limitation,status" as const;
export async function requireKnowledgeSession(owner=false){
 if(!knowledgeStagingEnabled)throw Error("KnowledgeCore database preview is disabled.");
 const [user,aal,live]=await Promise.all([supabase.auth.getUser(),supabase.auth.mfa.getAuthenticatorAssuranceLevel(),supabase.rpc("session_is_live")]);
 if(user.error||!user.data.user||aal.error||aal.data?.currentLevel!=="aal2"||live.error||!live.data)throw Error("An active two-factor authenticated session is required.");
 if(owner){const o=await supabase.rpc("is_platform_owner");if(o.error||!o.data)throw Error("Founder authorization required.");}
}
export async function listKnowledge(org?:string):Promise<KnowledgeEntry[]>{
 await requireKnowledgeSession(Boolean(org));
 let q=db.from("knowledgecore_notes").select(noteColumns).order("created_at",{ascending:false}).limit(500);
 if(org)q=q.eq("organization_id",org);else q=q.eq("status","approved");
 const r=await q;if(r.error)throw r.error;
 return z.array(noteSchema).parse(r.data??[]);
}
export async function addKnowledge(org:string,inputs:KnowledgeInput[]){
 await requireKnowledgeSession(true);
 if(!inputs.length||inputs.length>100)throw Error("Import must contain 1–100 notes.");
 const rows=inputs.map(input=>({...KnowledgeInput.parse(input),organization_id:org}));
 const r=await db.from("knowledgecore_notes").insert(rows).select("id");
 if(r.error||r.data?.length!==rows.length)throw Error("Save not confirmed. Check the register before retrying.");
}
export async function reviewKnowledge(org:string,id:string,status:"approved"|"withdrawn",checks?:{rights:boolean;sanitized:boolean;accurate:boolean}){
 await requireKnowledgeSession(true);
 if(status==="approved"&&(!checks?.rights||!checks.sanitized||!checks.accurate))throw Error("Complete all review checks.");
 const payload=status==="approved"?{status,rights_checked:true,sanitized_checked:true,accuracy_checked:true}:{status};
 const r=await db.from("knowledgecore_notes").update(payload).eq("organization_id",org).eq("id",id).select("id").single();
 if(r.error||!r.data)throw Error("Review not confirmed.");
}
export async function ownerAccessData(){
 await requireKnowledgeSession(true);
 const [companies,members,agreements,grants,shares]=await Promise.all([
 supabase.from("organizations").select("id,name,status").eq("kind","partner").order("name"),
 supabase.from("user_roles").select("organization_id,user_id,status").eq("status","active"),
 db.from("knowledgecore_agreements").select("*").limit(500),
 db.from("knowledgecore_grants").select("organization_id,user_id,wing").limit(2000),
 db.from("knowledgecore_shares").select("organization_id,note_id").limit(2000),
 ]);
 if(companies.error||members.error||agreements.error||grants.error||shares.error)throw Error("Could not load access settings.");
 return {companies:companies.data??[],members:members.data??[],agreements:agreements.data??[],grants:grants.data??[],shares:shares.data??[]};
}
export async function saveAgreement(org:string,reference:string,from:string,until:string,existing:boolean){
 await requireKnowledgeSession(true);
 const ref=reference.trim();const start=new Date(from),end=new Date(until);
 if(!ref||ref.length>240||!Number.isFinite(+start)||!Number.isFinite(+end)||end<=start)throw Error("Enter an agreement reference and valid dates.");
 const payload={agreement_reference:ref,valid_from:start.toISOString(),valid_until:end.toISOString(),status:"pending" as const};
 const r=existing?await db.from("knowledgecore_agreements").update(payload).eq("organization_id",org).select("organization_id").single():await db.from("knowledgecore_agreements").insert({...payload,organization_id:org}).select("organization_id").single();
 if(r.error||!r.data)throw Error("Agreement save not confirmed.");
}
export async function setAgreementStatus(org:string,status:AgreementStatus){
 await requireKnowledgeSession(true);
 const r=await db.from("knowledgecore_agreements").update({status}).eq("organization_id",org).select("organization_id").single();
 if(r.error||!r.data)throw Error("Agreement status not confirmed.");
}
export async function changeKnowledgeGrant(org:string,user:string,wing:Wing,grant:boolean){
 await requireKnowledgeSession(true);z.enum(knowledgeWings).parse(wing);
 const r=grant?await db.from("knowledgecore_grants").insert({organization_id:org,user_id:user,wing}).select("user_id").single():await db.from("knowledgecore_grants").delete().eq("organization_id",org).eq("user_id",user).eq("wing",wing).select("user_id").single();
 if(r.error||!r.data)throw Error("Permission change not confirmed.");
}
export async function changeKnowledgeShare(org:string,note:string,share:boolean){
 await requireKnowledgeSession(true);
 const r=share?await db.from("knowledgecore_shares").insert({organization_id:org,note_id:note}).select("note_id").single():await db.from("knowledgecore_shares").delete().eq("organization_id",org).eq("note_id",note).select("note_id").single();
 if(r.error||!r.data)throw Error("Sharing change not confirmed.");
}
