import {describe,it,expect} from "vitest";
import {reply,suggestions} from "./help-chat";
describe("local help chat",()=>{
 it("routes typed worker question",()=>expect(reply("I need workers","general","en").topic).toBe("hr"));
 it("recognizes Hindi questions",()=>expect(reply("मुझे मजदूर चाहिए","general","hi").topic).toBe("hr"));
 it("does not guess answers for unknown issues",()=>expect(reply("xyz unknown request","general","en").text).toContain("don't have a prepared answer"));
 it("does not match ai inside paid",()=>expect(reply("paid","general","en").topic).toBe("general"));
 it("returns only selected topic suggestions",()=>expect(suggestions("legal","en")).toHaveLength(1));
 it("explains that AI is not live",()=>expect(reply("How can AI help my business?","ai","en").text).toContain("not live AI"));
});
