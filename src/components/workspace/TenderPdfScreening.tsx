import {useState,useRef} from "react";
import {createClientOnlyFn} from "@tanstack/react-start";
import {Button} from "@/components/ui/button";
import {pageExcerpts,type PdfPageText} from "@/lib/tender-pdf";
const readLocalPdf=createClientOnlyFn(async (file:File)=>{
 const {extractTenderPdf}=await import("@/lib/tender-pdf.client");
 return extractTenderPdf(file);
});
export function TenderPdfScreening(){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [result,setResult]=useState<{pages:PdfPageText[];totalPages:number;truncated:boolean}|null>(null);
 const input=useRef<HTMLInputElement>(null);
 async function read(file:File){
  if(busy)return;setBusy(true);setResult(null);setMessage("");
  try{const data=await readLocalPdf(file);setResult(data);if(!data.pages.some(p=>p.text.trim()))setMessage("No readable text found. Scanned PDFs need OCR; use the manual text screening option.");}
  catch{setMessage("PDF could not be processed. Check size, password protection, document format and browser compatibility. You can still paste text manually.");}
  finally{setBusy(false);if(input.current)input.current.value="";}
 }
 const excerpts=result?pageExcerpts(result.pages):[];
 return <section className="space-y-3 rounded border border-border p-3"><h3 className="font-semibold">Local PDF requirement screening</h3><p className="text-xs text-muted-foreground">Select a text-based PDF (15 MiB, first 60 pages, 120,000 characters maximum; up to 20,000 per page). The file is read in your browser; no upload, storage, OCR or AI request. Verify all excerpts and original page numbering.</p><label className="block text-sm">Choose tender PDF<input ref={input} type="file" accept=".pdf,application/pdf" disabled={busy} className="field mt-1 w-full" onChange={e=>{const f=e.target.files?.[0];if(f)void read(f);}}/></label><p role="status">{busy?"Extracting text locally…":message}</p>{result&&<><p className="text-sm">Processed {result.pages.length} of {result.totalPages} PDF pages. {result.truncated?"Partial result — limits reached; review remaining text separately.":"Extraction completed within limits; text order and completeness may vary."}</p>{excerpts.map(x=><div key={x.label}><h4 className="font-medium">{x.label}</h4>{x.excerpts.length?x.excerpts.map((e,i)=><p className="break-words text-sm" key={i}>PDF page {e.page}: {e.text}</p>):<p className="text-xs text-muted-foreground">No matching excerpt found — not proof of absence.</p>}</div>)}<Button variant="outline" onClick={()=>{setResult(null);setMessage("Local extracted text cleared.");}}>Clear PDF result</Button></>}</section>;
}
