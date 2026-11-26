import { describe,expect,it } from "vitest";
import { emptyRecord,recordPayload,WINGS,type Wing } from "./business-records";

describe("business record validation",()=>{
  it("creates valid records for each wing with no fictitious defaults",()=>{
    for(const wing of Object.keys(WINGS) as Wing[]){
      const row=recordPayload({...emptyRecord(),title:" Record ",category:WINGS[wing].categories[0]!},wing);
      expect(row.title).toBe("Record");expect(row.amount).toBeNull();expect(row.currency).toBeNull();expect(row.project_id).toBeNull();
    }
  });
  it("requires a title and rejects categories belonging to another wing",()=>{
    expect(()=>recordPayload(emptyRecord(),"hr")).toThrow();
    expect(()=>recordPayload({...emptyRecord(),title:"Payroll",category:"Invoice"},"hr")).toThrow();
  });
  it("requires currency and amount together and validates amounts",()=>{
    expect(()=>recordPayload({...emptyRecord(),title:"Invoice",amount:"100"},"finance")).toThrow();
    expect(()=>recordPayload({...emptyRecord(),title:"Invoice",amount:"-10",currency:"INR"},"finance")).toThrow();
    expect(()=>recordPayload({...emptyRecord(),title:"Invoice",amount:"1.001",currency:"INR"},"finance")).toThrow();
    expect(recordPayload({...emptyRecord(),title:"Invoice",amount:"125.50",currency:"inr"},"finance")).toMatchObject({amount:125.5,currency:"INR"});
  });
  it("rejects invalid dates and statuses",()=>{
    expect(()=>recordPayload({...emptyRecord(),title:"Record",record_date:"2026-02-30"},"legal")).toThrow();
    expect(()=>recordPayload({...emptyRecord(),title:"Record",status:"invalid"},"legal")).toThrow();
  });
});
