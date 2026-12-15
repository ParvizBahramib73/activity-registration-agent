import {normalizeConfig,embedCode} from './widget/config.mjs?v=3.1';
const $=id=>document.getElementById(id);
function apply(){
 const club=$('club').value;
 const c=normalizeConfig({name:$('name').value,color:$('color').value,welcome:$('welcome').value},club);
 const url=new URL('./widget/frame.html',location.href);
 url.search=new URLSearchParams({club,v:'3.1',...c});
 $('preview-frame').src=url.href;
 $('code').value=embedCode(location.origin,club,c);
 $('status').textContent='Preview updated. Settings are included in the installation code.';
}
function reset(){const c=normalizeConfig({},$('club').value);$('name').value=c.name;$('color').value=c.color;$('welcome').value='';apply();}
$('club').onchange=reset;$('reset').onclick=reset;$('preview').onclick=apply;
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('code').value);$('status').textContent='Installation code copied.';}catch{$('code').select();$('status').textContent='Select and copy the code manually.';}};
reset();
