const $=id=>document.getElementById(id);
const allowed=location.protocol==='https:'&&location.hostname.startsWith('activity-registration-agent-ai-test.')&&location.hostname.endsWith('.workers.dev')&&window.top===window;
let attempts=0,busy=false;
$('status').textContent=allowed?'Test Worker only. Verify ENABLE_AI=true before submitting.':'Blocked: open the AI test Worker directly over HTTPS.';
$('send').disabled=!allowed;
$('form').addEventListener('submit',async e=>{
 e.preventDefault();if(!allowed||busy||attempts>=3)return;
 const secret=$('secret').value; $('secret').value='';
 if(secret.length<32)return;
 const club=$('club').value,message=$('message').value;
 if(!['brightkids','future-minds'].includes(club)||!message.trim()||message.length>500)return;
 busy=true;attempts++;$('send').disabled=true;$('result').textContent='Testing…';const started=performance.now();
 try{
 const response=await fetch('/api/demo/'+club+'/chat',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+secret},body:JSON.stringify({message}),credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
 const data=await response.json();
 const report={httpStatus:response.status,elapsedMs:Math.round(performance.now()-started),mode:data.mode??null,fallback:data.fallback??null,diagnostic:data.diagnostic??null,tool:data.trace?.tool??null,count:data.trace?.count??null,programs:Array.isArray(data.programs)?data.programs.map(p=>({id:p.programId,name:p.name,price:p.price})):[],context:data.context??null};
 $('status').textContent=response.ok&&data.mode==='ai'&&data.trace?.tool==='search_programs'?'AI tool path reported by server; inspect expected result.':'Live tool call not demonstrated.';
 $('result').textContent=JSON.stringify(report,null,2);
 }catch{$('status').textContent='Request failed or timed out. No automatic retry.';$('result').textContent='No valid response received.';}
 finally{busy=false;$('send').disabled=attempts>=3;$('send').textContent=attempts>=3?'Three-test session limit reached':'Run one test ('+(3-attempts)+' remaining)';}
});
window.addEventListener('pagehide',()=>{$('secret').value='';});
