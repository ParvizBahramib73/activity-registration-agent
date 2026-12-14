const API_ORIGINS=new Set(['https://apigateway.jumbula.com','https://apigateway.greenteaplanet.com','https://apigateway.aftersearch.com']);
const FILTER_FIELDS=new Set(['activityId','age','grade','day','startDate','endDate','startTime','endTime','hasInPerson','hasOnline','addressName','address','subCategory','minimumPrice','maximumPrice','activityType','instructor','hasEarlyBird','hasMale','hasFemale','offset','limit']);
function assertText(value,label,max=128){if(typeof value!=='string'||!value.trim()||value.length>max||/[\u0000-\u001f]/.test(value))throw new TypeError('Invalid '+label);return value.trim();}
function validateFilter(filter={}){
 if(!filter||typeof filter!=='object'||Array.isArray(filter)||Object.keys(filter).some(k=>!FILTER_FIELDS.has(k)))throw new TypeError('Invalid WebConnect filter');
 const result={};
 for(const [key,value] of Object.entries(filter)){
  if(['activityId','age','grade','day','addressName','address','subCategory','activityType','instructor'].includes(key)){
   if(!Array.isArray(value)||value.length>50)throw new TypeError('Invalid '+key);
   result[key]=value.map(v=>assertText(v,key,128));
  }else if(['startDate','endDate','startTime','endTime'].includes(key)){
   result[key]=assertText(value,key,64);
  }else if(['hasInPerson','hasOnline','hasEarlyBird','hasMale','hasFemale'].includes(key)){
   if(typeof value!=='boolean')throw new TypeError('Invalid '+key);result[key]=value;
  }else if(['minimumPrice','maximumPrice'].includes(key)){
   if(typeof value!=='number'||!Number.isFinite(value)||value<0)throw new TypeError('Invalid '+key);result[key]=value;
  }else if(['offset','limit'].includes(key)){
   if(!Number.isSafeInteger(value)||value<0||(key==='limit'&&(value<1||value>50))||(key==='offset'&&value>100000))throw new TypeError('Invalid '+key);result[key]=value;
  }
 }
 if(result.offset===undefined)result.offset=0;
 if(result.limit===undefined)result.limit=50;
 return result;
}
export class JumbulaWebConnectClient{
 constructor({baseUrl,webConnectId,getAccessToken,fetchImpl=globalThis.fetch,timeoutMs=10000,maxResponseBytes=1048576}){
  const base=new URL(assertText(baseUrl,'API base URL',300));
  if(base.protocol!=='https:'||!API_ORIGINS.has(base.origin)||!['/','/v1'].includes(base.pathname)||base.search||base.hash||base.username||base.password)throw new TypeError('Unapproved Jumbula API origin');
  if(typeof getAccessToken!=='function'||typeof fetchImpl!=='function')throw new TypeError('Missing token provider or fetch implementation');
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1000||timeoutMs>30000||!Number.isSafeInteger(maxResponseBytes)||maxResponseBytes<1024||maxResponseBytes>5*1024*1024)throw new TypeError('Invalid HTTP safety limits');
  this.base=base.origin+'/v1';
  this.webConnectId=encodeURIComponent(assertText(webConnectId,'WebConnect ID'));
  this.getAccessToken=getAccessToken;this.fetchImpl=fetchImpl;this.timeoutMs=timeoutMs;this.maxResponseBytes=maxResponseBytes;
 }
 async #request(path,method='GET',body){
  const token=await this.getAccessToken();
  if(typeof token!=='string'||token.length<16||token.length>8192||token.trim()!==token||/[\\u0000-\\u0020]/.test(token))throw new Error('Jumbula access token unavailable');
  const response=await this.fetchImpl(this.base+path,{method,headers:{Accept:'application/json',Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(this.timeoutMs)});
  if(!response.ok)throw new Error('Jumbula API request failed with status '+response.status);
  const type=response.headers.get('content-type')??'';
  if(!type.toLowerCase().includes('application/json'))throw new Error('Unexpected Jumbula API content type');
  const declared=Number(response.headers.get('content-length'));
  if(Number.isFinite(declared)&&declared>this.maxResponseBytes)throw new Error('Jumbula API response too large');
  let bytes;try{bytes=new Uint8Array(await response.arrayBuffer());}catch{throw new Error('Unable to read Jumbula API response');}
  if(bytes.byteLength>this.maxResponseBytes)throw new Error('Jumbula API response too large');
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw new Error('Invalid Jumbula API JSON response');}
 }
 getConfiguration(){return this.#request('/WebConnects/'+this.webConnectId+'/GetConfigurationSetting');}
 getFilters(){return this.#request('/WebConnects/'+this.webConnectId+'/GetWebConnectFilter');}
 searchActivities(filter={}){return this.#request('/WebConnects/'+this.webConnectId+'/GetWebConnectActivities','POST',{filter:validateFilter(filter)});}
 getActivitySessions(filter={}){return this.#request('/WebConnects/'+this.webConnectId+'/GetWebConnectActivitiesSessions','POST',{filter:validateFilter(filter)});}
}
