import { useState } from "react";
import { Download, Plus, Pencil, Trash2, FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/workspace/parts";
import { blankRow, emptyBook, getRegister, MAX_ROWS, parseBackup, payrollAmounts, dailyHours, REGISTERS, registerCsv, registerMetrics, timeline, validateRow, type DraftBook, type DraftRow, type RegisterId } from "@/lib/business-registers";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function localDay() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth()+1).padStart(2,"0"), String(now.getDate()).padStart(2,"0")].join("-");
}

export function BusinessRegisters({ organizationId }: { organizationId: string }) {
  const [book,setBook] = useState<DraftBook>(emptyBook);
  const [active,setActive] = useState<RegisterId>("schedule");
  const [search,setSearch] = useState("");
  const [editor,setEditor] = useState<{ index: number | null; row: DraftRow } | null>(null);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [page,setPage] = useState(0);
  const [pendingBackup,setPendingBackup] = useState<DraftBook | null>(null);
  const [deleteIndex,setDeleteIndex] = useState<number | null>(null);
  const [busy,setBusy] = useState(false);
  const register = getRegister(active);
  const rows = book[active];
  const filtered = rows.map((row,index)=>({row,index})).filter(({row})=>Object.values(row).some(v=>v.toLowerCase().includes(search.trim().toLowerCase())));
  const selected = filtered.map(x=>x.row);
  const metrics = registerMetrics(active,selected,localDay());
  const pages = Math.max(1,Math.ceil(filtered.length/15));
  const currentPage = Math.min(page,pages-1);
  const summaryFields = register.fields.slice(0,5);

  function changeRegister(id: RegisterId) {
    if (editor || pendingBackup || busy) return;
    setActive(id); setSearch(""); setPage(0); setDeleteIndex(null); setError(""); setNotice("");
  }
  function edit(index: number | null) {
    setDeleteIndex(null); setError(""); setNotice("");
    const existing = index === null ? null : rows[index];
    if (index !== null && !existing) return;
    setEditor({index,row:existing ? {...existing} : blankRow(active)});
  }
  function save() {
    if (!editor) return;
    try {
      const row=validateRow(active,editor.row);
      if (editor.index===null && rows.length>=MAX_ROWS) throw new Error("Register limit reached.");
      // Prevent accidental repeat wage entries in the same project/pay period.
      if(active==="payroll" && rows.some((r,i)=>i!==editor.index && (r["employee"] ?? "").toLowerCase()===(row["employee"] ?? "").toLowerCase() && (r["project"] ?? "").toLowerCase()===(row["project"] ?? "").toLowerCase() && (r["period"] ?? "")===(row["period"] ?? ""))) throw new Error("A wage record already exists for this employee, project and period.");
      setBook(old=>({...old,[active]:editor.index===null?[...old[active],row]:old[active].map((r,i)=>i===editor.index?row:r)}));
      setEditor(null); setError(""); setNotice("Draft record saved in memory.");
    } catch(e) { setError(e instanceof Error?e.message:"Cannot save record."); }
  }
  async function loadBackup(file: File) {
    setBusy(true);setError("");setNotice("");setPendingBackup(null);
    try {
      if (!/\.json$/i.test(file.name)||file.size>8_000_000) throw new Error("Choose a JSON backup no larger than 8 MB.");
      setPendingBackup(parseBackup(await file.text(),organizationId));
    } catch(e) { setError(e instanceof Error?e.message:"Cannot read backup."); }
    finally {setBusy(false);}
  }
  function exportBackup() {
    const text=JSON.stringify({version:1,organizationId,registers:book},null,2);
    if(new Blob([text]).size>8_000_000) {setError("Backup exceeds the 8 MB restore limit. Export individual registers as CSV instead.");return;}
    download("integra360-business-drafts.json",text,"application/json");setError("");
  }

  return (
    <section className="mb-8 space-y-4" aria-label="Business operations">
      <Panel className="space-y-3">
        <h2 className="font-display text-2xl">Business Operations Studio</h2>
        <p className="text-sm text-muted-foreground">Private workspace tools for phases 4–8. These are local drafts: no database persistence, shared editing or automated submissions. Download a backup before leaving; use only on trusted devices. Avoid Aadhaar, bank account, medical or other sensitive personal identifiers. Finance and HR totals are planning aids, not statutory calculations.</p>
        <div className="flex flex-wrap gap-2">
          {REGISTERS.map(r=><Button key={r.id} type="button" size="sm" variant={active===r.id?"default":"outline"} disabled={!!editor||!!pendingBackup||busy} onClick={()=>changeRegister(r.id)}>{r.title}</Button>)}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
          <Button type="button" variant="outline" disabled={!!editor||!!pendingBackup||busy} onClick={exportBackup}><Download /> Backup all six registers</Button>
          <label className="text-sm"><span className="inline-flex items-center gap-1"><FileUp className="size-4" /> Restore JSON backup</span><input type="file" className="field mt-1" accept=".json,application/json" disabled={!!editor||!!pendingBackup||busy} onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void loadBackup(f);}} /></label>
        </div>
        <p className="text-xs text-muted-foreground">Backups include all six registers, including wage and finance drafts. They are unencrypted files; organisation matching is a convenience check, not encryption or proof of authorization. Keep them in approved secure storage.</p>
        {pendingBackup&&<div className="space-y-2 rounded-lg border border-border p-3"><p>Replace all current draft registers with the validated backup ({Object.values(pendingBackup).reduce((a,r)=>a+r.length,0)} records)? Export existing drafts first if needed.</p><div className="flex gap-2"><Button type="button" onClick={()=>{setBook(pendingBackup);setPendingBackup(null);setDeleteIndex(null);setPage(0);setSearch("");setNotice("Backup restored in memory.");}}>Replace drafts</Button><Button type="button" variant="outline" onClick={()=>setPendingBackup(null)}>Cancel</Button></div></div>}
      </Panel>
      <Panel className="space-y-4">
        <div className="flex flex-wrap justify-between gap-3"><div><p className="eyebrow">Phase {register.phase}</p><h3 className="font-display text-xl">{register.title}</h3></div><Button type="button" disabled={!!editor||!!pendingBackup||busy||rows.length>=MAX_ROWS} onClick={()=>edit(null)}><Plus /> Add record</Button></div>
        <p className="text-sm text-muted-foreground">{register.description}</p>
        {active==="payroll"&&<p className="text-xs text-muted-foreground">All payroll inputs in INR. Enter approved values, including zero where applicable. Employer contributions do not reduce employee net pay. This is a daily-rated worksheet, not a statutory payslip or compliance certification.</p>}
        {active==="daily"&&<p className="text-xs text-muted-foreground">Enter handover and roster-change stoppages according to the actual site programme. Available hours = rostered hours minus handover and other stoppage; do not count overlapping records as separate elapsed time.</p>}
        <label className="block text-sm">Search / filter records<input className="field mt-1" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);setDeleteIndex(null);}} placeholder="Project, date, activity, reference or status" /></label>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {metrics.slice(0,30).map((m,i)=><div key={i} className="min-w-0 rounded-lg border border-border p-3"><p className="break-words text-xs text-muted-foreground">{m.label}</p><p className="break-words font-semibold">{m.value}</p></div>)}
        </div>
        {metrics.length>30&&<p className="text-xs text-muted-foreground">Only first 30 metric groups shown. Narrow the filter for more detail.</p>}
        <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={!selected.length} onClick={()=>download("integra360-"+active+".csv","\uFEFF"+registerCsv(active,selected),"text/csv;charset=utf-8")}><Download /> Export filtered CSV</Button><span className="self-center text-xs text-muted-foreground">{filtered.length} / {rows.length} records · limit {MAX_ROWS}</span></div>
        {editor&&<div className="space-y-3 rounded-lg border border-border p-4">
          <h4 className="font-semibold">{editor.index===null?"New":"Edit"} record</h4>
          <div className="grid gap-3 sm:grid-cols-2">
            {register.fields.map(f=><label key={f.key} className={"block text-sm "+(f.kind==="notes"?"sm:col-span-2":"")}>{f.label}{f.required?" *":""}
              {f.kind==="select"?<select className="field mt-1" value={editor.row[f.key] ?? ""} onChange={e=>setEditor(old=>old?{...old,row:{...old.row,[f.key]:e.target.value}}:old)}>{f.options?.map(o=><option key={o}>{o}</option>)}</select>
              :f.kind==="notes"?<textarea rows={3} className="field mt-1 h-auto py-2" maxLength={4000} value={editor.row[f.key] ?? ""} onChange={e=>setEditor(old=>old?{...old,row:{...old.row,[f.key]:e.target.value}}:old)} />
              :<input type={f.kind==="date"?"date":"text"} inputMode={f.kind==="number"?"decimal":undefined} className="field mt-1" maxLength={f.kind==="number"?24:300} value={editor.row[f.key] ?? ""} onChange={e=>setEditor(old=>old?{...old,row:{...old.row,[f.key]:e.target.value}}:old)} />}
            </label>)}
          </div>
          {active==="academy"&&<Button type="button" variant="outline" onClick={()=>setEditor(old=>old?{...old,row:{...old.row,script:[old.row["script"],"Draft outline (not AI-generated)","Hook: introduce "+(old.row["topic"]||"the topic"),"Explain: "+(old.row["objective"]||"the learning objective"),"Example: add a verified practical example","Recap: key points and sources","Call to action: invite questions or further learning"].filter(Boolean).join("\n").slice(0,4000)}}:old)}>Append educational outline</Button>}
          <div className="flex gap-2"><Button type="button" onClick={save}>Save draft record</Button><Button type="button" variant="outline" onClick={()=>{setEditor(null);setError("");}}>Cancel</Button></div>
        </div>}
        {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
        {notice&&<p role="status" className="text-sm text-muted-foreground">{notice}</p>}
        {filtered.length>0?<div className="overflow-x-auto rounded-lg border border-border"><table className="w-full text-left text-xs">
          <thead><tr>{summaryFields.map(f=><th key={f.key} scope="col" className="p-2">{f.label}</th>)}<th scope="col" className="p-2">Details / actions</th></tr></thead>
          <tbody className="divide-y divide-border">{filtered.slice(currentPage*15,(currentPage+1)*15).map(({row,index})=><tr key={index} className="align-top">{summaryFields.map(f=><td key={f.key} className="max-w-44 break-words p-2">{row[f.key]||"—"}</td>)}<td className="min-w-44 p-2">
            <details><summary className="cursor-pointer text-primary">View all fields</summary><dl className="mt-2 space-y-1">{register.fields.map(f=><div key={f.key}><dt className="font-medium">{f.label}</dt><dd className="whitespace-pre-wrap break-words">{row[f.key]||"—"}</dd></div>)}</dl>
            {active==="payroll"&&<p className="mt-2">Gross INR {payrollAmounts(row).gross} · Net INR {payrollAmounts(row).net} · Employer cost INR {payrollAmounts(row).employerCost}</p>}
            {active==="daily"&&<p className="mt-2">Available shift-hours: {dailyHours(row)}</p>}</details>
            <div className="flex gap-1"><Button type="button" size="icon" variant="ghost" disabled={!!editor||!!pendingBackup||busy} aria-label={"Edit row "+(index+1)} onClick={()=>edit(index)}><Pencil /></Button><Button type="button" size="icon" variant="ghost" disabled={!!editor||!!pendingBackup||busy} aria-label={"Delete row "+(index+1)} onClick={()=>setDeleteIndex(index)}><Trash2 /></Button></div>
            {deleteIndex===index&&<div><p>Delete this draft?</p><Button type="button" size="sm" variant="destructive" onClick={()=>{setBook(old=>({...old,[active]:old[active].filter((_,i)=>i!==index)}));setDeleteIndex(null);}}>Delete</Button><Button type="button" size="sm" variant="ghost" onClick={()=>setDeleteIndex(null)}>Cancel</Button></div>}
          </td></tr>)}</tbody></table></div>:<p className="text-sm text-muted-foreground">No matching records. Add a record to start.</p>}
        {pages>1&&<div className="flex items-center gap-2"><Button type="button" size="sm" variant="outline" disabled={currentPage===0} onClick={()=>{setPage(currentPage-1);setDeleteIndex(null);}}>Previous</Button><span className="text-xs">{currentPage+1} / {pages}</span><Button type="button" size="sm" variant="outline" disabled={currentPage===pages-1} onClick={()=>{setPage(currentPage+1);setDeleteIndex(null);}}>Next</Button></div>}
        {active==="schedule"&&selected.length>0&&<div className="space-y-2 border-t border-border pt-4"><h4 className="font-semibold">Planned programme — Gantt</h4><p className="text-xs text-muted-foreground">Relative timeline for filtered records (first 50 shown); inclusive start/finish dates. No automatic dependencies.</p>{timeline(selected).slice(0,50).map((bar,i)=><div key={i} className="space-y-1"><p className="break-words text-xs">{bar.label} · {bar.start} to {bar.end}</p><div className="relative h-3 overflow-hidden rounded bg-muted"><div className="absolute h-full rounded bg-primary" style={{left:bar.left+"%",width:bar.width+"%"}} /></div></div>)}</div>}
      </Panel>
    </section>
  );
}
