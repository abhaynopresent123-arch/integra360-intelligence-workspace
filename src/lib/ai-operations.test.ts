import {describe,it,expect} from "vitest";
import {requestPermitted,FIRST_TEST_PROMPT,AI_WORKFLOWS} from "./ai-operations";
import {AiInput} from "./ai-input";
describe("AI operating controls",()=>{
 it("fails closed unless single test is unused",()=>{expect(requestPermitted(null)).toBe(false);expect(requestPermitted({mode:"locked",consumed:false})).toBe(false);expect(requestPermitted({mode:"single_test",consumed:true})).toBe(false);expect(requestPermitted({mode:"single_test",consumed:false})).toBe(true);});
 it("keeps workflow presets within existing request schema",()=>{for(const [feature,items] of Object.entries(AI_WORKFLOWS))for(const item of items)expect(AiInput.safeParse({feature,prompt:item.prompt}).success).toBe(true);expect(AiInput.safeParse({feature:"engineering",prompt:FIRST_TEST_PROMPT}).success).toBe(true);});
});
