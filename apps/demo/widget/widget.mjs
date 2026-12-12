import {configFromQuery} from './config.mjs?v=2.4';
const $=id=>document.getElementById(id);
const club=new URL(location.href).searchParams.get('club');
if(!['brightkids','future-minds'].includes(club))throw Error('Unknown fictional club');
const academy=club==='future-minds';
const config=configFromQuery(new URLSearchParams(location.search),club);
document.body.classList.toggle('academy',academy);document.body.style.setProperty('--accent',config.color);document.querySelector('header strong').textContent=config.name;
$('club').textContent=academy?'Future Minds Academy':'BrightKids Sports Club';
$('developer').hidden=new URLSearchParams(location.search).get('debug')!=='1';
let context={},busy=false,epoch=0,registration=null,undoContext=null;
const privateHost='activity-registration-agent-ai-test.rozbehb73.workers.dev';
const privateView=location.protocol==='https:'&&location.hostname===privateHost&&window.top===window;
let liveKey='',liveExpires=0,liveTimer;
function lockAI(){
 liveKey='';liveExpires=0;clearTimeout(liveTimer);
 $('private-secret').value='';$('private-status').textContent='Locked. Mock mode.';
 $('mode').textContent='DEMO · Mock mode · Synthetic data only';
}
function currentKey(){if(liveKey&&Date.now()>=liveExpires)lockAI();return liveKey;}

const controls=$('private-controls');
if(privateView){
 controls.hidden=false;
 $('private-unlock').onclick=()=>{
  const value=$('private-secret').value;$('private-secret').value='';
  if(value.length<32||value.length>256){$('private-status').textContent='Enter your test Worker secret.';return;}
  lockAI();liveKey=value;liveExpires=Date.now()+600000;liveTimer=setTimeout(()=>{reset();},600000);$('private-status').textContent='Live AI requested; server authorization and budget apply.';
 };
 $('private-lock').onclick=()=>{reset();$('private-status').textContent='Locked. Mock mode.';};
 window.addEventListener('pagehide',()=>{reset();});
}

const fields=[['age','Age'],['activity','Activity'],['day','Day'],['maxPriceMinor','Budget'],['level','Level']];
const choices={age:['',...Array.from({length:19},(_,i)=>String(i))],activity:['','soccer','swimming','basketball','gymnastics','tennis','running','martial arts','dance','volleyball','robotics','coding','science','art','music','writing','chess','engineering'],day:['','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'],level:['','beginner','intermediate','all']};
function labelFor(key){const v=context[key];return key==='age'?(v===undefined?'Set age':'Age '+v):key==='maxPriceMinor'?(v===undefined?'Any budget':'Up to '+new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(v/100)):v??'Any '+fields.find(f=>f[0]===key)[1].toLowerCase();}
function preferences(){
 const el=$('preferences');el.replaceChildren();el.hidden=!Object.keys(context).length;
 if(el.hidden)return;
 const heading=node('small','Your preferences · Tap to edit','preferences-heading');el.append(heading);
 for(const [key,label] of fields){const b=node('button',labelFor(key)+' ✎');b.type='button';b.setAttribute('aria-label','Edit '+label.toLowerCase());b.disabled=busy;b.onclick=()=>editPreference(key,label);el.append(b);}
 if(undoContext){const b=node('button','Undo last change');b.type='button';b.disabled=busy;b.onclick=()=>send('Undo last preference change',undoContext,true);el.append(b);}
}
function editPreference(key,label){
 if(busy)return;
 const box=$('preferences');box.replaceChildren();
 const caption=node('label','Change '+label.toLowerCase());caption.htmlFor='preference-value';box.append(caption);
 const input=document.createElement(key==='maxPriceMinor'?'input':'select');input.id='preference-value';
 if(key==='maxPriceMinor'){input.type='number';input.min='0';input.step='0.01';input.max='1000000';input.placeholder='Any budget';input.value=context[key]===undefined?'':String(context[key]/100);}
 else{for(const value of choices[key]){const opt=node('option',value===''?(key==='age'?'Choose age':'Any '+label.toLowerCase()):value);opt.value=value;input.append(opt);}input.value=context[key]===undefined?(key==='age'?'':''):String(context[key]);}
 if(key==='age')input.required=true;
 box.append(input);
 const apply=node('button','Update');apply.type='button';apply.onclick=()=>{if(!input.checkValidity()){input.reportValidity();return;}const next={...context};if(input.value==='')delete next[key];else next[key]=key==='age'?Number(input.value):key==='maxPriceMinor'?Math.round(Number(input.value)*100):input.value;send('Update '+label.toLowerCase(),next);};
 const cancel=node('button','Cancel');cancel.type='button';cancel.onclick=()=>{preferences();box.querySelector('[aria-label="Edit '+label.toLowerCase()+'"]')?.focus();};box.append(apply,cancel);input.focus();
}
function node(tag,text,className){const el=document.createElement(tag);el.textContent=text;if(className)el.className=className;return el;}
function append(text,user=false){$('messages').append(node('div',text,'bubble'+(user?' user':'')));$('messages').scrollTop=$('messages').scrollHeight;}
function toggle(open){if(!open&&privateView)reset();$('panel').hidden=!open;$('launch').hidden=open;$('launch').setAttribute('aria-expanded',String(open));if(parent!==window)parent.postMessage({type:'activity-widget:resize',open},'*');(open?$('message'):$('launch')).focus();}
$('launch').onclick=()=>toggle(true);$('close').onclick=()=>toggle(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('panel').hidden)toggle(false);});
function reset(){lockAI();epoch++;registration=null;context={};undoContext=null;busy=false;preferences();$('send').disabled=false;$('message').value='';$('messages').replaceChildren();$('trace').textContent='No tool called yet.';append(config.welcome||(academy?'Hi! Let’s find a learning adventure. What is your fictional child’s age, and what do they enjoy?':'Hi! Let’s find a great activity. What is your fictional child’s age, and what do they enjoy?'));}
$('reset').onclick=reset;
async function send(message,editedContext=null,isUndo=false){
 if(busy||!message.trim()||message.length>500)return;
 const key=privateView&&!editedContext?currentKey():'';busy=true;const turn=epoch;const before={...context};preferences();$('send').disabled=true;$('message').value='';append(message,true);
 const loading=node('div','Searching…','bubble');$('messages').append(loading);
 try{
 const response=await fetch('/api/demo/'+club+(editedContext?'/preferences':'/chat'),{method:'POST',headers:{'Content-Type':'application/json',...(key?{'Authorization':'Bearer '+key}:{})},credentials:'omit',cache:'no-store',redirect:'error',body:JSON.stringify(editedContext?{context:editedContext}:{message,context}),signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Request failed');const data=await response.json();if(turn!==epoch)return;
 if(privateView&&liveKey&&!editedContext)$('private-status').textContent=data.mode==='ai'?'Live AI response received.':data.fallback?'AI failed; mock fallback used.':'Live AI not authorized or disabled; mock response.';context=data.context??{};if(JSON.stringify(before)!==JSON.stringify(context)){undoContext=isUndo?null:before;if(registration?.box)registration.box.remove();registration=null;for(const old of $('messages').querySelectorAll('.program .register,.alternatives button')){old.disabled=true;old.title='Previous preferences';if(old.matches('.register'))old.textContent='Previous match';}}preferences();loading.remove();append(data.message);if(data.trace?.tool==='search_programs'&&data.programs?.length===0){const options=node('div','','alternatives');for(const option of data.suggestions??[]){const b=node('button',option.label+' ('+option.count+')');b.type='button';b.onclick=()=>send(option.message);options.append(b);}if(options.childElementCount)$('messages').append(options);else append('Try changing one or more preferences.');}
 $('mode').textContent='DEMO · '+(editedContext?'Preference search · No AI call':data.mode==='ai'?'AI-assisted':'Mock mode')+' · Synthetic data only';
 $('trace').textContent=JSON.stringify(data.trace??{status:'clarification'},null,2);
 for(const p of data.programs??[]){const card=node('article','','program');card.append(node('strong',p.name),node('p','Ages '+p.minAge+'–'+p.maxAge+' · '+p.schedule.day+' '+p.schedule.localTime),node('p',new Intl.NumberFormat('en-US',{style:'currency',currency:p.price.currency}).format(p.price.amountMinor/100)+' / '+p.price.basis,'price'),node('p',p.remainingSeats+' demo spots · '+p.level));const reasons=data.recommendations?.find(r=>r.programId===p.programId)?.reasons??[];if(reasons.length){const why=node('div','','why');why.append(node('strong','Why it matches'));const list=node('ul','');for(const reason of reasons)list.append(node('li',reason));why.append(list);card.append(why);}const button=node('button','Register (demo)','register');button.type='button';button.onclick=()=>beginRegistration(p);card.append(button);$('messages').append(card);}
 }catch{if(turn===epoch){loading.remove();append('The demo service is unavailable. Please try again.');}}
 finally{if(turn===epoch){busy=false;preferences();$('send').disabled=false;$('messages').scrollTop=$('messages').scrollHeight;}}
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
  if(!active()||state.pending||busy)return;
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
