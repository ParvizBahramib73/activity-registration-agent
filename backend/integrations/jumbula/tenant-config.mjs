const ENVIRONMENTS={
 production:{apiBaseUrl:'https://apigateway.jumbula.com',familyHubOrigin:'https://family.jumbula.com'},
 qa:{apiBaseUrl:'https://apigateway.greenteaplanet.com',familyHubOrigin:'https://family.greenteaplanet.com'},
 development:{apiBaseUrl:'https://apigateway.aftersearch.com',familyHubOrigin:'https://family.aftersearch.com'}
};
const GUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DOMAIN=/^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/i;
export function resolveJumbulaTenantConfig(tenantKey,serializedConfig){
 if(typeof tenantKey!=='string'||!/^[a-z0-9][a-z0-9-]{0,39}$/.test(tenantKey))throw new TypeError('Invalid tenant key');
 if(typeof serializedConfig!=='string'||serializedConfig.length>32768)throw new TypeError('Jumbula tenant mapping unavailable');
 let config;try{config=JSON.parse(serializedConfig);}catch{throw new TypeError('Invalid Jumbula tenant mapping');}
 if(!config||typeof config!=='object'||Array.isArray(config)||Object.keys(config).length>100)throw new TypeError('Invalid Jumbula tenant mapping');
 const entry=config[tenantKey];
 if(!entry||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).some(k=>!['environment','webConnectId','businessDomain'].includes(k)))throw new TypeError('Tenant is not provisioned');
 if(!Object.hasOwn(ENVIRONMENTS,entry.environment)||typeof entry.webConnectId!=='string'||!GUID.test(entry.webConnectId)||typeof entry.businessDomain!=='string'||!DOMAIN.test(entry.businessDomain))throw new TypeError('Invalid provisioned tenant configuration');
 return Object.freeze({tenantKey,environment:entry.environment,webConnectId:entry.webConnectId,businessDomain:entry.businessDomain,...ENVIRONMENTS[entry.environment]});
}
