import test from 'node:test';
import assert from 'node:assert/strict';
import {jumbulaIntentAI} from '../backend/providers/jumbula-intent.mjs';
import {jumbulaSearchTool} from '../backend/agent/jumbula-discovery.mjs';
const previous={age:8,activity:'Swimming',day:'Saturday',maxPrice:'150',currency:'USD'};
function bindingWith(args,inspect){
 return {
  run:async(model,input)=>{
   inspect?.(model,input);
   const call={function:{name:'search_jumbula_activities',arguments:JSON.stringify(args)}};
   return {choices:[{message:{tool_calls:[call]}}]};
  }
 };
}
test('Jumbula intent provider uses one strict tool and returns validated explicit criteria',async()=>{
 const provider=jumbulaIntentAI(bindingWith({age:11,activity:'Soccer',day:'Saturday',maxPrice:'125.00',currency:'USD'},(model,input)=>{
  assert.equal(model,'@cf/openai/gpt-oss-20b');
  assert.equal(input.reasoning_effort,'low');
  assert.equal(input.tools[0].function.name,'search_jumbula_activities');
  assert.equal(input.tools[0].function.parameters.additionalProperties,false);
  assert.deepEqual(input.tools[0].function.parameters.required,['age']);
  assert.deepEqual(input.tools[0].function.parameters.properties.activity.enum,['Swimming','Soccer']);
  assert.deepEqual(JSON.parse(input.messages[1].content).availableCategories,['Swimming','Soccer']);
 }));
 const result=await provider('He is actually 11; soccer under USD 125.',previous,['Swimming','Soccer']);
 assert.deepEqual(result,{age:11,activity:'Soccer',day:'Saturday',maxPrice:'125.00',currency:'USD'});
});
test('Jumbula intent provider preserves prior preferences omitted from a refinement',async()=>{
 const provider=jumbulaIntentAI(bindingWith({age:8,day:'Saturday'}));
 assert.deepEqual(await provider('Keep the same child and day.',previous,['Swimming','Soccer']),{age:8,activity:'Swimming',day:'Saturday',maxPrice:'150',currency:'USD'});
});
test('clearFilters removes optional preference and clears both budget fields',async()=>{
 const provider=jumbulaIntentAI(bindingWith({age:8,clearFilters:['day','maxPrice']}));
 assert.deepEqual(await provider('Any day and any budget.',previous,['Swimming','Soccer']),{age:8,activity:'Swimming'});
});
test('model cannot inject tenant, activity ID, URL or unsupported criteria',async()=>{
 for(const args of [{age:8,tenantKey:'other'},{age:8,activityId:'foreign'},{age:8,familyHubUrl:'https://evil.example'}]){
  await assert.rejects(jumbulaIntentAI(bindingWith(args))('search',previous,['Swimming','Soccer']),{code:'invalid_tool_arguments'});
 }
});
test('budget amount and currency must be explicit and paired',async()=>{
 await assert.rejects(jumbulaIntentAI(bindingWith({age:8,maxPrice:'150'}))('under 150',{},['Swimming']),{code:'invalid_tool_arguments'});
 await assert.rejects(jumbulaIntentAI(bindingWith({age:8,maxPrice:'150',currency:'US'}))('under 150',{},['Swimming']),{code:'invalid_tool_arguments'});
});
test('provider refuses to invent age when model does not call the tool',async()=>{
 await assert.rejects(jumbulaIntentAI({run:async()=>({choices:[{message:{content:'How old is your child?'}}]})})('Find swimming',{},['Swimming']),{code:'no_tool_call'});
});
test('provider failures are returned as bounded diagnostic codes',async()=>{
 await assert.rejects(jumbulaIntentAI({run:async()=>{throw Error('secret upstream detail');}})('hello',previous,['Swimming','Soccer']),error=>error.code==='provider_request_failed'&&!error.message.includes('secret upstream detail'));
});
test('missing age from tool output cannot be filled with a guess',async()=>{
 await assert.rejects(jumbulaIntentAI(bindingWith({activity:'Swimming'}))('Find swimming',{},['Swimming']),{code:'invalid_tool_arguments'});
});

test('Jumbula tool schema accepts plain decimal strings and requires ISO currency codes',()=>{
 const parameters=jumbulaSearchTool.function.parameters;
 const pricePattern=new RegExp(parameters.properties.maxPrice.pattern);
 const currencyPattern=new RegExp(parameters.properties.currency.pattern);
 assert.equal(pricePattern.test('150.25'),true);assert.equal(pricePattern.test('1e3'),false);
 assert.equal(currencyPattern.test('USD'),true);assert.equal(currencyPattern.test('US$'),false);
 assert.deepEqual(parameters.dependentRequired,{maxPrice:['currency'],currency:['maxPrice']});
});

test('intent provider rejects categories outside the current catalog hints',async()=>{
 await assert.rejects(jumbulaIntentAI(bindingWith({age:8,activity:'Gymnastics'}))('Find gymnastics for age 8.',{},['Swimming','Soccer']),{code:'unsupported_category'});
});
