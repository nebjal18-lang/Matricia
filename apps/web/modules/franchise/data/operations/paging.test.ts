import { describe, expect, it, vi } from "vitest";
import { collectOperationPages } from "./paging";

describe("complete bounded franchise operation lists",()=>{
 it("refuses an oversized history without returning its first 5000 rows",async()=>{
  const query=vi.fn(async(from:number,to:number)=>({data:Array.from({length:to-from+1},(_,i)=>from+i),error:null}));
  expect(await collectOperationPages(query)).toEqual({data:[],error:{code:"READ_LIMIT_EXCEEDED"}});
  expect(query).toHaveBeenCalledTimes(51);
  expect(query).toHaveBeenLastCalledWith(5000,5000);
 });
 it("accepts exactly 5000 rows after checking the empty sentinel",async()=>{
  const result=await collectOperationPages(async(from,to)=>({data:Array.from({length:Math.max(0,Math.min(to+1,5000)-from)},(_,i)=>from+i),error:null}));
  expect(result.error).toBeNull();expect(result.data).toHaveLength(5000);
 });
 it("does not retain successful early pages after a later page fails",async()=>{
  const error={code:"08006"};
  const result=await collectOperationPages(async(from)=>from===0?{data:Array.from({length:100},(_,id)=>id),error:null}:{data:null,error});
  expect(result).toEqual({data:[],error});
 });
 it("treats a missing payload as an incident, distinct from an empty successful page",async()=>{
  expect((await collectOperationPages(async()=>({data:null,error:null}))).error).toBeInstanceOf(Error);
  expect(await collectOperationPages(async()=>({data:[],error:null}))).toEqual({data:[],error:null});
 });
});
