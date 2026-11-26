import {describe,it,expect} from "vitest";
import {buildDocument,csvCell,DocumentInput,type DraftDocument} from "./document-export";
const draft:DraftDocument={title:"Example & test",wing:"hr",body:"<script>alert(1)</script>\n=SUM(A1:A2)\nनमस्ते",format:"docx"};
function entries(bytes:Uint8Array){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),d=new TextDecoder(),out:Record<string,string>={};let p=0;
 while(v.getUint32(p,true)===0x04034b50){
  const length=v.getUint32(p+18,true),nameLen=v.getUint16(p+26,true),extra=v.getUint16(p+28,true);
  const name=d.decode(bytes.subarray(p+30,p+30+nameLen));p+=30+nameLen+extra;out[name]=d.decode(bytes.subarray(p,p+length));p+=length;
 }
 expect(v.getUint32(p,true)).toBe(0x02014b50);expect(v.getUint32(bytes.length-22,true)).toBe(0x06054b50);return out;
}
describe("document export",()=>{
 it("makes native DOCX with escaped content and UTF-8",()=>{const f=buildDocument(draft);const e=entries(f.bytes);expect(e["word/document.xml"]).toContain("&lt;script&gt;");expect(e["word/document.xml"]).toContain("नमस्ते");expect(e["_rels/.rels"]).toContain("word/document.xml");});
 it("makes XLSX using inline strings, not formulas",()=>{const e=entries(buildDocument({...draft,format:"xlsx"}).bytes);expect(e["xl/worksheets/sheet1.xml"]).toContain('t="inlineStr"');expect(e["xl/worksheets/sheet1.xml"]).not.toContain("<f>");expect(e["xl/workbook.xml"]).toContain("sheetId");});
 it("escapes CSV formulas and quotes",()=>{expect(csvCell("=1+1")).toBe("\"'=1+1\"");expect(csvCell("  +1")).toBe("\"'  +1\"");expect(csvCell('a"b')).toBe('"a""b"');expect(new TextDecoder().decode(buildDocument({...draft,format:"csv"}).bytes)).toContain("'=SUM");});
 it("escapes printable HTML and refuses invalid input",()=>{const h=new TextDecoder().decode(buildDocument({...draft,format:"html"}).bytes);expect(h).not.toContain("<script>");expect(h).toContain("&lt;script&gt;");expect(DocumentInput.safeParse({...draft,body:""}).success).toBe(false);expect(DocumentInput.safeParse({...draft,wing:"finance"}).success).toBe(false);});
});
