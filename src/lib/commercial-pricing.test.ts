import {describe,it,expect} from "vitest";
import {parseDraftPrice,draftPriceText,parseDocumentCost,documentPrice} from "./commercial-pricing";
describe("draft prices",()=>{
 it("keeps blank prices unset",()=>expect(parseDraftPrice(" ")).toBeNull());
 it("uses integer minor units",()=>{expect(parseDraftPrice("123.45")).toBe(12345);expect(parseDraftPrice("1.1")).toBe(110);expect(draftPriceText(12345)).toBe("123.45");});
 it("rejects invalid or out-of-range amounts",()=>{for(const v of ["0","0.99","-1","1.001","1e3","1000001","NaN"])expect(()=>parseDraftPrice(v)).toThrow();});
});

describe("document cost plus",()=>{
 it("adds ten percent and rounds up to the next paise",()=>{expect(documentPrice(parseDocumentCost("100"))).toBe(11000);expect(documentPrice(12345)).toBe(13580);expect(documentPrice(1)).toBe(2);});
 it("leaves unknown costs unset",()=>expect(documentPrice(parseDocumentCost(""))).toBeNull());
 it("rejects zero and invalid cost",()=>{expect(()=>parseDocumentCost("0")).toThrow();expect(()=>parseDocumentCost("1.001")).toThrow();});
});
