// Client-held, untrusted discovery preferences; never an authorization token.
const categories=['soccer','swimming','basketball','gymnastics','tennis','running','martial arts','dance','volleyball','robotics','coding','science','art','music','writing','chess','engineering'];
const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
export function validateContext(value) {
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['age','activity','day','maxPriceMinor','level'].includes(k)))throw new TypeError('Invalid context');
 const {age,activity,day,maxPriceMinor,level}=value;
 if(age!==undefined&&(!Number.isInteger(age)||age<0||age>18))throw new TypeError('Invalid age');
 if(activity!==undefined&&!categories.includes(activity))throw new TypeError('Invalid activity');
 if(day!==undefined&&!days.includes(day))throw new TypeError('Invalid day');
 if(maxPriceMinor!==undefined&&(!Number.isSafeInteger(maxPriceMinor)||maxPriceMinor<0))throw new TypeError('Invalid budget');
 if(level!==undefined&&!['beginner','intermediate','all'].includes(level))throw new TypeError('Invalid level');
 return {...value};
}
export function updateContext(previous,patch,message) {
 const result={...validateContext(previous),...validateContext(patch)};
 if(/\b(?:any day|no day preference)\b/i.test(message))delete result.day;
 if(/\b(?:any activity|any sport)\b/i.test(message))delete result.activity;
 if(/\b(?:any budget|no budget limit)\b/i.test(message))delete result.maxPriceMinor;
 if(/\b(?:any level|any skill level)\b/i.test(message))delete result.level;
 return result;
}
