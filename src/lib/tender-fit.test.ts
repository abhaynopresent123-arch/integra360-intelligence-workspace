import {describe,it,expect} from "vitest";
import {rankNotices,tenderFit,tenderReviewPrompt} from "./tender-fit";
import type {FeedNotice} from "./tender-feed";
const n:FeedNotice={id:"12-2026",title:"Tunnel works",buyer:null,country:"FRA",publicationDate:null,deadlineDates:["2026-12-20"],url:"https://ted.europa.eu/en/notice/12-2026/html"};
const p={keywords:"tunnel, hydropower",country:"FRA",minimumDays:14};
describe("explainable tender matching",()=>{
 it("scores only supplied evidence",()=>expect(tenderFit(n,p,"2026-11-27")).toMatchObject({score:70,matches:["tunnel"],remaining:23,countryMatch:true}));
 it("ranks past deadlines last and distinguishes missing dates",()=>{const old={...n,id:"13-2026",deadlineDates:["2026-11-01"]};const unknown={...n,id:"14-2026",deadlineDates:[]};expect(rankNotices([old,unknown,n],p,"2026-11-27").map(x=>x.notice.id)).toEqual([n.id,unknown.id,old.id]);expect(tenderFit(unknown,p,"2026-11-27").remaining).toBeNull();});
 it("bounds review prompt and flags untrusted data",()=>{const prompt=tenderReviewPrompt({...n,title:"界".repeat(400)},p);expect(new TextEncoder().encode(prompt).length).toBeLessThanOrEqual(1800);expect(prompt).toContain("untrusted");});
});
