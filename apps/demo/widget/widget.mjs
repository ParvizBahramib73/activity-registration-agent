const $=id=>document.getElementById(id);
const club=new URL(location.href).searchParams.get('club');
if(!['brightkids','future-minds'].includes(club))throw Error('Unknown fictional club');
const academy=club==='future-minds';
document.body.classList.toggle('academy',academy);
$('club').textContent=academy?'Future Minds Academy':'BrightKids Sports Club';
let context={},busy=false,epoch=0;
function node(tag,text,className){const el=document.createElement(tag);el.textContent=text;if(className)el.className=className;return el;}
function append(text,user=false){$('messages').append(node('div',text,'bubble'+(user?' user':'')));$('messages').scrollTop=$('messages').scrollHeight;}
function toggle(open){$('panel').hidden=!open;$('launch').hidden=open;$('launch').setAttribute('aria-expanded',String(open));if(parent!==window)parent.postMessage({type:'activity-widget:resize',open},'*');(open?$('message'):$('launch')).focus();}
$('launch').onclick=()=>toggle(true);$('close').onclick=()=>toggle(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('panel').hidden)toggle(false);});
function reset(){epoch++;context={};busy=false;$('send').disabled=false;$('message').value='';$('messages').replaceChildren();$('trace').textContent='No tool called yet.';append('Hi! Tell me a fictional age, activity, day or budget. I can help you find matching demo programs.');}
$('reset').onclick=reset;
async function send(message){
 if(busy||!message.trim()||message.length>500)return;
 busy=true;const turn=epoch;$('send').disabled=true;$('message').value='';append(message,true);
 const loading=node('div','Searching…','bubble');$('messages').append(loading);
 try{
 const response=await fetch('/api/demo/'+club+'/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message,context}),signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Request failed');const data=await response.json();if(turn!==epoch)return;
 context=data.context??{};loading.remove();append(data.message);
 $('mode').textContent='DEMO · '+(data.mode==='ai'?'AI-assisted':'Mock mode')+' · Synthetic data only';
 $('trace').textContent=JSON.stringify(data.trace??{status:'clarification'},null,2);
 for(const p of data.programs??[]){const card=node('article','','program');card.append(node('strong',p.name),node('p','Ages '+p.minAge+'–'+p.maxAge+' · '+p.schedule.day+' '+p.schedule.localTime),node('p',new Intl.NumberFormat('en-US',{style:'currency',currency:p.price.currency}).format(p.price.amountMinor/100)+' / '+p.price.basis,'price'),node('p',p.remainingSeats+' demo spots · '+p.level));$('messages').append(card);}
 }catch{if(turn===epoch){loading.remove();append('The demo service is unavailable. Please try again.');}}
 finally{if(turn===epoch){busy=false;$('send').disabled=false;$('messages').scrollTop=$('messages').scrollHeight;}}
}
$('form').onsubmit=e=>{e.preventDefault();send($('message').value);};
for(const text of [academy?'Robotics for my 8-year-old':'Soccer for my 8-year-old','Saturday','Under $150','Any activity']){const b=node('button',text);b.type='button';b.onclick=()=>send(text);$('suggestions').append(b);}
reset();
