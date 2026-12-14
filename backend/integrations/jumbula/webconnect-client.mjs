const QA_ORIGIN='https://apigateway.greenteaplanet.com';
const API_ORIGINS=new Set(['https://apigateway.jumbula.com',QA_ORIGIN,'https://apigateway.aftersearch.com']);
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
 async #request(path,method='GET',body,token){
  const response=await this.fetchImpl(this.base+path,{method,headers:{Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(this.timeoutMs)});
  if(!response.ok||((token||path==='/Oauth/anonymous-token')&&response.status!==200))throw new Error('Jumbula API request failed with status '+response.status);
  const type=response.headers.get('content-type')??'';
  if(!type.toLowerCase().includes('application/json'))throw new Error('Unexpected Jumbula API content type');
  const declared=Number(response.headers.get('content-length'));
  if(Number.isFinite(declared)&&declared>this.maxResponseBytes)throw new Error('Jumbula API response too large');
  const reader=response.body?.getReader();if(!reader)throw new Error('Missing Jumbula API response body');
  const chunks=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>this.maxResponseBytes){void reader.cancel().catch(()=>{});throw new Error('Jumbula API response too large');}chunks.push(value);}}finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  let parsed;try{parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw new Error('Invalid Jumbula API JSON response');}
  if(token&&JSON.stringify(parsed).includes(token))throw new Error('Unexpected credential in Jumbula catalog response');
  return parsed;
 }
 // GetWebConnectFilter is the only audited public read that enforces active widget status.
 // Fail closed before using the other three reads, which do not check active status.
 async #assertWidgetActive(){await this.getFilters();}
 async getConfiguration(){await this.#assertWidgetActive();return this.#request('/WebConnects/'+this.webConnectId+'/GetConfigurationSetting');}
 getFilters(){return this.#request('/WebConnects/'+this.webConnectId+'/GetWebConnectFilter');}
 async getPrivateQaCatalogSnapshot(businessDomain,filter={}){
  if(this.base!==QA_ORIGIN+'/v1'||typeof businessDomain!=='string'||!/^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/i.test(businessDomain))throw new TypeError('Invalid private QA tenant');
  const safeFilter=validateWebConnectFilter(filter);const bootstrapStartedAt=Date.now();
  const bootstrap=await this.#request('/Oauth/anonymous-token','POST',{businessDomain});const token=bootstrap?.accessToken;
  if(bootstrap?.success!==true||typeof bootstrap.tokenType!=='string'||bootstrap.tokenType.toLowerCase()!=='bearer'||typeof token!=='string'||token.length>8192||!/^[A-Za-z0-9._~+/-]+=*$/.test(token))throw new Error('Invalid Jumbula anonymous token response');
  const expiresIn=bootstrap.expiresIn;if(!Number.isSafeInteger(expiresIn)||expiresIn<=0||!Number.isSafeInteger(bootstrapStartedAt+expiresIn*1000))throw new Error('Invalid Jumbula anonymous token lifetime');
  const expiresAt=bootstrapStartedAt+expiresIn*1000;const path='/WebConnects/'+this.webConnectId;
  const read=(action,method='GET',body)=>{if(Date.now()>=expiresAt)throw new Error('Jumbula anonymous token expired');return this.#request(path+'/'+action,method,body,token);};
  const filtersResponse=await read('GetWebConnectFilter');const facets=filtersResponse?.data?.filters?.filter;
  if(filtersResponse?.success!==true||!facets||typeof facets!=='object'||Array.isArray(facets))throw new Error('Invalid Jumbula filter preflight response');
  const configurationResponse=await read('GetConfigurationSetting');
  const activitiesResponse=await read('GetWebConnectActivities','POST',{filter:safeFilter});
  const sessionsResponse=await read('GetWebConnectActivitiesSessions','POST',{filter:safeFilter});
  return {configurationResponse,filtersResponse,activitiesResponse,sessionsResponse};
 }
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
