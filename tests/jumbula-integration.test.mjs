import test from 'node:test';
import assert from 'node:assert/strict';
import {JumbulaWebConnectClient} from '../backend/integrations/jumbula/webconnect-client.mjs';
import {buildFamilyHubActivityUrl,resolveFamilyHubBusinessDomain} from '../backend/integrations/jumbula/familyhub-url.mjs';
import {resolveJumbulaTenantConfig} from '../backend/integrations/jumbula/tenant-config.mjs';
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
const widget='123e4567-e89b-42d3-a456-426614174000';
const base={baseUrl:'https://apigateway.greenteaplanet.com',webConnectId:widget,fetchImpl:async()=>json({ok:true})};
test('catalog client sends no bearer/cookies and gates non-facet reads through active-widget check',async()=>{
 const calls=[];const c=new JumbulaWebConnectClient({...base,fetchImpl:async(url,init)=>{calls.push({url,init});return json({success:true,data:{result:[]}});}});
 await c.getConfiguration();await c.getFilters();await c.searchActivities({activityId:['act-1'],age:['8'],day:['Saturday'],minimumPrice:0,offset:0,limit:50});await c.getActivitySessions({activityId:['act-1']});
 assert.equal(calls.length,7);
 for(const call of calls){assert.equal(call.init.headers.Authorization,undefined);assert.equal(call.init.credentials,'omit');assert.equal(call.init.redirect,'error');}
 assert.deepEqual(calls.map(c=>c.init.method),['GET','GET','GET','GET','POST','GET','POST']);
 assert.ok(calls[0].url.endsWith('/GetWebConnectFilter'));
 assert.ok(calls[1].url.endsWith('/GetConfigurationSetting'));
 assert.ok(calls[2].url.endsWith('/GetWebConnectFilter'));
 assert.ok(calls[3].url.endsWith('/GetWebConnectFilter'));
 assert.ok(calls[4].url.endsWith('/GetWebConnectActivities'));
 assert.ok(calls[5].url.endsWith('/GetWebConnectFilter'));
 assert.ok(calls[6].url.endsWith('/GetWebConnectActivitiesSessions'));
 assert.deepEqual(JSON.parse(calls[4].init.body),{filter:{activityId:['act-1'],age:['8'],day:['Saturday'],minimumPrice:0,offset:0,limit:50}});
});
test('inactive widget preflight failure blocks activities, sessions and configuration reads',async()=>{
 for(const operation of [
  c=>c.getConfiguration(),
  c=>c.searchActivities({age:['8']}),
  c=>c.getActivitySessions({activityId:['act-1']})
 ]){
  const calls=[];const c=new JumbulaWebConnectClient({...base,fetchImpl:async(url,init)=>{calls.push({url,init});return json({error:'inactive'},400);}});
  await assert.rejects(operation(c),/status 400/);
  assert.equal(calls.length,1);
  assert.ok(calls[0].url.endsWith('/GetWebConnectFilter'));
 }
});
test('rejects unknown API origins, invalid widget GUIDs, malformed filters and unsafe pagination',async()=>{
 assert.throws(()=>new JumbulaWebConnectClient({...base,baseUrl:'https://attacker.example'}),/origin/);
 assert.throws(()=>new JumbulaWebConnectClient({...base,webConnectId:'other-tenant'}),/WebConnect ID/);
 const c=new JumbulaWebConnectClient(base);
 await assert.rejects(c.searchActivities({tenantId:'other'}),/filter/);
 await assert.rejects(c.searchActivities({limit:5000}),/limit/);
 await assert.rejects(c.searchActivities({age:'8'}),/age/);
});
test('does not follow redirects and rejects non-JSON responses',async()=>{
 const c=new JumbulaWebConnectClient({...base,fetchImpl:async()=>new Response('ok',{headers:{'Content-Type':'text/plain'}})});
 await assert.rejects(c.getFilters(),/content type/);
});
test('caps response size before parsing JSON',async()=>{
 const c=new JumbulaWebConnectClient({...base,maxResponseBytes:1024,fetchImpl:async()=>new Response(' '.repeat(2048),{headers:{'Content-Type':'application/json'}})});
 await assert.rejects(c.getFilters(),/too large/);
});
test('allows only the three source-confirmed API environments',()=>{
 for(const baseUrl of ['https://apigateway.jumbula.com','https://apigateway.greenteaplanet.com','https://apigateway.aftersearch.com'])assert.doesNotThrow(()=>new JumbulaWebConnectClient({...base,baseUrl}));
 for(const baseUrl of ['http://apigateway.jumbula.com','https://apigateway.example.com','https://apigateway.jumbula.com.attacker.test'])assert.throws(()=>new JumbulaWebConnectClient({...base,baseUrl}));
});
test('builds the exact source-confirmed FamilyHub activity URL',()=>{
 const url=buildFamilyHubActivityUrl({origin:'https://family.jumbula.com',bizDomain:'demo-club',activityId:'activity-123',activityType:'class'});
 assert.equal(url,'https://family.jumbula.com/demo-club/activity-page/YWN0aXZpdHktMTIz?type=Y2xhc3M%3D');
});
test('supports QA and development FamilyHub hosts and activity-domain fallback',()=>{
 assert.equal(resolveFamilyHubBusinessDomain('activity-domain','widget-domain'),'activity-domain');
 assert.equal(resolveFamilyHubBusinessDomain('', 'widget-domain'),'widget-domain');
 assert.ok(buildFamilyHubActivityUrl({origin:'https://family.greenteaplanet.com',bizDomain:'qa-club',activityId:'A-1',activityType:'program'}).startsWith('https://family.greenteaplanet.com/'));
 assert.ok(buildFamilyHubActivityUrl({origin:'https://family.aftersearch.com',bizDomain:'dev-club',activityId:'A-1',activityType:'program'}).startsWith('https://family.aftersearch.com/'));
});
test('rejects unsafe FamilyHub hosts, domains and missing identifiers',()=>{
 for(const args of [
 {origin:'https://user@family.greenteaplanet.com',bizDomain:'club',activityId:'a',activityType:'class'},
 {origin:'https://family.greenteaplanet.com',bizDomain:'..',activityId:'a',activityType:'class'},
 {origin:'https://evil.example',bizDomain:'club',activityId:'a',activityType:'class'},
 {origin:'https://family.jumbula.com',bizDomain:'../evil',activityId:'a',activityType:'class'},
 {origin:'https://family.jumbula.com',bizDomain:'club',activityId:'',activityType:'class'},
 {origin:'https://family.jumbula.com',bizDomain:'club',activityId:'a',activityType:''}
 ])assert.throws(()=>buildFamilyHubActivityUrl(args));
});
test('resolves only explicitly approved QA business widgets from the server allowlist',()=>{
 const mapping=JSON.stringify({brightkids:{environment:'qa',webConnectId:widget,businessDomain:'brightkids-demo',enabled:true,scopeType:'business',sandboxApproved:true}});
 const result=resolveJumbulaTenantConfig('brightkids',mapping);
 assert.deepEqual(result,{tenantKey:'brightkids',environment:'qa',webConnectId:widget,businessDomain:'brightkids-demo',enabled:true,scopeType:'business',sandboxApproved:true,apiBaseUrl:'https://apigateway.greenteaplanet.com',familyHubOrigin:'https://family.greenteaplanet.com'});
});
test('tenant resolver rejects user-controlled, unknown, inactive, unapproved, partner and production mappings',()=>{
 const entry={environment:'qa',webConnectId:widget,businessDomain:'brightkids-demo',enabled:true,scopeType:'business',sandboxApproved:true};
 const mapping=JSON.stringify({brightkids:entry});
 assert.throws(()=>resolveJumbulaTenantConfig('../brightkids',mapping));
 assert.throws(()=>resolveJumbulaTenantConfig('other',mapping),/not provisioned/);
 assert.throws(()=>resolveJumbulaTenantConfig('brightkids','not-json'));
 for(const patch of [{enabled:false},{sandboxApproved:false},{scopeType:'partner'},{environment:'production'},{webConnectId:'not-guid'},{businessDomain:'../evil'},{apiBaseUrl:'https://attacker.test'}]){
  assert.throws(()=>resolveJumbulaTenantConfig('brightkids',JSON.stringify({brightkids:{...entry,...patch}})));
 }
});


test('cancels an oversized chunked response without trusting Content-Length',async()=>{
 let cancelled=false;const response=new Response(new ReadableStream({start(controller){controller.enqueue(new Uint8Array(1025));},cancel(){cancelled=true;}}),{headers:{'Content-Type':'application/json'}});
 const client=new JumbulaWebConnectClient({...base,maxResponseBytes:1024,fetchImpl:async()=>response});await assert.rejects(client.getFilters(),/too large/);assert.equal(cancelled,true);
});
