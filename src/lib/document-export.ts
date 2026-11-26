import {z} from "zod";
export const DocumentInput=z.object({
 title:z.string().trim().min(1).max(120),
 wing:z.enum(["hr","legal"]),
 body:z.string().trim().min(1).max(12000),
 format:z.enum(["csv","docx","xlsx","html"]),
});
export type DraftDocument=z.infer<typeof DocumentInput>;
const encoder=new TextEncoder();
const escapeXml=(v:string)=>v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
const notice="DRAFT — for human review; not a certified or executed document.";
const rows=(d:DraftDocument)=>[["Integra360",d.wing==="hr"?"HR & Manpower":"Legal"],["Title",d.title],["Review status",notice],...d.body.split(/\r?\n/).map((line,i)=>[String(i+1),line])];
export function csvCell(value:string){
 // Escape spreadsheet formula injection, including leading whitespace/control characters.
 const safe=/^[\s\uFEFF]*[=+@-]/.test(value)||/^[\t\r\n]/.test(value)?"'"+value:value;
 return '"'+safe.replace(/"/g,'""')+'"';
}
function crc32(bytes:Uint8Array){
 let crc=0xffffffff;
 for(const byte of bytes){crc^=byte;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
 return (crc^0xffffffff)>>>0;
}
// Minimal stored ZIP, sufficient for small text-only OOXML documents; no external relationships or macros.
export function zipStored(files:Record<string,string>):Uint8Array<ArrayBuffer>{
 const chunks:Uint8Array[]=[];const central:Uint8Array[]=[];let offset=0,centralSize=0;
 for(const [name,content] of Object.entries(files)){
  const n=encoder.encode(name),data=encoder.encode(content),crc=crc32(data);
  const local=new Uint8Array(30+n.length),l=new DataView(local.buffer);
  l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint16(12,33,true);
  l.setUint32(14,crc,true);l.setUint32(18,data.length,true);l.setUint32(22,data.length,true);l.setUint16(26,n.length,true);local.set(n,30);
  const header=new Uint8Array(46+n.length),c=new DataView(header.buffer);
  c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(14,33,true);
  c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,n.length,true);c.setUint32(42,offset,true);header.set(n,46);
  chunks.push(local,data);central.push(header);offset+=local.length+data.length;centralSize+=header.length;
 }
 const end=new Uint8Array(22),e=new DataView(end.buffer);
 e.setUint32(0,0x06054b50,true);e.setUint16(8,central.length,true);e.setUint16(10,central.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
 const result=new Uint8Array(offset+centralSize+22);let pos=0;
 for(const chunk of [...chunks,...central,end]){result.set(chunk,pos);pos+=chunk.length;}
 return result;
}
const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const relns="http://schemas.openxmlformats.org/package/2006/relationships";
const offrel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const contentType=(part:string,type:string,extra="")=>xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/'+part+'" ContentType="'+type+'"/>'+extra+'</Types>';
const rootRel=(target:string)=>xml+'<Relationships xmlns="'+relns+'"><Relationship Id="rId1" Type="'+offrel+'/officeDocument" Target="'+target+'"/></Relationships>';
const wordNs="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const sheetNs="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
export function buildDocument(input:DraftDocument){
 const d=DocumentInput.parse(input);
 if(d.format==="csv")return {mime:"text/csv;charset=utf-8",extension:"csv",bytes:encoder.encode("\uFEFF"+rows(d).map(row=>row.map(csvCell).join(",")).join("\r\n"))};
 if(d.format==="html")return {mime:"text/html;charset=utf-8",extension:"html",bytes:encoder.encode('<!doctype html><html lang="en"><meta charset="utf-8"><title>'+escapeXml(d.title)+'</title><style>@page{margin:20mm}body{font:12pt system-ui;max-width:800px;margin:30px auto;padding:15px}h1{font-size:20pt}p{white-space:pre-wrap;overflow-wrap:anywhere}.notice{border-bottom:1px solid #888;padding-bottom:12px;color:#555}</style><h2>Integra360</h2><h1>'+escapeXml(d.title)+'</h1><p class="notice">'+escapeXml(notice)+'</p><p>'+escapeXml(d.body)+'</p></html>')};
 if(d.format==="docx"){
  const paragraphs=["Integra360",d.title,notice,...d.body.split(/\r?\n/)].map((p,i)=>'<w:p><w:r>'+(i<2?'<w:rPr><w:b/><w:sz w:val="'+(i===0?32:28)+'"/></w:rPr>':'')+'<w:t xml:space="preserve">'+escapeXml(p)+'</w:t></w:r></w:p>').join("");
  return {mime:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",extension:"docx",bytes:zipStored({
   "[Content_Types].xml":contentType("word/document.xml","application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"),
   "_rels/.rels":rootRel("word/document.xml"),
   "word/document.xml":xml+'<w:document xmlns:w="'+wordNs+'"><w:body>'+paragraphs+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>',
  })};
 }
 const sheet=rows(d).map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+(j===0?"A":"B")+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+escapeXml(v)+'</t></is></c>').join("")+'</row>').join("");
 return {mime:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",extension:"xlsx",bytes:zipStored({
  "[Content_Types].xml":contentType("xl/workbook.xml","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml",'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'),
  "_rels/.rels":rootRel("xl/workbook.xml"),
  "xl/workbook.xml":xml+'<workbook xmlns="'+sheetNs+'" xmlns:r="'+offrel+'"><sheets><sheet name="Draft" sheetId="1" r:id="rId1"/></sheets></workbook>',
  "xl/_rels/workbook.xml.rels":xml+'<Relationships xmlns="'+relns+'"><Relationship Id="rId1" Type="'+offrel+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
  "xl/worksheets/sheet1.xml":xml+'<worksheet xmlns="'+sheetNs+'"><cols><col min="1" max="1" width="20" customWidth="1"/><col min="2" max="2" width="80" customWidth="1"/></cols><sheetData>'+sheet+'</sheetData></worksheet>',
 })};
}
