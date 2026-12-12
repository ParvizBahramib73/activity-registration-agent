import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MockProgramService} from '../backend/tools/program-service.mjs';
const catalog = JSON.parse(readFileSync(new URL('../data/catalog.json', import.meta.url),'utf8'));
const sports = () => new MockProgramService(catalog,'brightkids');
test('30 synthetic programs, 15 per tenant, unique IDs',()=>{
  assert.equal(catalog.synthetic,true);
  assert.equal(catalog.programs.length,30);
  assert.equal(new Set(catalog.programs.map(p=>p.programId)).size,30);
  for(const c of catalog.clubs) assert.equal(catalog.programs.filter(p=>p.tenantId===c.id).length,15);
  for(const p of catalog.programs) {
    assert.ok(p.minAge<=p.maxAge);
    assert.ok(Number.isSafeInteger(p.price.amountMinor)&&p.price.amountMinor>=0);
    assert.ok(Number.isInteger(p.remainingSeats)&&p.remainingSeats>=0);
  }
});
test('soccer age 8 Saturday <= $150',()=>assert.deepEqual(sports().search({activity:'Soccer',age:8,day:'Saturday',maxPriceMinor:15000}).map(p=>p.programId),['bk-01']));
test('tenant boundary and forged filters',()=>{
  assert.equal(sports().getDetails('fm-01'),null);
  assert.deepEqual(sports().search({activity:'robotics'}),[]);
  assert.throws(()=>sports().search({tenantId:'future-minds'}),TypeError);
  assert.throws(()=>new MockProgramService(catalog,'unknown'),TypeError);
  assert.ok(new MockProgramService(catalog,'future-minds').search().every(p=>p.tenantId==='future-minds'));
});
test('closed and full programs',()=>{
  assert.equal(sports().getDetails('bk-15'),null);
  assert.deepEqual(sports().search({activity:'swimming',age:8,day:'Saturday'}),[]);
  assert.equal(sports().search({activity:'swimming',age:8,day:'Saturday',availableOnly:false})[0].remainingSeats,0);
});
test('invalid filter types and no match',()=>{
  for(const f of [{age:'8'},{age:-1},{maxPriceMinor:-1},{day:'Funday'},{activity:''},{availableOnly:'false'},{level:'expert'},null,[]]) assert.throws(()=>sports().search(f),TypeError);
  assert.deepEqual(sports().search({maxPriceMinor:1}),[]);
});
test('returned records cannot mutate service state',()=>{
  const s=sports(); const r=s.getDetails('bk-01'); r.remainingSeats=999;
  assert.equal(s.getDetails('bk-01').remainingSeats,4);
});
