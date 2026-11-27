import {describe,it,expect} from "vitest";
import {canTransition,validTaskDraft} from "./business-tasks";
describe("business task review",()=>{
 it("requires draft and submission before approval",()=>{expect(canTransition("draft","approved","Reviewed","")).toBe(false);expect(canTransition("draft","submitted","","")).toBe(true);expect(canTransition("submitted","approved","Reviewed original documents","")).toBe(true);});
 it("requires a new note for review and completion",()=>{expect(canTransition("submitted","approved","","")).toBe(false);expect(canTransition("approved","completed","old","old")).toBe(false);expect(canTransition("approved","completed","Performed manually","old")).toBe(true);});
 it("keeps terminal tasks closed",()=>expect(canTransition("completed","draft","","")).toBe(false));
 it("rejects blank and oversized drafts",()=>{expect(validTaskDraft(" ","","")).toBe(false);expect(validTaskDraft("Task","x".repeat(6001),"")).toBe(false);expect(validTaskDraft("Task","Draft","Ref")).toBe(true);});
});
