import {describe,it,expect} from "vitest";
import {normalizeTed,deadlineLabel,FeedInput} from "./tender-feed";
const sample={"publication-number":"12345-2026","notice-title":{fra:"Tunnel",eng:"Tunnel construction"},"buyer-name":{eng:["Agency A","Agency B"]},"buyer-country":["FRA"],"publication-date":"2026-11-25","deadline-receipt-tender-date-lot":["2026-12-15+01:00","2026-12-01","2026-12-01","2026-02-30"]};
describe("TED discovery feed",()=>{
 it("preserves official identifiers, localized titles and dates without inventing time",()=>{
  const [n]=normalizeTed({notices:[sample]});expect(n).toMatchObject({id:"12345-2026",title:"Tunnel construction",buyer:"Agency A; Agency B",country:"FRA",deadlineDates:["2026-12-01","2026-12-15"],url:"https://ted.europa.eu/en/notice/12345-2026/html"});
 });
 it("deduplicates and rejects malformed IDs",()=>{
  expect(normalizeTed({notices:[sample,sample,{...sample,"publication-number":"https://evil.example"}]})).toHaveLength(1);
  expect(()=>normalizeTed({error:"Unavailable"})).toThrow();
 });
 it("handles missing deadlines and English fallback",()=>{
  const [n]=normalizeTed({notices:[{...sample,"notice-title":{fra:"Travaux"},"deadline-receipt-tender-date-lot":null}]});expect(n?.title).toBe("Travaux");expect(n?.deadlineDates).toEqual([]);
 });
 it("flags uncertain deadlines and validates fixed search sectors",()=>{
  expect(deadlineLabel([],"2026-11-26")).toContain("verify");expect(deadlineLabel(["2026-11-25"],"2026-11-26")).toContain("past");expect(deadlineLabel(["2026-11-26"],"2026-11-26")).toContain("today");expect(FeedInput.safeParse({sector:"arbitrary query",organizationId:"12345678-1234-4234-8234-123456789012"}).success).toBe(false);
  expect(FeedInput.safeParse({sector:"hydro",organizationId:"12345678-1234-4234-8234-123456789012"}).success).toBe(true);
  expect(FeedInput.safeParse({sector:"hydro"}).success).toBe(false);
  expect(FeedInput.safeParse({sector:"hydro",organizationId:"bad"}).success).toBe(false);
  expect(FeedInput.safeParse({sector:"hydro",organizationId:"12345678-1234-4234-8234-123456789012",isOwner:true}).success).toBe(false);
 });
});
