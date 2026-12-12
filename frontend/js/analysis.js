// New analysis page. The analysis itself (classification, ambiguity and conflict detection,
// questions) runs on the server and is saved as a project in MongoDB.
const SAMPLE='Build a modern e-commerce website as soon as possible. It should be easy to use and work on mobile devices.';
if(typeof document!=='undefined'&&document.getElementById('req')){
 const $=id=>document.getElementById(id),box=$('req');
 const count=()=>$('count').textContent=box.value.length+' / 5000 characters';
 box.value=Store.get('draft')||'';count();
 box.oninput=()=>{count();$('err').textContent='';Store.set('draft',box.value)};
 $('sample').onclick=()=>{box.value=SAMPLE;box.oninput()};
 $('clear').onclick=()=>{box.value='';box.oninput();box.focus()};
 // Tell the user which engine is running.
 const note=document.querySelector('.warn');
 Api.get('/health').then(h=>{if(note)note.textContent=h.engine==='ai'
  ?'AI-assisted analysis. It can still miss or misread details, so check every item against your request.'
  :'Rule-based analysis on the server, not AI. The rules can miss or misread details.'}).catch(()=>{});
 const lock=on=>{$('go').disabled=box.readOnly=$('sample').disabled=$('clear').disabled=on};
 $('go').onclick=async()=>{const text=box.value.trim();
  if(text.length<10){$('err').textContent='Paste a request of at least 10 characters.';box.focus();return}
  lock(true);$('load').hidden=false;
  const steps=[...$('load').querySelectorAll('li')];steps.forEach(s=>s.className='');
  const animate=async()=>{for(const s of steps){s.className='on';await new Promise(r=>setTimeout(r,600))}};
  try{
   const [res]=await Promise.all([Api.post('/projects',{text}),animate()]);
   Store.set('current',res.project.id);location.href='results.html';
  }catch(e){
   $('load').hidden=true;steps.forEach(s=>s.className='');lock(false);
   $('err').textContent=e.message;box.focus();
  }};
}
