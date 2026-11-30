import {HelpChat} from "@/components/site/HelpChat";
import {Link} from "@tanstack/react-router";
import {ArrowUpRight} from "lucide-react";
import {ServiceArt,type ArtKind} from "@/components/ui/ServiceArt";
import {useWorkspace} from "@/lib/workspace";
import type {Wing} from "@/lib/business-records";
type Tile={name:string;detail:string;art:ArtKind;to:"/workspace/tenders"|"/workspace/modules"|"/workspace/team"|"/workspace/enquiries"|"/workspace/examples";section?:"departments"|"tools"|"tasks"|"documents"|"marketing"|"knowledge"|"workflow";wing?:Wing;hash?:string};
const tiles:readonly Tile[]=[
 {name:"Start work · AI workflow center",detail:"Prepare, review and assign tasks from one place",art:"ai",to:"/workspace/modules",section:"workflow"},
 {name:"Find tenders",detail:"Find work, check eligibility and prepare bids",art:"tenders",to:"/workspace/tenders"},
 {name:"Construction & civil works",detail:"Site records, estimates and engineering help",art:"civil",to:"/workspace/modules",section:"departments",wing:"engineering"},
 {name:"Manpower & HR",detail:"Workers, attendance and wages",art:"hr",to:"/workspace/modules",section:"departments",wing:"hr"},
 {name:"Accounts & finance",detail:"Bills, expenses and money planning",art:"finance",to:"/workspace/modules",section:"departments",wing:"finance"},
 {name:"Contracts & legal",detail:"Agreements and compliance records",art:"legal",to:"/workspace/modules",section:"departments",wing:"legal"},
 {name:"Business calculators",detail:"Quotations, progress, wage and cash estimates",art:"tools",to:"/workspace/modules",section:"tools"},
 {name:"Tasks & approvals",detail:"Prepare, approve and assign work",art:"tasks",to:"/workspace/modules",section:"tasks"},
 {name:"KnowledgeCore",detail:"Review professional knowledge and prepare source-linked references",art:"academy",to:"/workspace/modules",section:"knowledge"},
 {name:"Make documents",detail:"Prepare and export supported documents",art:"documents",to:"/workspace/modules",section:"documents"},
 {name:"Customer enquiries",detail:"Review requests and plan follow-up",art:"customers",to:"/workspace/enquiries"},
 {name:"Marketing plans",detail:"Content drafts and advertising planning",art:"marketing",to:"/workspace/modules",section:"marketing"},
 {name:"AI settings",detail:"Check AI status and spending limits",art:"ai",to:"/workspace/team",hash:"ai-operations"},
 {name:"Login security",detail:"Set up an authenticator app",art:"access",to:"/workspace/team",hash:"login-security"},
 {name:"People & permissions",detail:"Manage companies, access and projects",art:"access",to:"/workspace/team"},
 {name:"Learn by example",detail:"Explore the existing tender examples",art:"academy",to:"/workspace/examples"}
];
function TileBody({tile}:{tile:Tile}){return <><ServiceArt kind={tile.art} className="size-12 sm:size-14"/><div className="min-w-0 flex-1"><h3 className="font-semibold leading-snug">{tile.name}</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{tile.detail}</p></div><ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-primary"/></>;}
const tileClass="group flex min-h-28 items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-colors hover:border-primary focus-visible:outline-2 sm:p-4";
export function WorkspaceHub(){
 const ws=useWorkspace();
 if(!ws.isOwner)return null;
 return <section className="mb-8 space-y-5" aria-labelledby="work-hub"><header className="rounded-2xl border border-border bg-blueprint p-5 sm:p-7"><p className="eyebrow">Your private work area</p><h1 id="work-hub" className="mt-2 font-display text-3xl sm:text-5xl">{ws.organizationName}</h1><p className="mt-2 max-w-xl text-muted-foreground">Find a tool, prepare your work and manage your business in one place.</p><p className="mt-3 text-xs">AI use depends on your approved settings. Private records stay in authorized areas.</p></header><HelpChat scope="owner"/><h2 className="font-display text-2xl">Choose what you want to do</h2><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{tiles.map(tile=>tile.to==="/workspace/modules"?<Link key={tile.name} to="/workspace/modules" search={{...(tile.section?{section:tile.section}:{}),...(tile.wing?{wing:tile.wing}:{})}} className={tileClass}><TileBody tile={tile}/></Link>:<Link key={tile.name} to={tile.to} {...(tile.hash?{hash:tile.hash}:{})} className={tileClass}><TileBody tile={tile}/></Link>)}</div></section>;
}
