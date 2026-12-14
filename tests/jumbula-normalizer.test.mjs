import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeJumbulaCatalog,JumbulaContractError} from '../backend/integrations/jumbula/normalizer.mjs';

const tenant={tenantKey:'razi-qa',environment:'qa',businessDomain:'razi-club',familyHubOrigin:'https://family.greenteaplanet.com',enabled:true,sandboxApproved:true,scopeType:'business'};
const receivedAt='2026-12-14T12:00:00.000Z';
const activity={
 activityId:'f0000000-0000-4000-8000-000000000001',
 activityType:'Class',
 name:'Fictional Soccer Club',
 description:'<p>Learn <strong>soccer</strong>.</p><script>alert(1)</script>',
 domain:'fictional-activity-slug',
 business:{id:'900001',name:'Razi Club',domain:'razi-club',timeZone:'America/Los_Angeles',currency:'USD'},
 priceRange:{minimum:12,maximum:3060},
 restriction:{ageType:'age',minimumAge:8,maximumAge:12,ageRestrictionStartsAt:'ActivityDate',minimumGrade:null,maximumGrade:null,gender:null},
 category:[{category:'Sports',subCategory:['Soccer']}],
 day:[{dayOfWeek:'Saturday',startTime:'09:00',endTime:'10:30'}],
 location:{type:'inPerson',inPerson:{name:'Razi Field',city:'North City',state:{name:'MO'},country:'US'},online:null},
 sessionDateRange:{start:'2031-01-04T17:00:00Z',end:'2031-01-04T18:30:00Z'},
 registration:{eligible:'Regular',expressButtonTitle:'Register',disableReason:''},
 spotLeft:24,
 isExpired:false,isFrozen:false
};
const activityResponse={success:true,messages:[],data:{result:[activity],totalCount:1,pageCount:1,currentPage:1,limit:50,offset:0}};
const sessionsResponse={success:true,messages:[],data:{activitySession:[{activityId:activity.activityId,activityName:activity.name,timeZone:'America/Los_Angeles',session:[{scheduleId:'f0000000-0000-4000-9000-000000000001',scheduleTitle:'Saturday Session',restriction:activity.restriction,startDate:'2031-01-04T17:00:00Z',endDate:'2031-01-04T18:30:00Z'}]}],totalCount:1,pageCount:1,currentPage:1,limit:50,offset:0}};
const configurationResponse={success:true,data:{availableViews:{tileView:true,calendarView:true,gridView:true},defaultView:'tilesView',widgetColumns:{description:true,dayAndTime:true,programDates:true,priceRange:true},enableMultipleProgramRegister:false,enableCrossDomainTracking:false,showDefaultImage:false}};
const filtersResponse={success:true,data:{filters:{filter:{showDateTimeFilter:true,showPriceFilter:true,age:{showAgeFilter:true,item:[{key:'8',value:'8',label:'8'}]}}},defaultFilterValues:[],availableViews:{tileView:true,calendarView:true,gridView:true}}};
function normalize(row=activity,overrides={}){
 return normalizeJumbulaCatalog({tenant,receivedAt,activitiesResponse:{...activityResponse,data:{...activityResponse.data,result:[row]}},sessionsResponse,configurationResponse,filtersResponse,...overrides});
}
test('maps a valid activity, trusted tenant, exact price, age, schedule and FamilyHub URL',()=>{
 const result=normalize();
 assert.equal(result.items.length,1);assert.equal(result.quarantined.length,0);
 const item=result.items[0];
 assert.equal(item.tenantKey,'razi-qa');assert.equal(item.businessDomain,'razi-club');
 assert.equal(item.name,'Fictional Soccer Club');assert.equal(item.description,'Learn soccer .');
 assert.deepEqual(item.price,{minimum:'12',maximum:'3060',kind:'catalogTuitionRange'});
 assert.equal(item.currency,'USD');assert.equal(item.minAge,8);assert.equal(item.maxAge,12);
 assert.deepEqual(item.schedules,[{weekday:'Saturday',startTime:'09:00',endTime:'10:30'}]);
 assert.equal(item.sessions[0].sessionId,'f0000000-0000-4000-9000-000000000001');
 assert.ok(item.familyHubUrl.startsWith('https://family.greenteaplanet.com/razi-club/activity-page/'));
 assert.equal(item.recommendationState,'eligible');
});
test('never treats spotLeft as remaining seats and preserves zero capacity',()=>{
 const result=normalize({...activity,spotLeft:0}).items[0];
 assert.deepEqual(result.availability,{remainingSeats:null,reportedScheduleCapacityMaximum:0});
 const missing=normalize({...activity,spotLeft:null}).items[0];
 assert.deepEqual(missing.availability,{remainingSeats:null,reportedScheduleCapacityMaximum:null});
});
test('joins sessions by activityId and treats scheduleId as sessionId',()=>{
 const item=normalize().items[0];
 assert.equal(item.sessions.length,1);
 assert.equal(item.sessions[0].sessionId,'f0000000-0000-4000-9000-000000000001');
 assert.equal(item.sessions[0].startUtc,'2031-01-04T17:00:00.000Z');
 assert.equal(item.sessions[0].scheduleTitle,'Saturday Session');
});
test('preserves explicit null, missing and zero as distinct provenance states',()=>{
 const row={activityId:activity.activityId,activityType:'Class',name:'Null Example',business:{domain:'razi-club',currency:null},priceRange:null,restriction:null,spotLeft:0,category:[],day:[],isExpired:false,isFrozen:false,registration:null};
 const item=normalize(row).items[0];
 assert.equal(item.price,null);assert.equal(item.currency,null);assert.equal(item.availability.reportedScheduleCapacityMaximum,0);
 assert.equal(item.fieldProvenance.price.state,'explicitNull');
 assert.equal(item.fieldProvenance.currency.state,'explicitNull');
 assert.equal(item.fieldProvenance.description.state,'missing');
 assert.equal(item.fieldProvenance.registrationStatus.state,'explicitNull');
 assert.equal(item.fieldProvenance.schedules.state,'observed');
});
test('grade restrictions do not get converted into age bounds',()=>{
 const row={...activity,restriction:{ageType:'grade',minimumAge:9,maximumAge:12,minimumGrade:'3',maximumGrade:'6'}};
 const item=normalize(row).items[0];
 assert.equal(item.minAge,null);assert.equal(item.maxAge,null);
 assert.equal(item.sourceMetadata.rawRestriction.ageType,'grade');
 assert.equal(item.fieldProvenance.minAge.state,'notApplicable');
});
test('strips active HTML from descriptions before returning model-facing text',()=>{
 const item=normalize().items[0];
 assert.doesNotMatch(item.description,/script|alert|<|>/i);
});
test('expired and frozen rows cannot become active registration recommendations',()=>{
 const expired=normalize({...activity,isExpired:true,registration:{eligible:'Disable',expressButtonTitle:'Expired',disableReason:'Expired'}}).items[0];
 assert.equal(expired.recommendationState,'unavailable');
 const frozen=normalize({...activity,isFrozen:true,registration:{eligible:'Disable',expressButtonTitle:'Frozen',disableReason:'Frozen'}}).items[0];
 assert.equal(frozen.recommendationState,'unavailable');
});
test('waitlist is distinct from regular registration',()=>{
 const item=normalize({...activity,registration:{eligible:'WaitList',expressButtonTitle:'Join Waitlist',disableReason:''}}).items[0];
 assert.equal(item.recommendationState,'waitlist');
});
test('unknown enum strings are preserved and do not create a FamilyHub link',()=>{
 const item=normalize({...activity,activityType:'FutureActivity',registration:{eligible:'FutureStatus'}}).items[0];
 assert.equal(item.activityType,'FutureActivity');
 assert.equal(item.registrationStatus.eligible,'FutureStatus');
 assert.equal(item.familyHubUrl,null);
 assert.equal(item.recommendationState,'unknown');
});
test('invalid activity identity is quarantined and never gets a registration URL',()=>{
 const result=normalize({...activity,activityId:null});
 assert.equal(result.items.length,0);assert.equal(result.quarantined.length,1);
 assert.equal(result.quarantined[0].reason,'missing_or_invalid_activity_id');
});
test('conflicting business domain is preserved as a diagnostic and blocks FamilyHub URL',()=>{
 const result=normalize({...activity,business:{...activity.business,domain:'another-club'}});
 const item=result.items[0];
 assert.equal(item.businessDomain,null);assert.equal(item.familyHubUrl,null);
 assert.ok(result.diagnostics.some(d=>d.code==='business_domain_not_in_tenant_mapping'));
});
test('missing sessions remains unknown rather than an observed empty session list',()=>{
 const item=normalize(activity,{sessionsResponse:undefined}).items[0];
 assert.equal(item.sessions,null);
 assert.equal(item.fieldProvenance.sessions.state,'missing');
});
test('configuration and facets are parsed separately from per-activity fields',()=>{
 const result=normalize();
 assert.equal(result.configuration.value.defaultView,'tilesView');
 assert.equal(result.filters.value.filter.showPriceFilter,true);
 assert.equal(result.items[0].price.minimum,'12');
});
test('pagination preserves page index semantics from source contract',()=>{
 const result=normalize();
 assert.deepEqual(result.pagination,{totalCount:1,pageCount:1,currentPage:1,limit:50,offset:0});
});
test('invalid response envelopes and invalid result schemas fail closed',()=>{
 assert.throws(()=>normalize(activity,{activitiesResponse:{success:true,data:{result:'not-array'}}}),JumbulaContractError);
 assert.throws(()=>normalize(activity,{activitiesResponse:{success:false,data:{result:[]}}}),JumbulaContractError);
});
test('missing business domain does not silently use the activity slug or tenant fallback',()=>{
 const row={...activity,business:{...activity.business,domain:null}};
 const item=normalize(row).items[0];
 assert.equal(item.businessDomain,null);assert.equal(item.familyHubUrl,null);
 assert.equal(item.fieldProvenance.businessDomain.state,'explicitNull');
});

test('preserves missing, explicit-null and empty session collections distinctly',()=>{
 const missing=normalize(activity,{sessionsResponse:{success:true,data:{activitySession:[{activityId:activity.activityId}]}}}).items[0];
 const explicitNull=normalize(activity,{sessionsResponse:{success:true,data:{activitySession:[{activityId:activity.activityId,session:null}]}}}).items[0];
 const empty=normalize(activity,{sessionsResponse:{success:true,data:{activitySession:[{activityId:activity.activityId,session:[]}]}}}).items[0];
 assert.equal(missing.sessions,null);assert.equal(missing.fieldProvenance.sessions.state,'missing');
 assert.equal(explicitNull.sessions,null);assert.equal(explicitNull.fieldProvenance.sessions.state,'explicitNull');
 assert.deepEqual(empty.sessions,[]);assert.equal(empty.fieldProvenance.sessions.state,'observed');
});
test('explicitly null business object is not reported as an omitted business domain',()=>{
 const item=normalize({...activity,business:null}).items[0];
 assert.equal(item.businessDomain,null);assert.equal(item.fieldProvenance.businessDomain.state,'explicitNull');
 assert.equal(item.familyHubUrl,null);
});

test('restriction null and omission preserve age-bound provenance',()=>{
 const explicitNull=normalize({...activity,restriction:null}).items[0];
 const missingRow={...activity};delete missingRow.restriction;
 const missing=normalize(missingRow).items[0];
 assert.equal(explicitNull.fieldProvenance.minAge.state,'explicitNull');
 assert.equal(explicitNull.fieldProvenance.maxAge.state,'explicitNull');
 assert.equal(missing.fieldProvenance.minAge.state,'missing');
 assert.equal(missing.fieldProvenance.maxAge.state,'missing');
});

test('normalizer rejects unapproved, partner-owned and production tenant contexts',()=>{
 for(const patch of [{enabled:false},{sandboxApproved:false},{scopeType:'partner'},{environment:'production'}]){
  assert.throws(()=>normalizeJumbulaCatalog({tenant:{...tenant,...patch},activitiesResponse:activityResponse}),/trusted, provisioned sandbox business tenant/);
 }
});
