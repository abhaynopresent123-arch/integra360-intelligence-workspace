export const WINGS = {
  engineering: {label:"Civil & engineering", categories:["Work contract","BOQ / estimate","Site progress","Measurement / billing","Equipment","Quality / safety","Maintenance"]},
  hr: {label:"HR & manpower", categories:["Employee register","Manpower requirement","Deployment","Attendance summary","Wage record","Leave / grievance","Safety training"]},
  legal: {label:"Legal & compliance", categories:["Agreement","Work order","Notice / correspondence","Compliance obligation","Licence / registration","Contract review"]},
  finance: {label:"Finance & accounts", categories:["Invoice","Receipt","Expense","Budget","Payable","Receivable","Project cost"]},
} as const;
export type Wing=keyof typeof WINGS;
export const RECORD_STATUSES=["open","in_progress","closed"] as const;
export type RecordForm={title:string;category:string;reference:string;party:string;record_date:string;amount:string;currency:string;status:string;notes:string;project_id:string};
export const emptyRecord=():RecordForm=>({title:"",category:"",reference:"",party:"",record_date:"",amount:"",currency:"",status:"open",notes:"",project_id:""});
export function recordPayload(form:RecordForm,wing:Wing){
  const title=form.title.trim();
  if(!title||title.length>300) throw new Error("Enter a title of 1–300 characters.");
  const category=form.category.trim();
  if(category && !(WINGS[wing].categories as readonly string[]).includes(category)) throw new Error("Select a valid category.");
  const amount=form.amount.trim();
  const currency=form.currency.trim().toUpperCase();
  if(amount && (!/^\d{1,16}(\.\d{1,2})?$/.test(amount)||!Number.isFinite(Number(amount)))) throw new Error("Enter a non-negative amount with up to two decimal places.");
  if(Boolean(amount)!==Boolean(currency)|| (currency&&!/^[A-Z]{3}$/.test(currency))) throw new Error("Amount and three-letter currency must be provided together.");
  if(!(RECORD_STATUSES as readonly string[]).includes(form.status)) throw new Error("Invalid record status.");
  if(form.reference.length>120||form.party.length>300||form.notes.length>10000) throw new Error("Record text exceeds the permitted length.");
  if(form.record_date && (!/^\d{4}-\d{2}-\d{2}$/.test(form.record_date)||!Number.isFinite(Date.parse(form.record_date))||new Date(form.record_date).toISOString().slice(0,10)!==form.record_date)) throw new Error("Enter a valid record date.");
  return {title,category:category||null,reference:form.reference.trim()||null,party:form.party.trim()||null,record_date:form.record_date||null,amount:amount?Number(amount):null,currency:currency||null,status:form.status,notes:form.notes.trim()||null,project_id:form.project_id||null};
}
