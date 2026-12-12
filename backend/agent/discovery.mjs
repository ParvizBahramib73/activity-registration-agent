import {validateContext,updateContext} from './context.mjs';
const categories=['soccer','swimming','basketball','gymnastics','tennis','running','martial arts','dance','volleyball','robotics','coding','science','art','music','writing','chess','engineering'];
const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
export const searchTool={type:'function',function:{name:'search_programs',description:'Find available synthetic courses. Extract only explicit constraints, including age. Use exact category and convert dollars to cents.',parameters:{type:'object',additionalProperties:false,properties:{activity:{type:'string',enum:categories},age:{type:'integer',minimum:0,maximum:18},day:{type:'string',enum:days},maxPriceMinor:{type:'integer',minimum:0},level:{type:'string',enum:['beginner','intermediate','all']}},required:['age']}}};
export function mockFilters(message) {
 const age=message.match(/\b(\d{1,2})\s*(?:-\s*year\s*-\s*old|years?\s*old|yo\b)/i);
 const words=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen'];
 const written=message.match(/\b(?:child|son|daughter)\s+is\s+([a-z]+)\b/i)??message.match(/\b([a-z]+)\s+years?\s+old\b/i);
 const writtenAge=written?words.indexOf(written[1].toLowerCase()):-1;
 const budget=message.match(/(?:under|below|up to|budget(?: of)?)\s*\$?\s*(\d+(?:\.\d{1,2})?)/i);
 const activity=categories.find(c=>new RegExp('\\b'+c+'\\b','i').test(message))??(/\bfootball\b/i.test(message)?'soccer':undefined);
 const day=days.find(d=>new RegExp('\\b'+d+'\\b','i').test(message));
 return {...(age?{age:Number(age[1])}:writtenAge>=0?{age:writtenAge}:{}),...(budget?{maxPriceMinor:Math.round(Number(budget[1])*100)}:{}),...(activity?{activity}:{}),...(day?{day}:{}),...(/\bbeginner\b/i.test(message)?{level:'beginner'}:{})};
}
// Ground all explanations in validated preferences and the server catalog.
export function matchReasons(program,filters){
 const reasons=[];
 if(filters.age!==undefined&&filters.age>=program.minAge&&filters.age<=program.maxAge)reasons.push('Suitable for age '+filters.age);
 if(filters.activity===program.category)reasons.push('Matches the requested activity');
 if(filters.day===program.schedule.day)reasons.push('Available on '+filters.day);
 if(filters.maxPriceMinor!==undefined&&program.price.amountMinor<=filters.maxPriceMinor)reasons.push('({message,service,provider,context={}}) {
 const previous=validateContext(context);
 let mode='mock', fallback=false, diagnostic;
 let patch=mockFilters(message);
 if(previous.age===undefined&&/^\s*\d{1,2}\s*$/.test(message))patch.age=Number(message.trim());
 if(patch.age!==undefined&&(patch.age<0||patch.age>18))return {mode,fallback,...(diagnostic?{diagnostic}:{}),context:previous,message:'Please provide an age between 0 and 18.',programs:[]};
 if(provider) {
  try {
   const extracted=validateContext(await provider(message,previous));
   patch={...extracted,...patch};mode='ai';
  }catch(error){fallback=true;const codes=['provider_request_failed','output_limit','no_tool_call','multiple_tool_calls','unexpected_tool','invalid_tool_json','invalid_tool_arguments'];diagnostic=codes.includes(error?.code)?error.code:'invalid_tool_arguments';}
 }
 const filters=updateContext(previous,patch,message);
 if(filters.age===undefined)return {mode,fallback,...(diagnostic?{diagnostic}:{}),context:filters,message:'How old is your child? Please use fictional details in this demo.',programs:[]};
 if(!Object.keys(patch).length&&JSON.stringify(filters)===JSON.stringify(previous)&&!/^\s*(?:show|find|search|recommend)\b/i.test(message))return {mode,fallback,...(diagnostic?{diagnostic}:{}),context:filters,message:'Tell me an activity, day, budget or skill level to refine your search.',programs:[]};
 const programs=service.search(filters).slice(0,6);
 const suggestions=[];
 if(!programs.length){for(const [key,label,message] of [['activity','Explore other activities','Any activity'],['day','Try another day','Any day'],['maxPriceMinor','Explore other prices','Any budget'],['level','Explore other levels','Any level']]){if(filters[key]===undefined)continue;const relaxed={...filters};delete relaxed[key];const count=service.search(relaxed).length;if(count)suggestions.push({label,message,count});}}
 const reply=programs.length===1?'I found one program that fits your current preferences. You can review it below.':programs.length?'I found '+programs.length+' matching options for your child, ordered by price.':'I couldn’t find an available program that matches all your preferences at this club.';
 const recommendations=programs.map(p=>({programId:p.programId,reasons:matchReasons(p,filters)}));
 return {mode,fallback,...(diagnostic?{diagnostic}:{}),context:filters,message:reply,programs,recommendations,suggestions,trace:{tool:'search_programs',count:programs.length}};
}
+((filters.maxPriceMinor-program.price.amountMinor)/100).toFixed(2)+' remaining in your budget');
 if(program.level==='beginner')reasons.push('Beginner-friendly');
 return reasons;
}
export async function discover({message,service,provider,context={}}) {
 const previous=validateContext(context);
 let mode='mock', fallback=false, diagnostic;
 let patch=mockFilters(message);
 if(previous.age===undefined&&/^\s*\d{1,2}\s*$/.test(message))patch.age=Number(message.trim());
 if(patch.age!==undefined&&(patch.age<0||patch.age>18))return {mode,fallback,...(diagnostic?{diagnostic}:{}),context:previous,message:'Please provide an age between 0 and 18.',programs:[]};
 if(provider) {
  try {
   const extracted=validateContext(await provider(message,previous));
   patch={...extracted,...patch};mode='ai';
  }catch(error){fallback=true;const codes=['provider_request_failed','output_limit','no_tool_call','multiple_tool_calls','unexpected_tool','invalid_tool_json','invalid_tool_arguments'];diagnostic=codes.includes(error?.code)?error.code:'invalid_tool_arguments';}
 }
 const filters=updateContext(previous,patch,message);
 if(filters.age===undefined)return {mode,fallback,...(diagnostic?{diagnostic}:{}),context:filters,message:'How old is your child? Please use fictional details in this demo.',programs:[]};
 if(!Object.keys(patch).length&&JSON.stringify(filters)===JSON.stringify(previous)&&!/^\s*(?:show|find|search|recommend)\b/i.test(message))return {mode,fallback,...(diagnostic?{diagnostic}:{}),context:filters,message:'Tell me an activity, day, budget or skill level to refine your search.',programs:[]};
 const programs=service.search(filters).slice(0,6);
 return {mode,fallback,...(diagnostic?{diagnostic}:{}),context:filters,message:programs.length?'Here are matching demo programs.':'No matching demo programs. Try changing your preferences.',programs,trace:{tool:'search_programs',count:programs.length}};
}
