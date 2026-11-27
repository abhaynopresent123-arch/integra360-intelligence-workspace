import {PDF_LIMITS,validPdfHeader,type PdfPageText} from "./tender-pdf";
export async function extractTenderPdf(file:File){
 if(file.size===0||file.size>PDF_LIMITS.bytes)throw new Error("Select a PDF no larger than 15 MiB.");
 const data=new Uint8Array(await file.arrayBuffer());
 if(!validPdfHeader(data))throw new Error("File does not have a recognized PDF header.");
 const [pdf,worker]=await Promise.all([import("pdfjs-dist"),import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
 pdf.GlobalWorkerOptions.workerSrc=worker.default;
 const task=pdf.getDocument({data,disableFontFace:true,useSystemFonts:false,useWorkerFetch:false,stopAtErrors:true});
 let timeout:ReturnType<typeof setTimeout>|undefined;
 const extract=async()=>{
  const doc=await task.promise;
  const pages:PdfPageText[]=[];let chars=0,truncated=false;
  for(let i=1;i<=Math.min(doc.numPages,PDF_LIMITS.pages);i++){
   const page=await doc.getPage(i);
   const result=await page.getTextContent();
   let text="";
   for(const item of result.items){
    if(!("str" in item))continue;
    const part=item.str+(item.hasEOL?"\n":" ");
    const remaining=Math.min(20000-text.length,PDF_LIMITS.characters-chars-text.length);
    if(remaining<=0){truncated=true;break;}
    text+=part.slice(0,remaining);
    if(part.length>remaining){truncated=true;break;}
   }
   pages.push({page:i,text});chars+=text.length;page.cleanup();
   if(chars>=PDF_LIMITS.characters){truncated=true;break;}
  }
  return {pages,totalPages:doc.numPages,truncated:truncated||pages.length<doc.numPages};
 };
 try{return await Promise.race([extract(),new Promise<never>((_,reject)=>{timeout=setTimeout(()=>reject(new Error("PDF processing time limit reached.")),PDF_LIMITS.seconds*1000);})]);}
 finally{if(timeout)clearTimeout(timeout);void task.destroy().catch(()=>{});}
}
