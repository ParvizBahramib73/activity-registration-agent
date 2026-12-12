const $=id=>document.getElementById(id);
const club=new URL(location.href).searchParams.get('club');
if(!['brightkids','future-minds'].includes(club))throw Error('Unknown fictional club');
const academy=club==='future-minds';
document.body.classList.toggle('academy',academy);
$('club').textContent=academy?'Future Minds Academy':'BrightKids Sports Club';
$('developer').hidden=new URLSearchParams(location.search).get('debug')!=='1';
let context={},busy=false,epoch=0,registration=null;
function preferences(){const el=$('preferences');const values=[context.age===undefined?'':`Age ${context.age}`,context.activity,context.day,context.maxPriceMinor===undefined?'':'Up to ,context.level].filter(Boolean);el.replaceChildren(...values.map(v=>node('span',v)));el.hidden=!values.length;}
function node(tag,text,className){const el=document.createElement(tag);el.textContent=text;if(className)el.className=className;return el;}
function append(text,user=false){$('messages').append(node('div',text,'bubble'+(user?' user':'')));$('messages').scrollTop=$('messages').scrollHeight;}
function toggle(open){$('panel').hidden=!open;$('launch').hidden=open;$('launch').setAttribute('aria-expanded',String(open));if(parent!==window)parent.postMessage({type:'activity-widget:resize',open},'*');(open?$('message'):$('launch')).focus();}
$('launch').onclick=()=>toggle(true);$('close').onclick=()=>toggle(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('panel').hidden)toggle(false);});
function reset(){epoch++;registration=null;context={};preferences();busy=false;$('send').disabled=false;$('message').value='';$('messages').replaceChildren();$('trace').textContent='No tool called yet.';append(academy?'Hi! Let’s find a learning adventure. What is your fictional child’s age, and what do they enjoy?':'Hi! Let’s find a great activity. What is your fictional child’s age, and what do they enjoy?');}
$('reset').onclick=reset;
async function send(message){
 if(busy||!message.trim()||message.length>500)return;
 busy=true;const turn=epoch;$('send').disabled=true;$('message').value='';append(message,true);
 const loading=node('div','Searching…','bubble');$('messages').append(loading);
 try{
 const response=await fetch('/api/demo/'+club+'/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message,context}),signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Request failed');const data=await response.json();if(turn!==epoch)return;
 context=data.context??{};preferences();loading.remove();append(data.message);if(data.trace?.tool==='search_programs'&&data.programs?.length===0){const options=node('div','','alternatives');for(const option of data.suggestions??[]){const b=node('button',option.label+' ('+option.count+')');b.type='button';b.onclick=()=>send(option.message);options.append(b);}if(options.childElementCount)$('messages').append(options);else append('Try changing one or more preferences.');}
 $('mode').textContent='DEMO · '+(data.mode==='ai'?'AI-assisted':'Mock mode')+' · Synthetic data only';
 $('trace').textContent=JSON.stringify(data.trace??{status:'clarification'},null,2);
 for(const p of data.programs??[]){const card=node('article','','program');card.append(node('strong',p.name),node('p','Ages '+p.minAge+'–'+p.maxAge+' · '+p.schedule.day+' '+p.schedule.localTime),node('p',new Intl.NumberFormat('en-US',{style:'currency',currency:p.price.currency}).format(p.price.amountMinor/100)+' / '+p.price.basis,'price'),node('p',p.remainingSeats+' demo spots · '+p.level));const reasons=data.recommendations?.find(r=>r.programId===p.programId)?.reasons??[];if(reasons.length){const why=node('div','','why');why.append(node('strong','Why it matches'));const list=node('ul','');for(const reason of reasons)list.append(node('li',reason));why.append(list);card.append(why);}const button=node('button','Register (demo)','register');button.type='button';button.onclick=()=>beginRegistration(p);card.append(button);$('messages').append(card);}
 }catch{if(turn===epoch){loading.remove();append('The demo service is unavailable. Please try again.');}}
 finally{if(turn===epoch){busy=false;$('send').disabled=false;$('messages').scrollTop=$('messages').scrollHeight;}}
}
$('form').onsubmit=e=>{e.preventDefault();send($('message').value);};
for(const text of [academy?'Robotics for my 8-year-old':'Soccer for my 8-year-old','Saturday','Under $150','Any activity']){const b=node('button',text);b.type='button';b.onclick=()=>send(text);$('suggestions').append(b);}
reset();

function beginRegistration(program){
 if(busy)return;
 if(registration?.box)registration.box.remove();
 const box=node('article','','program');$('messages').append(box);
 const state={box,program,requestId:crypto.randomUUID(),turn:epoch};registration=state;
 const active=()=>registration===state&&epoch===state.turn;
 const render=(title,description)=>{box.replaceChildren(node('strong',title),node('p',description));$('messages').scrollTop=$('messages').scrollHeight;};
 const action=(label,fn)=>{const b=node('button',label,'register');b.type='button';b.onclick=fn;box.append(b);return b;};
 const cancel=()=>action('Cancel',()=>{if(active()){registration=null;box.remove();}});
 async function submit(confirm){
  if(!active()||state.pending)return;
  state.pending=true;render(confirm?'Confirming simulation…':'Checking eligibility…','No real payment or reservation.');
  try{
   const r=await fetch('/api/demo/'+club+'/registration',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({programId:program.programId,participantId:state.participant,demoSignedIn:true,confirm,requestId:state.requestId}),signal:AbortSignal.timeout(15000)});
   const data=await r.json();if(!active())return;
   if(!r.ok){render('Unable to continue',data.error??'Please try again.');action('Choose participant',choose);cancel();return;}
   if(confirm){if(data.state!=='simulated-confirmation'||data.synthetic!==true||data.amountChargedMinor!==0)throw Error('Unexpected response');render('Demo registration confirmed',data.reference+' · No charge. No seat reserved.');action('Done',()=>{if(active())registration=null;box.remove();});}
   else{if(data.state!=='review'||data.synthetic!==true||data.amountChargedMinor!==0)throw Error('Unexpected response');render('Review demo registration',data.programName+' · '+data.participant+' · '+new Intl.NumberFormat('en-US',{style:'currency',currency:data.price.currency}).format(data.price.amountMinor/100)+' listed price. Actual charge: $0.');action('Confirm simulation',()=>submit(true));cancel();}
  }catch{if(active()){render('Service unavailable','No real registration or payment occurred.');action('Retry',()=>submit(confirm));cancel();}}
  finally{state.pending=false;}
 }
 function choose(){if(!active())return;render('Select fictional participant','Choose a sample child. Do not enter real information.');for(const [id,label] of [['demo-child-8','Demo child (8)'],['demo-child-11','Demo child (11)']])action(label,()=>{state.participant=id;submit(false);});cancel();}
 render('Demo sign-in',program.name+' · No account or password required.');action('Continue as demo parent',choose);cancel();
}
+context.maxPriceMinor/100,context.level].filter(Boolean);el.replaceChildren(...values.map(v=>node('span',v)));el.hidden=!values.length;}
function node(tag,text,className){const el=document.createElement(tag);el.textContent=text;if(className)el.className=className;return el;}
function append(text,user=false){$('messages').append(node('div',text,'bubble'+(user?' user':'')));$('messages').scrollTop=$('messages').scrollHeight;}
function toggle(open){$('panel').hidden=!open;$('launch').hidden=open;$('launch').setAttribute('aria-expanded',String(open));if(parent!==window)parent.postMessage({type:'activity-widget:resize',open},'*');(open?$('message'):$('launch')).focus();}
$('launch').onclick=()=>toggle(true);$('close').onclick=()=>toggle(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('panel').hidden)toggle(false);});
function reset(){epoch++;registration=null;context={};preferences();busy=false;$('send').disabled=false;$('message').value='';$('messages').replaceChildren();$('trace').textContent='No tool called yet.';append(academy?'Hi! Let’s find a learning adventure. What is your fictional child’s age, and what do they enjoy?':'Hi! Let’s find a great activity. What is your fictional child’s age, and what do they enjoy?');}
$('reset').onclick=reset;
async function send(message){
 if(busy||!message.trim()||message.length>500)return;
 busy=true;const turn=epoch;$('send').disabled=true;$('message').value='';append(message,true);
 const loading=node('div','Searching…','bubble');$('messages').append(loading);
 try{
 const response=await fetch('/api/demo/'+club+'/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message,context}),signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Request failed');const data=await response.json();if(turn!==epoch)return;
 context=data.context??{};preferences();loading.remove();append(data.message);if(data.trace?.tool==='search_programs'&&data.programs?.length===0){append('Try Any activity to explore other options at this club, or change your day or budget.');}
 $('mode').textContent='DEMO · '+(data.mode==='ai'?'AI-assisted':'Mock mode')+' · Synthetic data only';
 $('trace').textContent=JSON.stringify(data.trace??{status:'clarification'},null,2);
 for(const p of data.programs??[]){const card=node('article','','program');card.append(node('strong',p.name),node('p','Ages '+p.minAge+'–'+p.maxAge+' · '+p.schedule.day+' '+p.schedule.localTime),node('p',new Intl.NumberFormat('en-US',{style:'currency',currency:p.price.currency}).format(p.price.amountMinor/100)+' / '+p.price.basis,'price'),node('p',p.remainingSeats+' demo spots · '+p.level));const button=node('button','Register (demo)','register');button.type='button';button.onclick=()=>beginRegistration(p);card.append(button);$('messages').append(card);}
 }catch{if(turn===epoch){loading.remove();append('The demo service is unavailable. Please try again.');}}
 finally{if(turn===epoch){busy=false;$('send').disabled=false;$('messages').scrollTop=$('messages').scrollHeight;}}
}
$('form').onsubmit=e=>{e.preventDefault();send($('message').value);};
for(const text of [academy?'Robotics for my 8-year-old':'Soccer for my 8-year-old','Saturday','Under $150','Any activity']){const b=node('button',text);b.type='button';b.onclick=()=>send(text);$('suggestions').append(b);}
reset();

function beginRegistration(program){
 if(busy)return;
 if(registration?.box)registration.box.remove();
 const box=node('article','','program');$('messages').append(box);
 const state={box,program,requestId:crypto.randomUUID(),turn:epoch};registration=state;
 const active=()=>registration===state&&epoch===state.turn;
 const render=(title,description)=>{box.replaceChildren(node('strong',title),node('p',description));$('messages').scrollTop=$('messages').scrollHeight;};
 const action=(label,fn)=>{const b=node('button',label,'register');b.type='button';b.onclick=fn;box.append(b);return b;};
 const cancel=()=>action('Cancel',()=>{if(active()){registration=null;box.remove();}});
 async function submit(confirm){
  if(!active()||state.pending)return;
  state.pending=true;render(confirm?'Confirming simulation…':'Checking eligibility…','No real payment or reservation.');
  try{
   const r=await fetch('/api/demo/'+club+'/registration',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({programId:program.programId,participantId:state.participant,demoSignedIn:true,confirm,requestId:state.requestId}),signal:AbortSignal.timeout(15000)});
   const data=await r.json();if(!active())return;
   if(!r.ok){render('Unable to continue',data.error??'Please try again.');action('Choose participant',choose);cancel();return;}
   if(confirm){if(data.state!=='simulated-confirmation'||data.synthetic!==true||data.amountChargedMinor!==0)throw Error('Unexpected response');render('Demo registration confirmed',data.reference+' · No charge. No seat reserved.');action('Done',()=>{if(active())registration=null;box.remove();});}
   else{if(data.state!=='review'||data.synthetic!==true||data.amountChargedMinor!==0)throw Error('Unexpected response');render('Review demo registration',data.programName+' · '+data.participant+' · '+new Intl.NumberFormat('en-US',{style:'currency',currency:data.price.currency}).format(data.price.amountMinor/100)+' listed price. Actual charge: $0.');action('Confirm simulation',()=>submit(true));cancel();}
  }catch{if(active()){render('Service unavailable','No real registration or payment occurred.');action('Retry',()=>submit(confirm));cancel();}}
  finally{state.pending=false;}
 }
 function choose(){if(!active())return;render('Select fictional participant','Choose a sample child. Do not enter real information.');for(const [id,label] of [['demo-child-8','Demo child (8)'],['demo-child-11','Demo child (11)']])action(label,()=>{state.participant=id;submit(false);});cancel();}
 render('Demo sign-in',program.name+' · No account or password required.');action('Continue as demo parent',choose);cancel();
}
