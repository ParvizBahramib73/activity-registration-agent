import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHandler} from '../backend/api/handler.mjs';
const catalog=JSON.parse(readFileSync(new URL('../data/catalog.json',import.meta.url),'utf8'));
const handle=createHandler(catalog);
const send=async(body,tenant='brightkids')=>handle(new Request('https://demo.example/api/demo/'+tenant+'/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));
test('three turns retain activity, age, day and budget',async()=>{
 const a=await(await send({message:'I want soccer'})).json();assert.equal(a.context.activity,'soccer');assert.match(a.message,/How old/);
 const b=await(await send({message:'8',context:a.context})).json();assert.equal(b.context.age,8);
 const c=await(await send({message:'Saturday under $150',context:b.context})).json();assert.deepEqual(c.programs.map(p=>p.programId),['bk-01']);assert.equal(c.context.maxPriceMinor,15000);
});
test('new age and day override previous preferences',async()=>{
 const b=await(await send({message:'9 years old Sunday',context:{age:8,activity:'soccer',day:'Saturday'}})).json();assert.equal(b.context.age,9);assert.equal(b.context.day,'Sunday');assert.equal(b.programs[0].programId,'bk-02');
});
test('explicit reset of budget and day',async()=>{
 const b=await(await send({message:'Any day, no budget limit',context:{age:8,activity:'soccer',day:'Saturday',maxPriceMinor:1}})).json();assert.equal(b.context.day,undefined);assert.equal(b.context.maxPriceMinor,undefined);assert.equal(b.programs[0].programId,'bk-01');
});
test('reject context injection and invalid fields',async()=>{
 for(const context of [{tenantId:'future-minds'},{age:99},{maxPriceMinor:-1},{day:'Funday'},{activity:'unknown'},null,[]])assert.equal((await send({message:'soccer',context})).status,400);
});
test('context cannot bypass catalog scope',async()=>{
 const b=await(await send({message:'Saturday',context:{age:8,activity:'robotics'}})).json();assert.deepEqual(b.programs,[]);
});
test('new conversation has no previous age',async()=>{
 const b=await(await send({message:'soccer',reset:true,context:{age:8}})).json();assert.equal(b.context.age,undefined);assert.equal(b.programs.length,0);
});
test('unrelated message does not repeat results',async()=>{
 const b=await(await send({message:'hello',context:{age:8,activity:'soccer'}})).json();assert.deepEqual(b.programs,[]);assert.equal(b.context.age,8);
});
