import {describe,it,expect} from "vitest";
import {servicePayload,assignmentPayload} from "./service-enquiries";
const request={name:"Example",phone:"+91 9000000000",email:"",location:"Test site",service_type:"manual_labour",workers_needed:"20",start_date:"2027-01-01",details:"Test workforce request"};
describe("service requests",()=>{
 it("normalizes contact and worker count",()=>expect(servicePayload(request)).toMatchObject({workers_needed:20,email:null}));
 it("rejects invalid count, phone and date",()=>{
  for(const patch of [{workers_needed:"5001"},{workers_needed:"1.5"},{phone:"-------"},{start_date:"2027-02-30"}])expect(()=>servicePayload({...request,...patch})).toThrow();
 });
 it("rejects invalid service types and strips owner-controlled inputs",()=>{
  expect(()=>servicePayload({...request,service_type:"unknown"})).toThrow();
  expect(servicePayload({...request,status:"assigned",assigned_org_id:"fake"})).not.toHaveProperty("assigned_org_id");
 });
 it("requires a responsible company for active assignments",()=>{
  expect(()=>assignmentPayload("","assigned","")).toThrow();
  expect(()=>assignmentPayload("org","new","")).toThrow();
  expect(assignmentPayload("org","in_progress"," Work ")).toEqual({assigned_org_id:"org",status:"in_progress",owner_notes:"Work"});
 });
});
