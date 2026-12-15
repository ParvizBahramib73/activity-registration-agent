import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeConfig,configFromQuery,embedCode} from '../apps/demo/widget/config.mjs';
test('club defaults and bounded cosmetic settings',()=>{
 assert.equal(normalizeConfig({},'future-minds').color,'#6842bd');
 const c=normalizeConfig({name:'x'.repeat(100),color:'url(evil)',welcome:'y'.repeat(300),enableAI:true});
 assert.equal(c.name.length,48);assert.equal(c.welcome.length,240);assert.equal(c.color,'#17634b');assert.equal(c.enableAI,undefined);
});
test('query configuration cannot alter tenant or AI authorization',()=>{
 const c=configFromQuery(new URLSearchParams('club=future-minds&enableAI=true&name=Helper&color=%232563eb'),'brightkids');
 assert.deepEqual(c,{name:'Helper',color:'#2563eb',welcome:''});
});
test('installation code escapes attribute delimiters and rejects unknown clubs',()=>{
 const code=embedCode('https://example.test','brightkids',{name:'"><img src=x>',welcome:'a&b'});
 assert.ok(code.includes('&quot;&gt;&lt;img src=x&gt;'));assert.ok(code.includes('a&amp;b'));assert.ok(!code.includes('<img'));
 assert.throws(()=>embedCode('https://example.test','unknown',{}));
});
