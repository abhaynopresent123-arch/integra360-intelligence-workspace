import {screenText} from "./tender-qualification";
export const PDF_LIMITS={bytes:15*1024*1024,pages:60,characters:120000,seconds:45} as const;
export type PdfPageText={page:number;text:string};
export function validPdfHeader(bytes:Uint8Array){return new TextDecoder().decode(bytes.subarray(0,1024)).includes("%PDF-");}
export function pageExcerpts(pages:readonly PdfPageText[]){
 const found=new Map<string,{page:number;text:string}[]>();
 for(const p of pages.slice(0,PDF_LIMITS.pages)){
  for(const result of screenText(p.text)){
   const existing=found.get(result.label)??[];
   for(const text of result.excerpts){if(existing.length<12)existing.push({page:p.page,text});}
   found.set(result.label,existing);
  }
 }
 return [...found].map(([label,excerpts])=>({label,excerpts}));
}
