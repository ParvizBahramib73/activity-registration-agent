const categories=['soccer','swimming','basketball','gymnastics','tennis','running','martial arts','dance','volleyball','robotics','coding','science','art','music','writing','chess','engineering'];
const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
export const searchTool={type:'function',function:{name:'search_programs',description:'Find available synthetic courses. Extract only explicit constraints, including age. Use exact category and convert dollars to cents.',parameters:{type:'object',additionalProperties:false,properties:{activity:{type:'string',enum:categories},age:{type:'integer',minimum:0,maximum:18},day:{type:'string',enum:days},maxPriceMinor:{type:'integer',minimum:0},level:{type:'string',enum:['beginner','intermediate','all']}},required:['age']}}};
export function mockFilters(message) {
 const age=message.match(/\b(\d{1,2})\s*(?:-\s*year\s*-\s*old|years?\s*old|yo\b)/i);
 const budget=message.match(/(?:under|below|up to|budget(?: of)?)\s*\$?\s*(\d+(?:\.\d{1,2})?)/i);
 const activity=categories.find(c=>new RegExp('\\b'+c+'\\b','i').test(message));
 const day=days.find(d=>new RegExp('\\b'+d+'\\b','i').test(message));
 return {...(age?{age:Number(age[1])}:{}),...(budget?{maxPriceMinor:Math.round(Number(budget[1])*100)}:{}),...(activity?{activity}:{}),...(day?{day}:{}),...(/\bbeginner\b/i.test(message)?{level:'beginner'}:{})};
}
export async function discover({message,service,provider}) {
 let mode='mock', filters, fallback=false;
 if(provider) {
  try { filters=await provider(message); if(!filters || !Number.isInteger(filters.age) || filters.age<0 || filters.age>18 || Object.keys(filters).some(k=>!['age','activity','day','maxPriceMinor','level'].includes(k))) throw new Error('invalid tool arguments'); if(filters.activity!==undefined&&!categories.includes(filters.activity)) throw new Error('invalid category'); service.search(filters); mode='ai'; }
  catch {fallback=true;filters=undefined;}
 }
 filters??=mockFilters(message);
 if(!Number.isInteger(filters.age)||filters.age<0||filters.age>18) return {mode,fallback,message:'How old is your child? Please use fictional details in this demo.',programs:[]};
 const programs=service.search(filters).slice(0,6);
 return {mode,fallback,message:programs.length?'Here are matching demo programs.':'No matching demo programs. Try changing your preferences.',programs,trace:{tool:'search_programs',count:programs.length}};
}
