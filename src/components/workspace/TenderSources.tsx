const SOURCES=[
 {name:"India — CPPP",region:"India",url:"https://eprocure.gov.in/eprocure/app",scope:"Government works, goods and services"},
 {name:"Government e-Marketplace",region:"India",url:"https://bidplus.gem.gov.in/all-bids",scope:"Goods and services, including workforce procurement"},
 {name:"World Bank",region:"Global",url:"https://projects.worldbank.org/en/projects-operations/opportunities",scope:"Development-financed project procurement"},
 {name:"Asian Development Bank",region:"Asia-Pacific",url:"https://www.adb.org/business/project-procurement/business-opportunities",scope:"Works, consulting and supplier opportunities"},
 {name:"UN Global Marketplace",region:"Global",url:"https://www.ungm.org/",scope:"UN procurement opportunities"},
 {name:"Tenders Electronic Daily",region:"Europe",url:"https://ted.europa.eu/en/",scope:"European public procurement"},
] as const;
const KEYWORDS=["Hydropower","Tunnel / underground works","Civil construction","Concrete lining","Roads and bridges","Water infrastructure","Manpower / staffing","Engineering consultancy"];
export function TenderSources(){
 return <section className="my-6 space-y-4 rounded-xl border border-border p-4">
  <header><h2 className="font-display text-2xl">Global tender discovery</h2><p className="text-sm text-muted-foreground">Official source directory. Open the portal, verify its current notice, and record or import the opportunity in the selected company's tender register if authorized. The separate TED feed provides on-demand European notices; other portals are manual discovery links. No automatic bid submission is active.</p></header>
  <div className="flex flex-wrap gap-2">{KEYWORDS.map(k=><span key={k} className="rounded border border-border px-2 py-1 text-xs">{k}</span>)}</div>
  <div className="grid gap-3 sm:grid-cols-2">{SOURCES.map(s=><article className="space-y-2 rounded border border-border p-3" key={s.name}><h3 className="font-semibold">{s.name}</h3><p className="text-xs text-muted-foreground">{s.region} · {s.scope}</p><a href={s.url} target="_blank" rel="noopener noreferrer" className="text-primary underline">Open official portal</a></article>)}</div>
  <h3 className="font-semibold">Bid/no-bid screening</h3><ul className="list-disc space-y-1 pl-5 text-sm"><li>Check eligibility, comparable completed works and turnover.</li><li>Verify country registration, licences, joint-venture rules and local content.</li><li>Check bid security, performance guarantees, payment terms and working capital.</li><li>Review scope, drawings, BOQ, site conditions, risk allocation and deadline timezone.</li><li>Confirm original notices and amendments before any submission. Record the decision in the tender register.</li></ul>
 </section>;
}
