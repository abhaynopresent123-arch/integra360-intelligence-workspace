import { Calculator, Download, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/workspace/parts";
import { calculateEstimate, DEFAULT_SETTINGS, estimateCsv, MAX_ITEMS, MAX_RESOURCES, newItem, newResource, RESOURCE_TYPES, type BoqItem, type EstimateSettings, type Resource, type ResourceType } from "@/lib/civil-estimation";

const NUMERIC = { inputMode: "decimal" as const, maxLength: 22, placeholder: "0" };
function Field({ label, value, onChange, numeric = false, maxLength = 300 }: { label: string; value: string; onChange: (value: string) => void; numeric?: boolean; maxLength?: number }) {
  return <label className="block min-w-0 text-sm">{label}<input className="field mt-1 w-full" value={value} onChange={(e) => onChange(e.target.value)} {...(numeric ? NUMERIC : { maxLength })} /></label>;
}

export function CivilEstimationStudio() {
  const [title, setTitle] = useState("");
  const [items, setItems] = useState<BoqItem[]>([newItem()]);
  const [settings, setSettings] = useState<EstimateSettings>({ ...DEFAULT_SETTINGS });
  const [resetConfirm, setResetConfirm] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  let estimate: ReturnType<typeof calculateEstimate> | null = null;
  let error = "";
  try { estimate = calculateEstimate(items, settings); } catch (err) { error = err instanceof Error ? err.message : "Estimate could not be calculated."; }
  const currency = estimate?.currency ?? settings.currency;
  const format = (value: number) => currency + " " + new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  function updateItem(i: number, patch: Partial<BoqItem>) { setItems((old) => old.map((item, index) => index === i ? { ...item, ...patch } : item)); }
  function updateResource(i: number, j: number, patch: Partial<Resource>) {
    setItems((old) => old.map((item, index) => index === i ? { ...item, resources: item.resources.map((r, k) => k === j ? { ...r, ...patch } : r) } : item));
  }
  function setting(key: keyof EstimateSettings, value: string) { setSettings((old) => ({ ...old, [key]: value })); }
  function exportCsv() {
    setShowErrors(true);
    if (!estimate) return;
    const url = URL.createObjectURL(new Blob(["\uFEFF", estimateCsv(title, estimate, settings)], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "integra360-civil-estimate-draft.csv"; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function reset() { setTitle(""); setItems([newItem()]); setSettings({ ...DEFAULT_SETTINGS }); setShowErrors(false); setResetConfirm(false); }

  return (
    <section className="mb-8 space-y-5" aria-label="Civil Estimation Studio">
      <Panel className="space-y-4">
        <div className="flex items-center gap-3"><Calculator className="size-6 text-primary" aria-hidden="true" /><h2 className="font-display text-2xl">Civil Estimation Studio</h2></div>
        <p className="text-sm text-muted-foreground">Prepare a draft BOQ and build up rates from material, labour, machinery and other resources. Enter your own verified quantities, consumption and prices. All inputs stay in this page's memory; no estimate is stored or sent to a service. Export before leaving. No live market rates, tax determination or automated bid submission.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Estimate title / tender reference" value={title} onChange={setTitle} />
          <Field label="Currency (three-letter code)" value={settings.currency} maxLength={3} onChange={(v) => setting("currency", v.toUpperCase())} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Overhead % of direct cost" numeric value={settings.overhead} onChange={(v) => setting("overhead", v)} />
          <Field label="Contingency % of direct + overhead" numeric value={settings.contingency} onChange={(v) => setting("contingency", v)} />
          <Field label="Profit markup % of estimated cost" numeric value={settings.profit} onChange={(v) => setting("profit", v)} />
          <Field label="Tax % of bid excluding tax" numeric value={settings.tax} onChange={(v) => setting("tax", v)} />
        </div>
        <p className="text-xs text-muted-foreground">Profit markup is not profit margin. A single optional tax rate is applied to the bid excluding tax, not included in profit. Rates and amounts are rounded to two decimal places at the specified calculation steps. Verify currency minor units and contract-specific tax, measurement, rate and rounding rules separately.</p>
      </Panel>
      {items.map((item, i) => (
        <Panel key={i} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">BOQ item {i + 1}</h3>
            <Button type="button" variant="ghost" size="sm" disabled={items.length === 1} onClick={() => setItems((old) => old.filter((_, index) => i !== index))}><Trash2 /> Remove item</Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Field label="Item code" value={item.code} maxLength={80} onChange={(v) => updateItem(i, { code: v })} />
            <Field label="Work description" value={item.description} onChange={(v) => updateItem(i, { description: v })} />
            <Field label="BOQ unit (e.g. m³)" value={item.unit} maxLength={30} onChange={(v) => updateItem(i, { unit: v })} />
            <Field label="BOQ quantity" numeric value={item.quantity} onChange={(v) => updateItem(i, { quantity: v })} />
          </div>
          <p className="text-sm font-medium">Resource rate analysis</p>
          <p className="text-xs text-muted-foreground">Consumption is resource units needed per one BOQ unit, not the total job quantity. Include wastage, freight or other applicable costs once; avoid double counting.</p>
          {item.resources.map((r, j) => (
            <div key={j} className="space-y-2 rounded-lg border border-border p-3">
              <div className="flex items-center justify-between"><span className="text-sm font-medium">Resource {j + 1}</span>
                <Button type="button" variant="ghost" size="sm" aria-label={"Remove resource " + (j + 1)} disabled={item.resources.length === 1} onClick={() => updateItem(i, { resources: item.resources.filter((_, k) => k !== j) })}><Trash2 /></Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                <label className="block text-sm">Category<select className="field mt-1" value={r.category} onChange={(e) => updateResource(i, j, { category: e.target.value as ResourceType })}>{RESOURCE_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label>
                <Field label="Resource description" value={r.description} onChange={(v) => updateResource(i, j, { description: v })} />
                <Field label="Resource unit" value={r.unit} maxLength={30} onChange={(v) => updateResource(i, j, { unit: v })} />
                <Field label="Consumption per BOQ unit" numeric value={r.consumption} onChange={(v) => updateResource(i, j, { consumption: v })} />
                <Field label="Rate per resource unit" numeric value={r.rate} onChange={(v) => updateResource(i, j, { rate: v })} />
              </div>
              {estimate?.lines[i]?.resources[j] && <p className="text-xs text-muted-foreground">Cost per BOQ unit: {format(estimate.lines[i]!.resources[j]!.amountPerUnit)}</p>}
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" disabled={item.resources.length >= MAX_RESOURCES} onClick={() => updateItem(i, { resources: [...item.resources, newResource()] })}><Plus /> Add resource</Button>
          {estimate?.lines[i] && <div className="grid gap-2 border-t border-border pt-3 text-sm sm:grid-cols-3">
            <p>Direct unit rate: <strong>{format(estimate.lines[i]!.directUnit)}</strong></p>
            <p>Estimated cost: <strong>{format(estimate.lines[i]!.cost)}</strong></p>
            <p>Bid excluding tax: <strong>{format(estimate.lines[i]!.bid)}</strong></p>
            <p>Indicative bid unit rate: <strong>{format(estimate.lines[i]!.indicativeBidUnit)}</strong></p>
          </div>}
        </Panel>
      ))}
      <Button type="button" variant="outline" disabled={items.length >= MAX_ITEMS} onClick={() => setItems((old) => [...old, newItem()])}><Plus /> Add BOQ item</Button>
      <Panel className="space-y-4">
        <h3 className="font-display text-xl">Estimate summary</h3>
        {estimate ? (
          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {([
              ["Direct cost", estimate.direct], ["Overhead", estimate.overhead], ["Contingency", estimate.contingency],
              ["Estimated cost", estimate.cost], ["Profit markup", estimate.profit], ["Bid excluding tax", estimate.bid],
              ["Tax allowance", estimate.tax], ["Bid including tax", estimate.gross],
            ] as const).map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words text-lg font-semibold">{format(value)}</dd></div>)}
            <div><dt className="text-xs text-muted-foreground">Indicative profit margin (before tax)</dt><dd className="text-lg font-semibold">{estimate.marginPct === null ? "Not applicable" : estimate.marginPct.toFixed(2) + "%"}</dd></div>
          </dl>
        ) : <p role={showErrors ? "alert" : undefined} className="text-sm text-muted-foreground">Complete valid inputs to calculate: {error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={exportCsv}><Download /> Export estimate CSV</Button>
          <Button type="button" variant="outline" onClick={() => setResetConfirm(true)}>Clear draft</Button>
        </div>
        {resetConfirm && <div className="space-y-2 rounded-lg border border-border p-3"><p className="text-sm">Clear all unsaved estimate inputs?</p><div className="flex gap-2"><Button type="button" variant="destructive" onClick={reset}>Clear all</Button><Button type="button" variant="outline" onClick={() => setResetConfirm(false)}>Cancel</Button></div></div>}
        <p className="text-xs text-muted-foreground">Draft estimate only. Profit is an assumption, not actual project profitability; financing costs, cash-flow timing, escalation and contractual risks must be assessed separately.</p>
      </Panel>
    </section>
  );
}
