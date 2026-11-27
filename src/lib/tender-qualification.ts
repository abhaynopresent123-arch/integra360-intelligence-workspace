export const CAPABILITY_FIELDS={
 sectors:"Preferred work categories",jurisdictions:"Preferred jurisdictions",experience:"Comparable completed work and evidence",turnover:"Verified turnover, period and currency",workingCapital:"Working capital and bid security capacity",equipment:"Available equipment",personnel:"Qualified personnel and manpower",licenses:"Registrations and licences",jointVentures:"Joint venture / subcontracting capabilities",exclusions:"Restrictions and exclusions"
} as const;
export type CapabilityKey=keyof typeof CAPABILITY_FIELDS;
export type CapabilityProfile=Record<CapabilityKey,string>;
export const CAPABILITY_KEYS=Object.keys(CAPABILITY_FIELDS) as CapabilityKey[];
export function normalizeCapability(raw:unknown):CapabilityProfile{
 const source=raw&&typeof raw==="object"&&!Array.isArray(raw)?raw as Record<string,unknown>:{};
 return Object.fromEntries(CAPABILITY_KEYS.map(k=>[k,typeof source[k]==="string"?source[k].slice(0,800):""])) as CapabilityProfile;
}
export const REQUIREMENTS=["Comparable experience","Minimum turnover","Working capital","Technical qualifications","Equipment","Manpower","Registration / licences","Bid and performance security","Contract conditions","Submission deadline"] as const;
export const REVIEW_STATES=["unknown","evidence_supplied","verified_met","verified_not_met","not_applicable"] as const;
export type ReviewState=typeof REVIEW_STATES[number];
export type RequirementReview={requirement:string;status:ReviewState;evidence:string};
export function newReview():RequirementReview[]{return REQUIREMENTS.map(requirement=>({requirement,status:"unknown",evidence:""}));}
export function reviewOutcome(rows:readonly RequirementReview[]){
 if(rows.some(r=>r.status==="verified_not_met"))return "Unmet requirement — review before proceeding";
 if(rows.length!==REQUIREMENTS.length||!REQUIREMENTS.every(k=>rows.some(r=>r.requirement===k&&(r.status==="verified_met"||r.status==="not_applicable")&&r.evidence.trim())))return "Incomplete verification — no eligibility conclusion";
 return "All listed checks documented — authorized review required";
}
export function screenText(text:string){
 const terms=[["Experience",/experience|similar work|completed projects/i],["Turnover",/turnover|annual revenue/i],["Bid security",/bid security|earnest money|\bemd\b/i],["Licence",/licen[cs]e|registration|prequalification/i],["Technical",/technical|equipment|personnel/i],["Deadline",/deadline|submission|closing date/i],["Payments",/payment|retention|liquidated damages/i]] as const;
 const lines=text.slice(0,20000).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 return terms.map(([label,pattern])=>({label,excerpts:lines.filter(l=>pattern.test(l)).slice(0,4).map(l=>l.slice(0,500))}));
}
export function bidEstimate(rows:readonly {quantity:number;rate:number}[],overhead:number,contingency:number,markup:number){
 if(!rows.length||rows.length>50||rows.some(r=>!Number.isFinite(r.quantity)||!Number.isFinite(r.rate)||r.quantity<0||r.rate<0||r.quantity>1e9||r.rate>1e9)||[overhead,contingency,markup].some(v=>!Number.isFinite(v)||v<0||v>100))return null;
 const direct=rows.reduce((s,r)=>s+r.quantity*r.rate,0);
 const overheadCost=direct*overhead/100,contingencyCost=(direct+overheadCost)*contingency/100;
 const cost=direct+overheadCost+contingencyCost,profit=cost*markup/100;
 return {direct,overheadCost,contingencyCost,cost,profit,price:cost+profit};
}
export function calendarReminder(id:string,title:string,deadline:string,now:Date){
 const d=new Date(deadline);if(!Number.isFinite(d.getTime())||d<=now||!/^[A-Za-z0-9-]{1,80}$/.test(id))return null;
 const stamp=(date:Date)=>date.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");
 // Use generic event label: private tender details need not leave the workspace.
 const label=title.slice(0,100).replace(/[\r\n]/g," ").replace(/\\/g,"\\\\").replace(/,/g,"\\,").replace(/;/g,"\\;");
 return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Integra360//Tender reminder//EN","BEGIN:VEVENT","UID:"+id+"@integra360","DTSTAMP:"+stamp(now),"DTSTART:"+stamp(d),"SUMMARY:"+label,"BEGIN:VALARM","TRIGGER:-P1D","ACTION:DISPLAY","DESCRIPTION:Check tender submission deadline","END:VALARM","END:VEVENT","END:VCALENDAR",""].join("\r\n");
}
