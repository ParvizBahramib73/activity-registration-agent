import {buildFamilyHubActivityUrl} from './familyhub-url.mjs';
const ACTIVITY_ENDPOINT='GetWebConnectActivities';
const SESSIONS_ENDPOINT='GetWebConnectActivitiesSessions';
const CONFIG_ENDPOINT='GetConfigurationSetting';
const FILTERS_ENDPOINT='GetWebConnectFilter';
const MAX_DESCRIPTION_LENGTH=3000;
const MAX_DIAGNOSTICS=100;

export class JumbulaContractError extends Error{
 constructor(message,endpoint){super(message);this.name='JumbulaContractError';this.endpoint=endpoint;}
}
const isObject=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const has=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
function provenance(state,sourceEndpoint,jsonPointer,receivedAt,derivedFrom){
 const item={state,sourceEndpoint,jsonPointer,receivedAt};
 if(derivedFrom)item.derivedFrom=derivedFrom;
 return item;
}
function readValue(object,key,endpoint,pointer,receivedAt){
 if(!isObject(object)||!has(object,key))return {value:null,provenance:provenance('missing',endpoint,pointer+'/'+key,receivedAt)};
 const value=object[key];
 if(value===null)return {value:null,provenance:provenance('explicitNull',endpoint,pointer+'/'+key,receivedAt)};
 return {value,provenance:provenance('observed',endpoint,pointer+'/'+key,receivedAt)};
}
function readNestedString(object,parentKey,key,endpoint,pointer,receivedAt,options={}){
 const parentPointer=pointer+'/'+parentKey;
 if(!isObject(object)||!has(object,parentKey))return {value:null,provenance:provenance('missing',endpoint,parentPointer+'/'+key,receivedAt)};
 const parent=object[parentKey];
 if(parent===null)return {value:null,provenance:provenance('explicitNull',endpoint,parentPointer,receivedAt)};
 if(!isObject(parent))return {value:null,provenance:provenance('invalid',endpoint,parentPointer,receivedAt)};
 return readString(parent,key,endpoint,parentPointer,receivedAt,options);
}
function readString(object,key,endpoint,pointer,receivedAt,{max=5000,allowEmpty=false}={}){
 const field=readValue(object,key,endpoint,pointer,receivedAt);
 if(field.value===null)return field;
 if(typeof field.value!=='string'||field.value.length>max||(!allowEmpty&&!field.value.trim())){
  return {value:null,provenance:provenance('invalid',endpoint,pointer+'/'+key,receivedAt)};
 }
 return field;
}
function readBoolean(object,key,endpoint,pointer,receivedAt){
 const field=readValue(object,key,endpoint,pointer,receivedAt);
 if(field.value===null)return field;
 if(typeof field.value!=='boolean')return {value:null,provenance:provenance('invalid',endpoint,pointer+'/'+key,receivedAt)};
 return field;
}
function readInteger(object,key,endpoint,pointer,receivedAt,{min=0,max=Number.MAX_SAFE_INTEGER}={}){
 const field=readValue(object,key,endpoint,pointer,receivedAt);
 if(field.value===null)return field;
 if(!Number.isSafeInteger(field.value)||field.value<min||field.value>max)return {value:null,provenance:provenance('invalid',endpoint,pointer+'/'+key,receivedAt)};
 return field;
}
function decimalString(value){
 if(typeof value==='number'&&Number.isFinite(value))value=String(value);
 if(typeof value!=='string'||!/^\d+(?:\.\d+)?$/.test(value))return null;
 const [whole,fraction]=value.split('.');
 return fraction===undefined?whole:whole+'.'+fraction;
}
function readDecimal(object,key,endpoint,pointer,receivedAt){
 const field=readValue(object,key,endpoint,pointer,receivedAt);
 if(field.value===null)return field;
 const value=decimalString(field.value);
 return value===null?{value:null,provenance:provenance('invalid',endpoint,pointer+'/'+key,receivedAt)}:{value,provenance:field.provenance};
}
function readEnvelope(response,endpoint,dataKey){
 if(!isObject(response))throw new JumbulaContractError('Response must be a JSON object',endpoint);
 if(response.success===false)throw new JumbulaContractError('Jumbula returned an unsuccessful response',endpoint);
 if(!isObject(response.data))throw new JumbulaContractError('Response data object is missing',endpoint);
 if(dataKey&&!Array.isArray(response.data[dataKey]))throw new JumbulaContractError('Expected data.'+dataKey+' to be an array',endpoint);
 return response.data;
}
function safeReceivedAt(value){
 const date=value===undefined?new Date():new Date(value);
 if(Number.isNaN(date.getTime()))throw new TypeError('Invalid receivedAt timestamp');
 return date.toISOString();
}
function normalizeUtcDate(value){return typeof value==='string'&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():null;}
function plainText(html){
 if(typeof html!=='string')return null;
 return html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,' ')
  .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi,' ')
  .replace(/<[^>]*>/g,' ')
  .replace(/&nbsp;/gi,' ')
  .replace(/&amp;/gi,'&')
  .replace(/&lt;/gi,'<')
  .replace(/&gt;/gi,'>')
  .replace(/&quot;/gi,'"')
  .replace(/&#39;|&apos;/gi,"'")
  .replace(/\s+/g,' ').trim().slice(0,MAX_DESCRIPTION_LENGTH);
}
function validDomain(value){
 return typeof value==='string'&&value.length<=80&&/^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/i.test(value);
}
function validOpaqueId(value){
 return typeof value==='string'&&value.trim().length>0&&value.length<=128&&!/[\u0000-\u001f/\\]/.test(value);
}
function mapRestriction(restriction,endpoint,pointer,receivedAt,fieldProvenance){
 const raw=restriction===undefined?{value:null,provenance:provenance('missing',endpoint,pointer+'/restriction',receivedAt)}:restriction===null?{value:null,provenance:provenance('explicitNull',endpoint,pointer+'/restriction',receivedAt)}:isObject(restriction)?{value:restriction,provenance:provenance('observed',endpoint,pointer+'/restriction',receivedAt)}:{value:null,provenance:provenance('invalid',endpoint,pointer+'/restriction',receivedAt)};
 if(!isObject(restriction)){
  fieldProvenance.minAge=provenance(raw.provenance.state,endpoint,pointer+'/restriction/minimumAge',receivedAt);
  fieldProvenance.maxAge=provenance(raw.provenance.state,endpoint,pointer+'/restriction/maximumAge',receivedAt);
  return {minAge:null,maxAge:null,source:raw.value,provenance:raw.provenance};
 }
 const ageType=readString(restriction,'ageType',endpoint,pointer+'/restriction',receivedAt,{max:80});
 const minAge=readInteger(restriction,'minimumAge',endpoint,pointer+'/restriction',receivedAt);
 const maxAge=readInteger(restriction,'maximumAge',endpoint,pointer+'/restriction',receivedAt);
 const ageBased=ageType.value==='age';
 const notAgeBased=ageType.value==='grade'||ageType.value==='none';
 fieldProvenance.minAge=ageBased?minAge.provenance:provenance(notAgeBased?'notApplicable':'unknown',endpoint,pointer+'/restriction/minimumAge',receivedAt);
 fieldProvenance.maxAge=ageBased?maxAge.provenance:provenance(notAgeBased?'notApplicable':'unknown',endpoint,pointer+'/restriction/maximumAge',receivedAt);
 return {
  minAge:ageBased?minAge.value:null,
  maxAge:ageBased?maxAge.value:null,
  source:{
   ageType:ageType.value,
   ageRestrictionStartsAt:readString(restriction,'ageRestrictionStartsAt',endpoint,pointer+'/restriction',receivedAt,{max:80}).value,
   minimumGrade:readString(restriction,'minimumGrade',endpoint,pointer+'/restriction',receivedAt,{max:80}).value,
   maximumGrade:readString(restriction,'maximumGrade',endpoint,pointer+'/restriction',receivedAt,{max:80}).value,
   gender:readString(restriction,'gender',endpoint,pointer+'/restriction',receivedAt,{max:80}).value
  },
  provenance:raw.provenance
 };
}
function mapSessions(response,receivedAt,diagnostics){
 if(response===undefined||response===null)return {byActivity:new Map(),fieldProvenanceByActivity:new Map(),provenance:provenance(response===null?'explicitNull':'missing',SESSIONS_ENDPOINT,'/data/activitySession',receivedAt)};
 const data=readEnvelope(response,SESSIONS_ENDPOINT,'activitySession');
 const byActivity=new Map();
 const fieldProvenanceByActivity=new Map();
 data.activitySession.forEach((row,index)=>{
  const pointer='/data/activitySession/'+index;
  if(!isObject(row)||!validOpaqueId(row.activityId)){
   diagnostics.push({code:'invalid_session_group_identity',endpoint:SESSIONS_ENDPOINT,jsonPointer:pointer});
   return;
  }
  const sessionField=readValue(row,'session',SESSIONS_ENDPOINT,pointer,receivedAt);
  if(sessionField.value!==null&&!Array.isArray(sessionField.value)){
   diagnostics.push({code:'invalid_session_collection',endpoint:SESSIONS_ENDPOINT,jsonPointer:pointer+'/session'});
   byActivity.set(row.activityId,null);
   fieldProvenanceByActivity.set(row.activityId,provenance('invalid',SESSIONS_ENDPOINT,pointer+'/session',receivedAt));
   return;
  }
  const sessions=Array.isArray(sessionField.value)?sessionField.value:null;
  const mapped=sessions===null?null:sessions.map((session,sessionIndex)=>{
   const p=pointer+'/session/'+sessionIndex;
   if(!isObject(session)){
    diagnostics.push({code:'invalid_session_record',endpoint:SESSIONS_ENDPOINT,jsonPointer:p});
    return null;
   }
   const start=readString(session,'startDate',SESSIONS_ENDPOINT,p,receivedAt,{max:64});
   const end=readString(session,'endDate',SESSIONS_ENDPOINT,p,receivedAt,{max:64});
   const startDate=start.value&&Number.isFinite(Date.parse(start.value))?new Date(start.value).toISOString():null;
   const endDate=end.value&&Number.isFinite(Date.parse(end.value))?new Date(end.value).toISOString():null;
   if(!startDate||!endDate||Date.parse(endDate)<=Date.parse(startDate)){
    diagnostics.push({code:'invalid_session_interval',endpoint:SESSIONS_ENDPOINT,jsonPointer:p});
   }
   const sessionId=readString(session,'scheduleId',SESSIONS_ENDPOINT,p,receivedAt,{max:128});
   if(sessionId.value===null||!validOpaqueId(sessionId.value))diagnostics.push({code:'missing_session_id',endpoint:SESSIONS_ENDPOINT,jsonPointer:p+'/scheduleId'});
   return {
    sessionId:sessionId.value,
    scheduleTitle:readString(session,'scheduleTitle',SESSIONS_ENDPOINT,p,receivedAt,{max:300}).value,
    startUtc:startDate,
    endUtc:endDate,
    restriction:mapRestriction(session.restriction,SESSIONS_ENDPOINT,p,receivedAt,{}).source,
    provenance:{
     sessionId:sessionId.provenance,
     startUtc:provenance(startDate?'derived':'invalid',SESSIONS_ENDPOINT,p+'/startDate',receivedAt,['startDate']),
     endUtc:provenance(endDate?'derived':'invalid',SESSIONS_ENDPOINT,p+'/endDate',receivedAt,['endDate'])
    }
   };
  }).filter(Boolean);
  byActivity.set(row.activityId,mapped);
  fieldProvenanceByActivity.set(row.activityId,sessionField.provenance);
 });
 return {byActivity,fieldProvenanceByActivity,provenance:provenance('observed',SESSIONS_ENDPOINT,'/data/activitySession',receivedAt)};
}
function mapConfiguration(response,receivedAt){
 if(response===undefined||response===null)return {value:null,provenance:provenance(response===null?'explicitNull':'missing',CONFIG_ENDPOINT,'/data',receivedAt)};
 const data=readEnvelope(response,CONFIG_ENDPOINT);
 const fields={};
 const view=readValue(data,'availableViews',CONFIG_ENDPOINT,'/data',receivedAt);
 const columns=readValue(data,'widgetColumns',CONFIG_ENDPOINT,'/data',receivedAt);
 const value={
  availableViews:isObject(view.value)?{
   tileView:readBoolean(view.value,'tileView',CONFIG_ENDPOINT,'/data/availableViews',receivedAt).value,
   calendarView:readBoolean(view.value,'calendarView',CONFIG_ENDPOINT,'/data/availableViews',receivedAt).value,
   gridView:readBoolean(view.value,'gridView',CONFIG_ENDPOINT,'/data/availableViews',receivedAt).value
  }:null,
  defaultView:readString(data,'defaultView',CONFIG_ENDPOINT,'/data',receivedAt,{max:80}).value,
  widgetColumns:isObject(columns.value)?{
   description:readBoolean(columns.value,'description',CONFIG_ENDPOINT,'/data/widgetColumns',receivedAt).value,
   dayAndTime:readBoolean(columns.value,'dayAndTime',CONFIG_ENDPOINT,'/data/widgetColumns',receivedAt).value,
   programDates:readBoolean(columns.value,'programDates',CONFIG_ENDPOINT,'/data/widgetColumns',receivedAt).value,
   priceRange:readBoolean(columns.value,'priceRange',CONFIG_ENDPOINT,'/data/widgetColumns',receivedAt).value
  }:null,
  enableMultipleProgramRegister:readBoolean(data,'enableMultipleProgramRegister',CONFIG_ENDPOINT,'/data',receivedAt).value,
  enableCrossDomainTracking:readBoolean(data,'enableCrossDomainTracking',CONFIG_ENDPOINT,'/data',receivedAt).value,
  showDefaultImage:readBoolean(data,'showDefaultImage',CONFIG_ENDPOINT,'/data',receivedAt).value
 };
 for(const key of ['availableViews','defaultView','widgetColumns','enableMultipleProgramRegister','enableCrossDomainTracking','showDefaultImage'])fields[key]=readValue(data,key,CONFIG_ENDPOINT,'/data',receivedAt).provenance;
 return {value,provenance:provenance('observed',CONFIG_ENDPOINT,'/data',receivedAt),fieldProvenance:fields};
}
function mapFilters(response,receivedAt){
 if(response===undefined||response===null)return {value:null,provenance:provenance(response===null?'explicitNull':'missing',FILTERS_ENDPOINT,'/data',receivedAt)};
 const data=readEnvelope(response,FILTERS_ENDPOINT);
 const filters=data.filters;
 if(filters!==undefined&&filters!==null&&!isObject(filters))throw new JumbulaContractError('filters must be an object or null',FILTERS_ENDPOINT);
 const filter=filters?.filter;
 if(filter!==undefined&&filter!==null&&!isObject(filter))throw new JumbulaContractError('filters.filter must be an object or null',FILTERS_ENDPOINT);
 const availableViews=readValue(data,'availableViews',FILTERS_ENDPOINT,'/data',receivedAt);
 const defaults=readValue(data,'defaultFilterValues',FILTERS_ENDPOINT,'/data',receivedAt);
 if(defaults.value!==null&&!Array.isArray(defaults.value))throw new JumbulaContractError('defaultFilterValues must be an array or null',FILTERS_ENDPOINT);
 return {
  value:{
   filter:filter??null,
   defaultFilterValues:defaults.value,
   availableViews:availableViews.value
  },
  provenance:provenance('observed',FILTERS_ENDPOINT,'/data',receivedAt)
 };
}
function mapActivity(row,index,tenant,sessionsData,receivedAt,diagnostics){
 const pointer='/data/result/'+index;
 if(!isObject(row)||!validOpaqueId(row.activityId)){
  return {quarantined:true,reason:'missing_or_invalid_activity_id',jsonPointer:pointer};
 }
 const fieldProvenance={};
 const id=readString(row,'activityId',ACTIVITY_ENDPOINT,pointer,receivedAt,{max:128});
 const type=readString(row,'activityType',ACTIVITY_ENDPOINT,pointer,receivedAt,{max:80});
 const name=readString(row,'name',ACTIVITY_ENDPOINT,pointer,receivedAt,{max:500});
 const business=isObject(row.business)?row.business:null;
 const apiDomain=readNestedString(row,'business','domain',ACTIVITY_ENDPOINT,pointer,receivedAt,{max:80});
 const trustedDomain=validDomain(apiDomain.value)&&apiDomain.value===tenant.businessDomain?apiDomain.value:null;
 const domainConflict=apiDomain.value!==null&&trustedDomain===null;
 if(domainConflict)diagnostics.push({code:'business_domain_not_in_tenant_mapping',endpoint:ACTIVITY_ENDPOINT,jsonPointer:pointer+'/business/domain'});
 const familyHubDomain=trustedDomain;
 fieldProvenance.activityId=id.provenance;
 fieldProvenance.activityType=type.provenance;
 fieldProvenance.name=name.provenance;
 fieldProvenance.businessDomain=domainConflict?provenance('invalid',ACTIVITY_ENDPOINT,pointer+'/business/domain',receivedAt):apiDomain.provenance;
 fieldProvenance.tenantKey=provenance('derived','server-provisioned-tenant','/tenantKey',receivedAt,['tenant.tenantKey']);
 const description=readString(row,'description',ACTIVITY_ENDPOINT,pointer,receivedAt,{max:20000});
 const rawDescription=description.value;
 const cleanDescription=rawDescription===null?null:plainText(rawDescription);
 fieldProvenance.description=rawDescription===null?description.provenance:provenance('derived',ACTIVITY_ENDPOINT,pointer+'/description',receivedAt,['HTML stripped; length capped']);
 const categoryField=readValue(row,'category',ACTIVITY_ENDPOINT,pointer,receivedAt);
 let categories=null;
 if(Array.isArray(categoryField.value)){
  categories=categoryField.value.map(item=>isObject(item)?{
   name:readString(item,'category',ACTIVITY_ENDPOINT,pointer+'/category',receivedAt,{max:200}).value,
   subcategories:Array.isArray(item.subCategory)?item.subCategory.filter(v=>typeof v==='string').slice(0,50):null
  }:null).filter(Boolean);
 }else if(categoryField.value!==null&&categoryField.value!==undefined){
  fieldProvenance.category=provenance('invalid',ACTIVITY_ENDPOINT,pointer+'/category',receivedAt);
  diagnostics.push({code:'invalid_category_shape',endpoint:ACTIVITY_ENDPOINT,jsonPointer:pointer+'/category'});
 }else fieldProvenance.category=categoryField.provenance;
 if(Array.isArray(categoryField.value))fieldProvenance.category=categoryField.provenance;
 const restriction=mapRestriction(row.restriction,ACTIVITY_ENDPOINT,pointer,receivedAt,fieldProvenance);
 const priceField=readValue(row,'priceRange',ACTIVITY_ENDPOINT,pointer,receivedAt);
 let price=null;
 if(isObject(priceField.value)){
  const min=readDecimal(priceField.value,'minimum',ACTIVITY_ENDPOINT,pointer+'/priceRange',receivedAt);
  const max=readDecimal(priceField.value,'maximum',ACTIVITY_ENDPOINT,pointer+'/priceRange',receivedAt);
  price={minimum:min.value,maximum:max.value,kind:'catalogTuitionRange'};
  fieldProvenance.price=priceField.provenance;
 }else fieldProvenance.price=priceField.provenance;
 const currency=readNestedString(row,'business','currency',ACTIVITY_ENDPOINT,pointer,receivedAt,{max:12});
 fieldProvenance.currency=currency.provenance;
 const dayField=readValue(row,'day',ACTIVITY_ENDPOINT,pointer,receivedAt);
 let schedules=null;
 if(Array.isArray(dayField.value)){
  schedules=dayField.value.map((item,itemIndex)=>isObject(item)?{
   weekday:readString(item,'dayOfWeek',ACTIVITY_ENDPOINT,pointer+'/day/'+itemIndex,receivedAt,{max:30}).value,
   startTime:readString(item,'startTime',ACTIVITY_ENDPOINT,pointer+'/day/'+itemIndex,receivedAt,{max:20}).value,
   endTime:readString(item,'endTime',ACTIVITY_ENDPOINT,pointer+'/day/'+itemIndex,receivedAt,{max:20}).value
  }:null).filter(Boolean);
  fieldProvenance.schedules=dayField.provenance;
 }else fieldProvenance.schedules=dayField.provenance;
 const hasSessionGroup=sessionsData.byActivity.has(id.value);
 const sessions=hasSessionGroup?sessionsData.byActivity.get(id.value):null;
 fieldProvenance.sessions=hasSessionGroup?sessionsData.fieldProvenanceByActivity.get(id.value):provenance(sessionsData.provenance.state==='observed'?'missing':sessionsData.provenance.state,SESSIONS_ENDPOINT,'/data/activitySession',receivedAt);
 const capacity=readInteger(row,'spotLeft',ACTIVITY_ENDPOINT,pointer,receivedAt);
 fieldProvenance.availability=provenance(capacity.value===null?capacity.provenance.state:'derived',ACTIVITY_ENDPOINT,pointer+'/spotLeft',receivedAt,['spotLeft is maximum configured schedule capacity; not remaining seats']);
 const isExpired=readBoolean(row,'isExpired',ACTIVITY_ENDPOINT,pointer,receivedAt);
 const isFrozen=readBoolean(row,'isFrozen',ACTIVITY_ENDPOINT,pointer,receivedAt);
 const registrationField=readValue(row,'registration',ACTIVITY_ENDPOINT,pointer,receivedAt);
 let registrationStatus=null;
 if(isObject(registrationField.value)){
  registrationStatus={
   eligible:readString(registrationField.value,'eligible',ACTIVITY_ENDPOINT,pointer+'/registration',receivedAt,{max:80}).value,
   disableReason:readString(registrationField.value,'disableReason',ACTIVITY_ENDPOINT,pointer+'/registration',receivedAt,{max:200}).value,
   buttonTitle:readString(registrationField.value,'expressButtonTitle',ACTIVITY_ENDPOINT,pointer+'/registration',receivedAt,{max:100}).value,
   isExpired:isExpired.value,
   isFrozen:isFrozen.value
  };
 }
 fieldProvenance.registrationStatus=registrationField.provenance;
 const eligible=registrationStatus?.eligible;
 let recommendationState='unknown';
 if(isExpired.value===true||isFrozen.value===true||eligible==='Disable'||eligible==='Expired'||eligible==='Frozen')recommendationState='unavailable';
 else if(eligible==='WaitList')recommendationState='waitlist';
 else if(eligible==='Regular'&&isExpired.value===false&&isFrozen.value===false)recommendationState='eligible';
 const timezone=readNestedString(row,'business','timeZone',ACTIVITY_ENDPOINT,pointer,receivedAt,{max:80});
 const locationField=readValue(row,'location',ACTIVITY_ENDPOINT,pointer,receivedAt);
 let location=null;
 if(isObject(locationField.value)){
  const inPerson=locationField.value.inPerson;
  const state=isObject(inPerson)?inPerson.state:null;
  location={
   type:readString(locationField.value,'type',ACTIVITY_ENDPOINT,pointer+'/location',receivedAt,{max:40}).value,
   inPerson:isObject(inPerson)?{
    name:readString(inPerson,'name',ACTIVITY_ENDPOINT,pointer+'/location/inPerson',receivedAt,{max:200}).value,
    city:readString(inPerson,'city',ACTIVITY_ENDPOINT,pointer+'/location/inPerson',receivedAt,{max:120}).value,
    state:isObject(state)?readString(state,'name',ACTIVITY_ENDPOINT,pointer+'/location/inPerson/state',receivedAt,{max:80}).value:null,
    country:readString(inPerson,'country',ACTIVITY_ENDPOINT,pointer+'/location/inPerson',receivedAt,{max:80}).value
   }:null,
   online:isObject(locationField.value.online)?{
    meetingApp:readString(locationField.value.online,'meetingApp',ACTIVITY_ENDPOINT,pointer+'/location/online',receivedAt,{max:100}).value
    // Deliberately omit the online meeting link from model context.
   }:null
  };
 }
 const canBuildUrl=type.value==='Class'&&familyHubDomain!==null&&validOpaqueId(id.value);
 let familyHubUrl=null;
 if(canBuildUrl){
  // Constructed by caller using the tenant's fixed, allowlisted FamilyHub origin.
  familyHubUrl={activityId:id.value,activityType:type.value,businessDomain:familyHubDomain};
 }
 fieldProvenance.familyHubUrl=provenance(familyHubUrl?'derived':'unknown','FamilyHub URL builder',pointer,receivedAt,familyHubUrl?['validated activityId','supported Class activityType','business.domain matches provisioned tenant']:['requires supported type and verified tenant business domain']);
 const sourceMetadata={
  retrievedAt:receivedAt,
  sources:[ACTIVITY_ENDPOINT,...(sessionsData.byActivity.has(id.value)?[SESSIONS_ENDPOINT]:[])],
  rawRestriction:restriction.source,
  diagnostics:domainConflict?['business_domain_not_in_tenant_mapping']:[]
 };
 const item={
  activityId:id.value,activityType:type.value,tenantKey:tenant.tenantKey,businessDomain:trustedDomain,
  name:name.value,description:cleanDescription,category:categories,
  minAge:restriction.minAge,maxAge:restriction.maxAge,
  price,currency:currency.value,
  schedules,sessions,
  sessionDateRange:isObject(row.sessionDateRange)?{
   start:normalizeUtcDate(readString(row.sessionDateRange,'start',ACTIVITY_ENDPOINT,pointer+'/sessionDateRange',receivedAt,{max:64}).value),
   end:normalizeUtcDate(readString(row.sessionDateRange,'end',ACTIVITY_ENDPOINT,pointer+'/sessionDateRange',receivedAt,{max:64}).value)
  }:null,
  timezone:timezone.value,location,
  availability:{remainingSeats:null,reportedScheduleCapacityMaximum:capacity.value},
  registrationStatus,recommendationState,
  familyHubUrl,
  sourceMetadata,
  fieldProvenance
 };
 return {quarantined:false,item};
}
export function normalizeJumbulaCatalog({tenant,activitiesResponse,sessionsResponse,configurationResponse,filtersResponse,receivedAt}){
 if(!isObject(tenant)||typeof tenant.tenantKey!=='string'||!/^[a-z0-9][a-z0-9-]{0,39}$/.test(tenant.tenantKey)||tenant.enabled!==true||tenant.sandboxApproved!==true||tenant.scopeType!=='business'||(tenant.environment!=='qa'&&tenant.environment!=='development')||typeof tenant.businessDomain!=='string'||!validDomain(tenant.businessDomain)||typeof tenant.familyHubOrigin!=='string')throw new TypeError('A trusted, provisioned sandbox business tenant is required');
 const at=safeReceivedAt(receivedAt);
 const activityData=readEnvelope(activitiesResponse,ACTIVITY_ENDPOINT,'result');
 const diagnostics=[];
 const sessionData=mapSessions(sessionsResponse,at,diagnostics);
 const items=[],quarantined=[];
 activityData.result.forEach((row,index)=>{
  const result=mapActivity(row,index,tenant,sessionData,at,diagnostics);
  if(result.quarantined)quarantined.push(result);
  else{
   if(result.item.familyHubUrl){
    try{
     result.item.familyHubUrl=buildFamilyHubActivityUrl({
      origin:tenant.familyHubOrigin,
      bizDomain:result.item.familyHubUrl.businessDomain,
      activityId:result.item.familyHubUrl.activityId,
      activityType:result.item.familyHubUrl.activityType
     });
    }catch{
     result.item.familyHubUrl=null;
     result.item.fieldProvenance.familyHubUrl=provenance('invalid','FamilyHub URL builder','/familyHubUrl',at);
     diagnostics.push({code:'familyhub_url_not_buildable',endpoint:ACTIVITY_ENDPOINT,jsonPointer:'/data/result/'+index});
    }
   }
   items.push(result.item);
  }
 });
 const pagination={
  totalCount:readInteger(activityData,'totalCount',ACTIVITY_ENDPOINT,'/data',at).value,
  pageCount:readInteger(activityData,'pageCount',ACTIVITY_ENDPOINT,'/data',at).value,
  currentPage:readInteger(activityData,'currentPage',ACTIVITY_ENDPOINT,'/data',at).value,
  limit:readInteger(activityData,'limit',ACTIVITY_ENDPOINT,'/data',at).value,
  offset:readInteger(activityData,'offset',ACTIVITY_ENDPOINT,'/data',at).value
 };
 return {
  tenantKey:tenant.tenantKey,receivedAt:at,
  configuration:mapConfiguration(configurationResponse,at),
  filters:mapFilters(filtersResponse,at),
  items,quarantined,pagination,diagnostics:diagnostics.slice(0,MAX_DIAGNOSTICS)
 };
}
