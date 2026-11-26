import {useState} from "react";
import {useServerFn} from "@tanstack/react-start";
import {Button} from "@/components/ui/button";
import {exportFounderDraft} from "@/lib/document-export.functions";
import {useWorkspace} from "@/lib/workspace";
import {DocumentInput,type DraftDocument} from "@/lib/document-export";
const templates={
 hr:[
  {title:"Manpower requirement",body:"Project / location:\nRole / trade:\nNumber of workers:\nProposed start date:\nDuration:\nQualifications and safety requirements:\nApproval / review:"},
  {title:"Appointment letter draft",body:"Employer:\nEmployee reference:\nPosition:\nWork location:\nStart date:\nPay and working hours:\nApplicable terms and conditions:\nAuthorized signatory (after review):"},
  {title:"Attendance summary",body:"Project:\nReporting period:\nEmployee reference:\nScheduled days:\nDays worked:\nLeave / absence:\nReviewed by:"},
 ],
 legal:[
  {title:"Contract review checklist",body:"Parties:\nContract reference:\nScope and deliverables:\nPayment terms:\nKey obligations and deadlines:\nRisk and dispute clauses:\nJurisdiction:\nOutstanding issues for qualified review:"},
  {title:"Work order draft",body:"Client:\nContractor:\nReference:\nScope:\nPrice and currency:\nCompletion schedule:\nAcceptance criteria:\nSafety and compliance responsibilities:\nApproval (after review):"},
  {title:"Compliance review record",body:"Jurisdiction:\nObligation / requirement:\nResponsible party:\nEvidence or reference:\nDue date:\nStatus:\nQualified review required:"},
 ],
} as const;
export function DocumentStudio(){
 const ws=useWorkspace(),generate=useServerFn(exportFounderDraft);
 const [wing,setWing]=useState<"hr"|"legal">("hr");
 const [title,setTitle]=useState("");
 const [body,setBody]=useState("");
 const [format,setFormat]=useState<DraftDocument["format"]>("docx");
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 async function download(){
  if(busy||!ws.isOwner)return;
  const parsed=DocumentInput.safeParse({title,wing,body,format});
  if(!parsed.success){setMessage("Enter a title and document text within the permitted lengths.");return;}
  setBusy(true);setMessage("");
  try{
   const file=await generate({data:parsed.data});
   if(!file.ok){setMessage(file.message);return;}
   const bytes=Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0));
   const url=URL.createObjectURL(new Blob([bytes],{type:file.mime}));
   const a=document.createElement("a");
   a.href=url;a.download="integra360-draft."+file.extension;
   document.body.append(a);a.click();a.remove();
   window.setTimeout(()=>URL.revokeObjectURL(url),30000);
   setMessage(format==="html"?"Printable HTML downloaded. Open it and use Print → Save as PDF.":"Draft download requested.");
  }catch{setMessage("Export could not be completed. Try again.");}finally{setBusy(false);}
 }
 if(!ws.isOwner)return null;
 return <section className="space-y-3 rounded-xl border border-border p-4">
  <h2 className="font-display text-2xl">Document studio · Founder beta</h2>
  <p className="text-sm text-muted-foreground">Manual, editable drafts for human review. No AI generation, payment, permanent storage, customer delivery or automatic legal/payroll compliance. Use test data only during beta.</p>
  <label className="block">Wing<select className="field mt-1 w-full" value={wing} disabled={busy} onChange={e=>{setWing(e.target.value as "hr"|"legal");setTitle("");setBody("");setMessage("");}}><option value="hr">HR & manpower</option><option value="legal">Legal</option></select></label>
  <div className="flex flex-wrap gap-2">{templates[wing].map(t=><Button key={t.title} type="button" variant="outline" size="sm" disabled={busy} onClick={()=>{if(body&&!window.confirm("Replace the current draft?"))return;setTitle(t.title);setBody(t.body);setMessage("");}}>{t.title}</Button>)}</div>
  <label className="block">Title<input className="field mt-1 w-full" maxLength={120} value={title} disabled={busy} onChange={e=>setTitle(e.target.value)}/></label>
  <label className="block">Draft content<textarea className="field mt-1 w-full" rows={10} maxLength={12000} value={body} disabled={busy} onChange={e=>setBody(e.target.value)}/></label>
  <label className="block">Format<select className="field mt-1 w-full" value={format} disabled={busy} onChange={e=>setFormat(e.target.value as DraftDocument["format"])}><option value="docx">Word (.docx)</option><option value="xlsx">Excel (.xlsx) — text register</option><option value="csv">CSV — text register</option><option value="html">Printable HTML (Save as PDF in browser)</option></select></label>
  <Button type="button" disabled={busy||!title.trim()||!body.trim()} onClick={()=>void download()}>{busy?"Preparing draft…":"Export draft"}</Button>
  <p role="status" className="text-sm">{message}</p>
 </section>;
}
