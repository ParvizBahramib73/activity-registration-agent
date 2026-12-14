const API_ORIGINS=new Set(['https://apigateway.jumbula.com','https://apigateway.greenteaplanet.com','https://apigateway.aftersearch.com']);
const FILTER_FIELDS=new Set(['activityId','age','grade','day','startDate','endDate','startTime','endTime','hasInPerson','hasOnline','addressName','address','subCategory','minimumPrice','maximumPrice','activityType','instructor','hasEarlyBird','hasMale','hasFemale','offset','limit']);
const ARRAY_FIELDS=new Set(['activityId','age','grade','day','addressName','address','subCategory','activityType','instructor']);
const BOOLEAN_FIELDS=new Set(['hasInPerson','hasOnline','hasEarlyBird','hasMale','hasFemale']);
const DATE_FIELDS=new Set(['startDate','endDate','startTime','endTime']);
function assertText(value,label,max=128){if(typeof value!=='string'||!value.trim()||value.length>max||/[\u0000-\u001f]/.test(value))throw new TypeError('Invalid '+label);return value.trim();}
export function validateWebConnectFilter(filter={}){
 if(!filter||typeof filter!=='object'||Array.isArray(filter)||Object.keys(filter).some(k=>!FILTER_FIELDS.has(k)))throw new TypeError('Invalid WebConnect filter');
 const result={};
 for(const [key,value] of Object.entries(filter)){
  if(ARRAY_FIELDS.has(key)){
   if(!Array.isArray(value)||value.length>50)throw new TypeError('Invalid '+key);
   result[key]=value.map(v=>assertText(v,key,128));
  }else if(DATE_FIELDS.has(key)){
   result[key]=assertText(value,key,64);
  }else if(BOOLEAN_FIELDS.has(key)){
   if(typeof value!=='boolean')throw new TypeError('Invalid '+key);result[key]=value;
  }else if(['minimumPrice','maximumPrice'].includes(key)){
   if(typeof value!=='number'||!Number.isFinite(value)||value<0)throw new TypeError('Invalid '+key);result[key]=value;
  }else if(['offset','limit'].includes(key)){
   // Conservative client-side bounds; upstream pagination semantics/maximum are not verified.
   if(!Number.isSafeInteger(value)||value<0||(key==='limit'&&(value<1||value>50))||(key==='offset'&&value>100000))throw new TypeError('Invalid '+key);result[key]=value;
  }
 }
 if(result.offset===undefined)result.offset=0;
 if(result.limit===undefined)result.limit=50;
 return result;
}
function validateGuid(value,label){
 const text=assertText(value,label,64);
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text))throw new TypeError('Invalid '+label);
 return text;
}
export class JumbulaWebConnectClient{
 constructor({baseUrl,webConnectId,fetchImpl=globalThis.fetch,timeoutMs=10000,maxResponseBytes=1048576}){
  const base=new URL(assertText(baseUrl,'API base URL',300));
  if(base.protocol!=='https:'||!API_ORIGINS.has(base.origin)||!['/','/v1'].includes(base.pathname)||base.search||base.hash||base.username||base.password)throw new TypeError('Unapproved Jumbula API origin');
  if(typeof fetchImpl!=='function')throw new TypeError('Missing fetch implementation');
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1000||timeoutMs>30000||!Number.isSafeInteger(maxResponseBytes)||maxResponseBytes<1024||maxResponseBytes>5*1024*1024)throw new TypeError('Invalid HTTP safety limits');
  this.base=base.origin+'/v1';
  this.webConnectId=encodeURIComponent(validateGuid(webConnectId,'WebConnect ID'));
  this.fetchImpl=fetchImpl;this.timeoutMs=timeoutMs;this.maxResponseBytes=maxResponseBytes;
 }
 async #request(path,method='GET',body){
  const response=await this.fetchImpl(this.base+path,{method,headers:{Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(this.timeoutMs)});
  if(!response.ok)throw new Error('Jumbula API request failed with status '+response.status);
  const type=response.headers.get('content-type')??'';
  if(!type.toLowerCase().includes('application/json'))throw new Error('Unexpected Jumbula API content type');
  const declared=Number(response.headers.get('content-length'));
  if(Number.isFinite(declared)&&declared>this.maxResponseBytes)throw new Error('Jumbula API response too large');
  let bytes;try{bytes=new Uint8Array(await response.arrayBuffer());}catch{throw new Error('Unable to read Jumbula API response');}
  if(bytes.byteLength>this.maxResponseBytes)throw new Error('Jumbula API response too large');
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw new Error('Invalid Jumbula API JSON response');}
 }
 // GetWebConnectFilter is the only audited public read that enforces active widget status.
 // Fail closed before using the other three reads, which do not check active status.
 async #assertWidgetActive(){await this.getFilters();}
 async getConfiguration(){await this.#assertWidgetActive();return this.#request('/WebConnects/'+this.webConnectId+'/GetConfigurationSetting');}
 getFilters(){return this.#request('/WebConnects/'+this.webConnectId+'/GetWebConnectFilter');}
 async searchActivities(filter={}){const safeFilter=validateWebConnectFilter(filter);await this.#assertWidgetActive();return this.#request('/WebConnects/'+this.webConnectId+'/GetWebConnectActivities','POST',{filter:safeFilter});}
 async getActivitySessions(filter={}){const safeFilter=validateWebConnectFilter(filter);return this.#assertWidgetActive().then(()=>this.#request('/WebConnects/'+this.webConnectId+'/GetWebConnectActivitiesSessions','POST',{filter:safeFilter}));}
 async getCatalogSnapshot(filter={}){
  const safeFilter=validateWebConnectFilter(filter);
  const filtersResponse=await this.getFilters();
  const [configurationResponse,activitiesResponse,sessionsResponse]=await Promise.all([
   this.#request('/WebConnects/'+this.webConnectId+'/GetConfigurationSetting'),
   this.#request('/WebConnects/'+this.webConnectId+'/GetWebConnectActivities','POST',{filter:safeFilter}),
   this.#request('/WebConnects/'+this.webConnectId+'/GetWebConnectActivitiesSessions','POST',{filter:safeFilter})
  ]);
  return {configurationResponse,filtersResponse,activitiesResponse,sessionsResponse};
 }
}
