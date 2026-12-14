const FAMILY_HUB_ORIGINS=new Set(['https://family.jumbula.com','https://family.greenteaplanet.com','https://family.aftersearch.com']);
function safeSegment(value,label,max=128){
 if(typeof value!=='string'||!value.trim()||value.length>max||value.includes('/')||value.includes('\\')||/[\u0000-\u001f]/.test(value))throw new TypeError('Invalid '+label);
 return value.trim();
}
function encodeSourceBase64(value,label){
 const input=safeSegment(value,label);
 if(!/^[\x20-\x7e]+$/.test(input))throw new TypeError('Non-ASCII '+label+' is not supported by the observed WebConnect URL contract');
 return encodeURIComponent(btoa(input));
}
export function resolveFamilyHubBusinessDomain(activityBusinessDomain,widgetBusinessDomain){
 const domain=activityBusinessDomain||widgetBusinessDomain;
 return safeSegment(domain,'business domain',80);
}
export function buildFamilyHubActivityUrl({origin,bizDomain,activityId,activityType}){
 if(typeof origin!=='string'||origin.length>300||/[\u0000-\u0020]/.test(origin))throw new TypeError('Invalid FamilyHub origin');
 const parsed=new URL(origin);
 if(!FAMILY_HUB_ORIGINS.has(parsed.origin)||parsed.pathname!=='/'||parsed.search||parsed.hash||parsed.username||parsed.password)throw new TypeError('Unapproved FamilyHub origin');
 const domain=safeSegment(bizDomain,'business domain',80);
 if(!/^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/i.test(domain))throw new TypeError('Invalid business domain');
 const id=encodeSourceBase64(activityId,'activity ID');
 const type=encodeSourceBase64(activityType,'activity type');
 return parsed.origin+'/'+encodeURIComponent(domain)+'/activity-page/'+id+'?type='+type;
}
