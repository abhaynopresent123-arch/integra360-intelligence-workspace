import { z } from "zod";
export const SERVICE_TYPES = {
  manual_labour: "General labour / manual services",
  skilled_trades: "Skilled trades / construction",
  site_staff: "Site staff / workforce outsourcing",
  machine_operators: "Machine operators",
  other: "Other physical / facility services",
} as const;
export const SERVICE_STATUSES = ["new","assigned","in_progress","closed"] as const;
const date = z.string().refine(v=>!v||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v),"Invalid start date");
export const ServiceSchema = z.object({
  name:z.string().trim().min(1).max(120),
  phone:z.string().trim().regex(/^[0-9+() -]{7,20}$/).refine(v=>v.replace(/\D/g,"").length>=7,"Enter a valid phone number"),
  email:z.union([z.literal(""),z.string().trim().email().max(254)]),
  location:z.string().trim().min(2).max(200),
  service_type:z.enum(["manual_labour","skilled_trades","site_staff","machine_operators","other"]),
  workers_needed:z.string().refine(v=>!v||(/^\d+$/.test(v)&&Number(v)>=1&&Number(v)<=5000),"Enter 1–5000 workers"),
  start_date:date,
  details:z.string().trim().min(10).max(4000),
});
export function servicePayload(input:unknown){
  const p=ServiceSchema.parse(input);
  return {...p,email:p.email||null,workers_needed:p.workers_needed?Number(p.workers_needed):null,start_date:p.start_date||null};
}
export function assignmentPayload(org:string,status:string,notes:string){
  if(!(SERVICE_STATUSES as readonly string[]).includes(status))throw new Error("Invalid request status");
  if((status==="assigned"||status==="in_progress")&&!org)throw new Error("Select the responsible company first.");
  if(status==="new"&&org)throw new Error("Use Assigned for an allocated request.");
  if(notes.length>4000)throw new Error("Notes are too long.");
  return {assigned_org_id:org||null,status,owner_notes:notes.trim()||null};
}
