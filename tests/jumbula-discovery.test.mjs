import test from 'node:test';
import assert from 'node:assert/strict';
import {discoverJumbula,validateJumbulaCriteria} from '../backend/agent/jumbula-discovery.mjs';
const base={
 activityId:'activity-1',activityType:'Class',name:'Fictional Swimming Basics',description:'Synthetic fixture',
 category:[{name:'Swimming',subcategories:['Water safety']}],
 minAge:7,maxAge:11,price:{minimum:'90',maximum:'125.00'},currency:'USD',
 schedules:[{weekday:'Saturday',startTime:'09:00',endTime:'10:00'}],sessions:[],
 timezone:'America/Chicago',familyHubUrl:'https://family.greenteaplanet.com/demo/activity-page/a?type=Y2xhc3M%3D',
 recommendationState:'eligible',sourceMetadata:{rawRestriction:{ageType:'age'}}
};
const catalog=items=>({tenantKey:'demo-qa',items});
const criteria={age:8,activity:'Swimming',day:'Saturday',maxPrice:'150',currency:'USD'};
test('matches activity using category, age, weekday, currency-aware maximum price and valid registration',()=>{
 const result=discoverJumbula({catalog:catalog([base]),criteria});
 assert.equal(result.matches.length,1);
 assert.equal(result.matches[0].activityId,'activity-1');
 assert.equal(result.summary.matched,1);
 assert.ok(result.matches[0].reasons.some(x=>x.includes('Age 8')));
 assert.ok(result.matches[0].reasons.some(x=>x.includes('maximum listed tuition')));
});
test('budget comparison uses exact decimal strings without floating point rounding',()=>{
 const within=discoverJumbula({catalog:catalog([{...base,price:{minimum:'0.1',maximum:'0.30'}}]),criteria:{maxPrice:'0.3',currency:'USD'}});
 const over=discoverJumbula({catalog:catalog([{...base,price:{minimum:'0.1',maximum:'0.3001'}}]),criteria:{maxPrice:'0.3',currency:'USD'}});
 assert.equal(within.matches.length,1);assert.equal(over.excluded.length,1);
});
test('price currency mismatch requires confirmation instead of comparing unlike currencies',()=>{
 const result=discoverJumbula({catalog:catalog([{...base,currency:'CAD'}]),criteria:{maxPrice:'150',currency:'USD'}});
 assert.equal(result.needsConfirmation.length,1);
 assert.match(result.needsConfirmation[0].unknowns[0],/currency/);
});
test('missing price or currency requires confirmation, not a guessed default',()=>{
 for(const patch of [{price:null},{currency:null},{price:{minimum:'20',maximum:null}}]){
  const result=discoverJumbula({catalog:catalog([{...base,...patch}]),criteria:{maxPrice:'150',currency:'USD'}});
  assert.equal(result.needsConfirmation.length,1);
 }
});
test('age outside the published age range excludes the activity',()=>{
 const result=discoverJumbula({catalog:catalog([base]),criteria:{age:12}});
 assert.equal(result.excluded.length,1);
});
test('missing age range requires confirmation when parent provides age',()=>{
 const result=discoverJumbula({catalog:catalog([{...base,minAge:null,maxAge:null,sourceMetadata:{rawRestriction:null}}]),criteria:{age:8}});
 assert.equal(result.needsConfirmation.length,1);
});
test('explicit no-age-restriction is not mistaken for missing age data',()=>{
 const item={...base,minAge:null,maxAge:null,sourceMetadata:{rawRestriction:{ageType:'none'}}};
 const result=discoverJumbula({catalog:catalog([item]),criteria:{age:8}});
 assert.equal(result.matches.length,1);
});
test('grade restriction is not converted into age and requires confirmation',()=>{
 const item={...base,minAge:null,maxAge:null,sourceMetadata:{rawRestriction:{ageType:'grade',minimumGrade:'3',maximumGrade:'5'}}};
 const result=discoverJumbula({catalog:catalog([item]),criteria:{age:8}});
 assert.equal(result.needsConfirmation.length,1);
});
test('weekday matches a listed recurring schedule',()=>{
 const result=discoverJumbula({catalog:catalog([base]),criteria:{day:'Saturday'}});
 assert.equal(result.matches.length,1);
});
test('session weekday can be derived only with a valid IANA time zone',()=>{
 const item={...base,schedules:[],sessions:[{sessionId:'s1',startUtc:'2031-01-04T17:00:00.000Z'}],timezone:'America/Chicago'};
 const result=discoverJumbula({catalog:catalog([item]),criteria:{day:'Saturday'}});
 assert.equal(result.matches.length,1);
});
test('unknown weekday data requires confirmation and is not claimed as a match',()=>{
 const item={...base,schedules:null,sessions:[{sessionId:'s1',startUtc:'2031-01-04T17:00:00.000Z'}],timezone:'PST'};
 const result=discoverJumbula({catalog:catalog([item]),criteria:{day:'Sunday'}});
 assert.equal(result.needsConfirmation.length,1);
});
test('activity category mismatch excludes and absent category requires confirmation',()=>{
 const mismatch=discoverJumbula({catalog:catalog([base]),criteria:{activity:'Soccer'}});
 const missing=discoverJumbula({catalog:catalog([{...base,category:null}]),criteria:{activity:'Soccer'}});
 assert.equal(mismatch.excluded.length,1);assert.equal(missing.needsConfirmation.length,1);
});
test('unavailable registration excludes and waitlist is a separate outcome',()=>{
 const unavailable=discoverJumbula({catalog:catalog([{...base,recommendationState:'unavailable'}])});
 const waitlist=discoverJumbula({catalog:catalog([{...base,recommendationState:'waitlist'}])});
 assert.equal(unavailable.excluded.length,1);assert.equal(waitlist.waitlist.length,1);
});
test('unknown registration or missing FamilyHub link requires confirmation',()=>{
 for(const patch of [{recommendationState:'unknown'},{familyHubUrl:null}]){
  const result=discoverJumbula({catalog:catalog([{...base,...patch}])});
  assert.equal(result.needsConfirmation.length,1);
 }
});
test('no budget, activity or age assumptions are added when parent omits them',()=>{
 const result=discoverJumbula({catalog:catalog([base]),criteria:{}});
 assert.equal(result.matches.length,1);
 assert.deepEqual(result.criteria,{});
});
test('invalid or partial budget and unknown criteria are rejected',()=>{
 for(const criteria of [{maxPrice:'100'},{currency:'USD'},{maxPrice:'-1',currency:'USD'},{maxPrice:'NaN',currency:'USD'},{maxPrice:'1'.repeat(33),currency:'USD'},{tenantKey:'other'},{age:19},{day:'Funday'}]){
  assert.throws(()=>validateJumbulaCriteria(criteria));
 }
});
test('availability disclaimer never claims remaining seats',()=>{
 const result=discoverJumbula({catalog:catalog([{...base,availability:{remainingSeats:null,reportedScheduleCapacityMaximum:0}}])});
 assert.match(result.availabilityDisclaimer,/FamilyHub confirms/);
 assert.doesNotMatch(result.availabilityDisclaimer,/seats remaining: 0/i);
});
test('invalid catalog input fails closed',()=>{
 assert.throws(()=>discoverJumbula({catalog:null}));
 assert.throws(()=>discoverJumbula({catalog:{items:{}}}));
});

test('waitlist is not promoted when a requested constraint remains unknown',()=>{
 const item={...base,recommendationState:'waitlist',minAge:null,maxAge:null,sourceMetadata:{rawRestriction:null}};
 const result=discoverJumbula({catalog:catalog([item]),criteria:{age:8}});
 assert.equal(result.waitlist.length,0);assert.equal(result.needsConfirmation.length,1);
});
test('budget requires exact currency and full maximum tuition within the cap',()=>{
 const result=discoverJumbula({catalog:catalog([{...base,price:{minimum:'100',maximum:'150'}}]),criteria:{maxPrice:'150.00',currency:'USD'}});
 assert.equal(result.matches.length,1);
});
