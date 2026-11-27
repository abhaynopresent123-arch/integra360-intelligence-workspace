import { describe, expect, it } from "vitest";
import { PUBLIC_ORIGIN, PUBLIC_PATHS, publicCanonical } from "./public-seo";
describe("public canonical URLs", () => {
 it("covers all ten public pages without duplicates", () => {
  expect(PUBLIC_PATHS.length).toBe(10);
  expect(new Set(PUBLIC_PATHS).size).toBe(10);
  for (const path of PUBLIC_PATHS) expect(publicCanonical(path)).toBe(PUBLIC_ORIGIN + path);
 });
 it("rejects private paths and arbitrary URLs", () => {
  for(const path of ["/workspace","/auth","/mcp","/reset-password","//other.example","/services/unknown","/contact?email=private"]) expect(()=>publicCanonical(path)).toThrow();
 });
});
