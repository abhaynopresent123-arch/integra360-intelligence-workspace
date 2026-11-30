import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const mock=vi.hoisted(()=>({getUser:vi.fn(),aal:vi.fn(),rpc:vi.fn(),from:vi.fn()}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{auth:{getUser:mock.getUser,mfa:{getAuthenticatorAssuranceLevel:mock.aal}},rpc:mock.rpc,from:mock.from}}));
beforeEach(()=>{
 vi.resetModules();vi.resetAllMocks();vi.stubEnv("VITE_KNOWLEDGECORE_STAGING","true");
 mock.getUser.mockResolvedValue({data:{user:{id:"test"}},error:null});
 mock.aal.mockResolvedValue({data:{currentLevel:"aal2"},error:null});
 mock.rpc.mockResolvedValue({data:true,error:null});
});
afterEach(()=>vi.unstubAllEnvs());
describe("KnowledgeCore client session and release checks",()=>{
 it("does not query authentication or notes when staging is disabled",async()=>{
  vi.stubEnv("VITE_KNOWLEDGECORE_STAGING","false");
  const api=await import("./knowledgecore-db");
  await expect(api.listKnowledge()).rejects.toThrow("disabled");
  expect(mock.getUser).not.toHaveBeenCalled();expect(mock.from).not.toHaveBeenCalled();
 });
 it("rejects AAL1 before reading notes",async()=>{
  mock.aal.mockResolvedValue({data:{currentLevel:"aal1"},error:null});
  const api=await import("./knowledgecore-db");
  await expect(api.listKnowledge()).rejects.toThrow("two-factor");
  expect(mock.from).not.toHaveBeenCalled();
 });
 it("rejects revoked sessions before reading",async()=>{
  mock.rpc.mockResolvedValue({data:false,error:null});
  const api=await import("./knowledgecore-db");
  await expect(api.listKnowledge()).rejects.toThrow("two-factor");
  expect(mock.from).not.toHaveBeenCalled();
 });
 it("rejects absent authenticated identity",async()=>{
  mock.getUser.mockResolvedValue({data:{user:null},error:null});
  const api=await import("./knowledgecore-db");
  await expect(api.listKnowledge()).rejects.toThrow("two-factor");
  expect(mock.from).not.toHaveBeenCalled();
 });
 it("requires owner authorization before writes even with MFA",async()=>{
  mock.rpc.mockImplementation(async(name:string)=>({data:name==="session_is_live",error:null}));
  const api=await import("./knowledgecore-db");
  await expect(api.addKnowledge("test",[])).rejects.toThrow("Founder");
  expect(mock.from).not.toHaveBeenCalled();
 });
 it("requires all attestations before issuing approval",async()=>{
  const api=await import("./knowledgecore-db");
  await expect(api.reviewKnowledge("test","test","approved",{rights:true,sanitized:false,accurate:true})).rejects.toThrow("review checks");
  expect(mock.from).not.toHaveBeenCalled();
 });
 it("uses approved-only query for partners and validates returned note shape",async()=>{
  const note={id:"81000000-0000-4000-8000-000000000001",title:"Test",wing:"engineering",source:"Synthetic",summary:"Synthetic guidance",limitation:"Verify",status:"approved"};
  const eq=vi.fn().mockResolvedValue({data:[note],error:null});
  const limit=vi.fn().mockReturnValue({eq});
  const order=vi.fn().mockReturnValue({limit});
  const select=vi.fn().mockReturnValue({order});
  mock.from.mockReturnValue({select});
  const api=await import("./knowledgecore-db");
  expect(await api.listKnowledge()).toEqual([note]);
  expect(mock.from).toHaveBeenCalledWith("knowledgecore_notes");expect(eq).toHaveBeenCalledWith("status","approved");
  eq.mockResolvedValue({data:null,error:{message:"denied"}});
  await expect(api.listKnowledge()).rejects.toEqual({message:"denied"});
 });
});
