const DAYS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const ALLOWED=new Set(['age','activity','day','maxPrice','currency']);
function fail(message='Invalid Jumbula discovery criteria'){throw new TypeError(message);}
function isObject(value){return value!==null&&typeof value==='object'&&!Array.isArray(value);}
function normalizeDecimal(value){
 if(typeof value!=='string'||value.length>32||!/^\d+(?:\.\d+)?$/.test(value))return null;
 let [whole,fraction='']=value.split('.');
 fraction=fraction.replace(/0+$/,'');
 return {whole:whole.replace(/^0+(?=\d)/,''),fraction};
}
function compareDecimal(left,right){
 const a=normalizeDecimal(left),b=normalizeDecimal(right);
 if(!a||!b)throw new TypeError('Invalid decimal comparison');
 const wholeA=BigInt(a.whole),wholeB=BigInt(b.whole);
 if(wholeA!==wholeB)return wholeA<wholeB?-1:1;
 const width=Math.max(a.fraction.length,b.fraction.length);
 const fractionA=BigInt((a.fraction+'0'.repeat(width-a.fraction.length))||'0');
 const fractionB=BigInt((b.fraction+'0'.repeat(width-b.fraction.length))||'0');
 return fractionA===fractionB?0:fractionA<fractionB?-1:1;
}
export function validateJumbulaCriteria(value){
 if(!isObject(value)||Object.keys(value).some(key=>!ALLOWED.has(key)))fail();
 const criteria={...value};
 if(criteria.age!==undefined&&(!Number.isInteger(criteria.age)||criteria.age<0||criteria.age>18))fail('Invalid age');
 if(criteria.activity!==undefined&&(typeof criteria.activity!=='string'||!criteria.activity.trim()||criteria.activity.length>80))fail('Invalid activity');
 if(criteria.day!==undefined&&!DAYS.includes(criteria.day))fail('Invalid day');
 if(criteria.maxPrice!==undefined&&!normalizeDecimal(criteria.maxPrice))fail('Invalid maximum price');
 if(criteria.currency!==undefined&&(typeof criteria.currency!=='string'||!/^[A-Z]{3}$/.test(criteria.currency)))fail('Invalid currency');
 if((criteria.maxPrice===undefined)!==(criteria.currency===undefined))fail('A budget requires both amount and currency');
 return criteria;
}
function textMatches(expected,values){
 const target=expected.trim().toLowerCase();
 return values.some(value=>typeof value==='string'&&value.trim().toLowerCase()===target);
}
function ageCheck(item,age){
 if(age===undefined)return {state:'match'};
 const restriction=item.sourceMetadata?.rawRestriction;
 if(restriction?.ageType==='none')return {state:'match',reason:'No age restriction is configured.'};
 if(Number.isInteger(item.minAge)&&Number.isInteger(item.maxAge)){
  return age>=item.minAge&&age<=item.maxAge
   ?{state:'match',reason:'Age '+age+' is within the published range '+item.minAge+'–'+item.maxAge+'.'}
   :{state:'exclude',reason:'Age '+age+' is outside the published range '+item.minAge+'–'+item.maxAge+'.'};
 }
 return {state:'unknown',reason:'Age eligibility is not specified as an age range.'};
}
function activityCheck(item,activity){
 if(activity===undefined)return {state:'match'};
 const values=[];
 for(const category of item.category??[]){
  if(category?.name)values.push(category.name);
  for(const sub of category?.subcategories??[])values.push(sub);
 }
 if(textMatches(activity,values))return {state:'match',reason:'Matches the requested activity category.'};
 if(values.length===0)return {state:'unknown',reason:'Activity category is not provided.'};
 return {state:'exclude',reason:'Does not match the requested activity category.'};
}
function getSessionWeekday(session,timeZone){
 if(!session?.startUtc||typeof timeZone!=='string'||!timeZone.includes('/'))return null;
 try{return new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone}).format(new Date(session.startUtc));}
 catch{return null;}
}
function dayCheck(item,day){
 if(day===undefined)return {state:'match'};
 const schedules=item.schedules;
 if(Array.isArray(schedules)&&schedules.some(s=>s?.weekday===day))return {state:'match',reason:'Has a schedule on '+day+'.'};
 const sessionDays=(item.sessions??[]).map(session=>getSessionWeekday(session,item.timezone)).filter(Boolean);
 if(sessionDays.includes(day))return {state:'match',reason:'Has a session on '+day+' in the activity time zone.'};
 if((Array.isArray(schedules)&&schedules.length===0)&&(Array.isArray(item.sessions)&&item.sessions.length===0))return {state:'exclude',reason:'No schedule or session is listed.'};
 return {state:'unknown',reason:'The requested weekday cannot be verified from the available schedule data.'};
}
function priceCheck(item,maxPrice,currency){
 if(maxPrice===undefined)return {state:'match'};
 if(!item.price||typeof item.price.maximum!=='string'||!item.currency)return {state:'unknown',reason:'Price or currency is not available.'};
 if(item.currency.toUpperCase()!==currency)return {state:'unknown',reason:'The activity currency does not match the budget currency.'};
 try{
  return compareDecimal(item.price.maximum,maxPrice)<=0
   ?{state:'match',reason:'The maximum listed tuition is within the '+currency+' '+maxPrice+' budget.'}
   :{state:'exclude',reason:'The maximum listed tuition exceeds the '+currency+' '+maxPrice+' budget.'};
 }catch{return {state:'unknown',reason:'The listed price range could not be validated.'};}
}
function registrationCheck(item){
 if(item.recommendationState==='unavailable')return {state:'exclude',reason:'Registration is disabled, expired or frozen.'};
 if(item.recommendationState==='waitlist')return {state:'waitlist',reason:'The activity is marked for waitlist registration.'};
 if(item.recommendationState!=='eligible')return {state:'unknown',reason:'Registration eligibility is not confirmed by the catalog response.'};
 if(!item.familyHubUrl)return {state:'unknown',reason:'A verified FamilyHub registration link is not available.'};
 return {state:'match',reason:'The catalog marks registration as Regular.'};
}
export function discoverJumbula({catalog,criteria={}}){
 const filters=validateJumbulaCriteria(criteria);
 if(!isObject(catalog)||!Array.isArray(catalog.items))fail('Invalid normalized Jumbula catalog');
 const matches=[],needsConfirmation=[],waitlist=[],excluded=[];
 for(const item of catalog.items){
  if(!isObject(item)||typeof item.activityId!=='string'||!item.activityId.trim()){
   excluded.push({activityId:null,reasons:['Activity identity is missing.']});continue;
  }
  const checks=[
   activityCheck(item,filters.activity),
   ageCheck(item,filters.age),
   dayCheck(item,filters.day),
   priceCheck(item,filters.maxPrice,filters.currency),
   registrationCheck(item)
  ];
  const reasons=checks.filter(c=>c.reason).map(c=>c.reason);
  const hardExclusions=checks.filter(c=>c.state==='exclude');
  const unknown=checks.filter(c=>c.state==='unknown');
  const result={
   activityId:item.activityId,
   activityType:item.activityType??null,
   name:item.name??'Unnamed activity',
   description:item.description??null,
   price:item.price??null,
   currency:item.currency??null,
   minAge:item.minAge??null,
   maxAge:item.maxAge??null,
   schedules:item.schedules??null,
   sessions:item.sessions??null,
   familyHubUrl:item.familyHubUrl??null,
   recommendationState:item.recommendationState??'unknown',
   reasons
  };
  if(hardExclusions.length){excluded.push({...result,exclusionReasons:hardExclusions.map(c=>c.reason)});continue;}
  if(unknown.length){needsConfirmation.push({...result,unknowns:unknown.map(c=>c.reason)});continue;}
  if(checks.some(c=>c.state==='waitlist')){waitlist.push(result);continue;}
  matches.push(result);
 }
 return {
  tenantKey:catalog.tenantKey??null,
  criteria:filters,
  matches,
  needsConfirmation,
  waitlist,
  excluded,
  summary:{
   matched:matches.length,
   needsConfirmation:needsConfirmation.length,
   waitlist:waitlist.length,
   excluded:excluded.length
  },
  availabilityDisclaimer:'Remaining seats and final registration eligibility are not established by this catalog. FamilyHub confirms current availability and eligibility during registration.'
 };
}

export const jumbulaSearchTool={
 type:'function',
 function:{
  name:'search_jumbula_activities',
  description:'Extract explicit child activity search criteria only. Age is required. Do not infer age, currency, activity, weekday or budget. A budget amount and ISO currency code must be provided together. Use clearFilters to remove an existing optional preference.',
  parameters:{
   type:'object',
   additionalProperties:false,
   properties:{
    age:{type:'integer',minimum:0,maximum:18},
    activity:{type:'string',maxLength:80},
    day:{type:'string',enum:DAYS},
    maxPrice:{type:'string',maxLength:32,pattern:'^\d+(?:\.\d+)?$'},
    currency:{type:'string',pattern:'^[A-Z]{3}$'},
    clearFilters:{type:'array',items:{type:'string',enum:['activity','day','maxPrice']},uniqueItems:true}
   },
   required:['age'],
   dependentRequired:{maxPrice:['currency'],currency:['maxPrice']}
  }
 }
};
},
    currency:{type:'string',pattern:'^[A-Z]{3}$'},
    clearFilters:{type:'array',items:{type:'string',enum:['activity','day','maxPrice']},uniqueItems:true}
   },
   required:['age'],
   dependentRequired:{maxPrice:['currency'],currency:['maxPrice']}
  }
 }
};
},
    currency:{type:'string',pattern:'^[A-Z]{3}$'},
    clearFilters:{type:'array',items:{type:'string',enum:['activity','day','maxPrice']},uniqueItems:true}
   },
   required:['age'],
   dependentRequired:{maxPrice:['currency'],currency:['maxPrice']}
  }
 }
};
},
    currency:{type:'string',pattern:'^[A-Z]{3}$'},
    clearFilters:{type:'array',items:{type:'string',enum:['activity','day','maxPrice']},uniqueItems:true}
   },
   required:['age'],
   dependentRequired:{maxPrice:['currency'],currency:['maxPrice']}
  }
 }
};
