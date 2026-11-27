import {describe,it,expect} from "vitest";
import {mfaScreen,validTotp} from "./mfa-policy";
describe("authenticator UI gate",()=>{
 it("allows enrollment before mandatory policy is introduced",()=>expect(mfaScreen("aal1","aal1")).toBe("allow"));
 it("challenges an enrolled account at password-only level",()=>expect(mfaScreen("aal1","aal2")).toBe("challenge"));
 it("accepts verified sessions",()=>expect(mfaScreen("aal2","aal2")).toBe("allow"));
 it("does not treat missing assurance as verified",()=>expect(mfaScreen(null,null)).toBe("unavailable"));
 it("requires exactly six digits",()=>{expect(validTotp("012345")).toBe(true);expect(validTotp("12345")).toBe(false);expect(validTotp("12345a")).toBe(false);});
});
