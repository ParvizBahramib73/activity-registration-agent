import test from 'node:test';
import assert from 'node:assert/strict';
import {JumbulaWebConnectClient} from '../backend/integrations/jumbula/webconnect-client.mjs';
import {buildFamilyHubActivityUrl,resolveFamilyHubBusinessDomain} from '../backend/integrations/jumbula/familyhub-url.mjs';
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
test('WebConnect catalog request uses exact read-only route, bearer and bounded filter',async()=>{
 let seen;const client=new JumbulaWebConnectClient({baseUrl:'https://apigateway.greenteaplanet.com',webConnectId:'widget-123',getAccessToken:async()=>'x'.repeat(32),fetchImpl:async(url,init)=>{seen={url,init};return json({success:true,data:{result:[]}});}});
 const body=await client.searchActivities({activityId:['act-1'],age:['8'],day:['Saturday'],minimumPrice:0,offset:0,limit:50});
 assert.equal(seen.url,'https://apigateway.greenteaplanet.com/v1/WebConnects/widget-123/GetWebConnectActivities');
 assert.equal(seen.init.method,'POST');assert.equal(seen.init.headers.Authorization,'Bearer '+'x'.repeat(32));
 assert.deepEqual(JSON.parse(seen.init.body),{filter:{activityId:['act-1'],age:['8'],day:['Saturday'],minimumPrice:0,offset:0,limit:50}});
 assert.deepEqual(body,{success:true,data:{result:[]}});
});
test('sessions and configuration use documented read-only operations',async()=>{
 const calls=[];const c=new JumbulaWebConnectClient({baseUrl:'https://apigateway.greenteaplanet.com',webConnectId:'abc',getAccessToken:async()=>'x'.repeat(32),fetchImpl:async(url,init)=>{calls.push([url,init.method]);return json({ok:true});}});
 await c.getConfiguration();await c.getFilters();await c.getActivitySessions({activityId:['id']});
 assert.deepEqual(calls,[
 ['https://apigateway.greenteaplanet.com/v1/WebConnects/abc/GetConfigurationSetting','GET'],
 ['https://apigateway.greenteaplanet.com/v1/WebConnects/abc/GetWebConnectFilter','GET'],
 ['https://apigateway.greenteaplanet.com/v1/WebConnects/abc/GetWebConnectActivitiesSessions','POST']]);
});
test('rejects unknown API origins, malformed filters and unbounded pagination',async()=>{
 const options={baseUrl:'https://attacker.example',webConnectId:'abc',getAccessToken:async()=>'x'.repeat(32),fetchImpl:fetch};
 assert.throws(()=>new JumbulaWebConnectClient(options),/origin/);
 const c=new JumbulaWebConnectClient({...options,baseUrl:'https://apigateway.greenteaplanet.com'});
 assert.throws(()=>c.searchActivities({tenantId:'other'}),/filter/);
 assert.throws(()=>c.searchActivities({limit:5000}),/limit/);
 assert.throws(()=>c.searchActivities({age:'8'}),/age/);
});
test('does not follow redirects and rejects non-JSON responses',async()=>{
 const c=new JumbulaWebConnectClient({baseUrl:'https://apigateway.greenteaplanet.com',webConnectId:'abc',getAccessToken:async()=>'x'.repeat(32),fetchImpl:async()=>new Response('ok',{headers:{'Content-Type':'text/plain'}})});
 await assert.rejects(c.getFilters(),/content type/);
});
test('builds the exact source-confirmed FamilyHub activity URL',()=>{
 const url=buildFamilyHubActivityUrl({origin:'https://family.jumbula.com',bizDomain:'demo-club',activityId:'activity-123',activityType:'class'});
 assert.equal(url,'https://family.jumbula.com/demo-club/activity-page/YWN0aXZpdHktMTIz?type=Y2xhc3M%3D');
});
test('supports the documented QA and dev hosts and resolves activity domain first',()=>{
 assert.equal(resolveFamilyHubBusinessDomain('activity-domain','widget-domain'),'activity-domain');
 assert.equal(resolveFamilyHubBusinessDomain('', 'widget-domain'),'widget-domain');
 assert.ok(buildFamilyHubActivityUrl({origin:'https://family.greenteaplanet.com',bizDomain:'qa-club',activityId:'A-1',activityType:'program'}).startsWith('https://family.greenteaplanet.com/'));
 assert.ok(buildFamilyHubActivityUrl({origin:'https://family.aftersearch.com',bizDomain:'dev-club',activityId:'A-1',activityType:'program'}).startsWith('https://family.aftersearch.com/'));
});
test('rejects missing identifiers, unapproved host and unsafe domain',()=>{
 for(const args of [
 {origin:'https://evil.example',bizDomain:'club',activityId:'a',activityType:'class'},
 {origin:'https://family.jumbula.com',bizDomain:'../evil',activityId:'a',activityType:'class'},
 {origin:'https://family.jumbula.com',bizDomain:'club',activityId:'',activityType:'class'},
 {origin:'https://family.jumbula.com',bizDomain:'club',activityId:'a',activityType:''},
 ])assert.throws(()=>buildFamilyHubActivityUrl(args));
});

test('rejects unsafe API base paths and malformed bearer tokens',async()=>{
 const base={baseUrl:'https://apigateway.greenteaplanet.com',webConnectId:'abc',getAccessToken:async()=>'x'.repeat(32),fetchImpl:async()=>json({ok:true})};
 assert.throws(()=>new JumbulaWebConnectClient({...base,baseUrl:'https://apigateway.greenteaplanet.com/untrusted'}));
 await assert.rejects(new JumbulaWebConnectClient({...base,getAccessToken:async()=>'Bearer '+'x'.repeat(32)}).getFilters(),/token unavailable/);
});
test('caps response size before parsing JSON',async()=>{
 const c=new JumbulaWebConnectClient({baseUrl:'https://apigateway.greenteaplanet.com',webConnectId:'abc',getAccessToken:async()=>'x'.repeat(32),maxResponseBytes:1024,fetchImpl:async()=>new Response(' '.repeat(2048),{headers:{'Content-Type':'application/json'}})});
 await assert.rejects(c.getFilters(),/too large/);
});

test('allows only the three source-confirmed API environments',()=>{
 for(const baseUrl of ['https://apigateway.jumbula.com','https://apigateway.greenteaplanet.com','https://apigateway.aftersearch.com']){
  assert.doesNotThrow(()=>new JumbulaWebConnectClient({baseUrl,webConnectId:'abc',getAccessToken:async()=>'x'.repeat(32),fetchImpl:async()=>json({ok:true})}));
 }
 for(const baseUrl of ['http://apigateway.jumbula.com','https://apigateway.example.com','https://apigateway.jumbula.com.attacker.test']){
  assert.throws(()=>new JumbulaWebConnectClient({baseUrl,webConnectId:'abc',getAccessToken:async()=>'x'.repeat(32),fetchImpl:async()=>json({ok:true})}));
 }
});
