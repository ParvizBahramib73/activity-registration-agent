export const colors=['#17634b','#6842bd','#2563eb','#be185d','#334155','#b45309'];
export function normalizeConfig(input={},club='brightkids'){
 const clean=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,n):'';
 return {name:clean(input.name,48)||'Activity assistant',color:colors.includes(input.color)?input.color:club==='future-minds'?'#6842bd':'#17634b',welcome:clean(input.welcome,240)};
}
export function configFromQuery(query,club){return normalizeConfig({name:query.get('name'),color:query.get('color'),welcome:query.get('welcome')},club);}
export function embedCode(origin,club,input){
 if(!['brightkids','future-minds'].includes(club))throw Error('Unknown club');
 const url=new URL('/widget/loader.js?v=3.1',origin);
 if(!['https:','http:'].includes(url.protocol))throw Error('Invalid origin');
 const c=normalizeConfig(input,club);
 const esc=v=>v.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 return '<script src="'+esc(url.href)+'" data-club="'+club+'" data-name="'+esc(c.name)+'" data-color="'+c.color+'" data-welcome="'+esc(c.welcome)+'" defer></script>';
}
