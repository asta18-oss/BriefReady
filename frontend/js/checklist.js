ready.then(async d=>{
 if(!d)return;
 const base=`/projects/${data.id}`;
 let list,added,filter='all';
 try{const r=await Api.get(base+'/checklist');list=r.items.map(i=>({t:i.title,d:i.description,done:i.done}));added=r.added}
 catch(e){toast(e.message);return}
 // Saves run one after another so quick clicks can't overwrite each other.
 let queue=Promise.resolve();
 const keep=()=>queue=queue.then(()=>Api.put(base+'/checklist',{items:list.map(i=>({title:i.t,description:i.d,done:i.done}))})).catch(e=>toast(e.message));
 const render=()=>{const done=list.filter(i=>i.done).length,pct=list.length?Math.round(done/list.length*100):0;
  $('bar').value=pct;$('pct').textContent=`${pct}% complete (${done} of ${list.length})`;
  $('items').innerHTML=list.map((i,n)=>filter==='all'||(filter==='done')===i.done?`<div class="req ${i.done?'done':''}" data-n="${n}"><label class="check"><input type="checkbox" ${i.done?'checked':''}><b>${esc(i.t)}</b><span class="tag ${i.done?'ok':'un'}">${i.done?'Completed':'Pending'}</span></label><p class="mut">Related requirement: ${esc(i.t)}</p><textarea aria-label="Description of ${esc(i.t)}">${esc(i.d)}</textarea></div>`:'').join('')||'<p class="mut">No items here.</p>';
  $('items').querySelectorAll('[data-n]').forEach(c=>{const i=list[c.dataset.n];
   c.querySelector('input').onchange=e=>{i.done=e.target.checked;keep();render()};
   c.querySelector('textarea').onchange=e=>{i.d=e.target.value;keep().then(()=>toast('Description saved'))}});
  $('pending').innerHTML=data.items.filter(i=>i.s!=='c').map(i=>i.t).concat(added).map(t=>`<li>${esc(t)}</li>`).join('')};
 document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filter=b.dataset.f;document.querySelectorAll('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x===b));render()});
 $('addbtn').onclick=async()=>{const v=$('new').value.trim();if(!v)return toast('Type an item first');
  try{const r=await Api.post(base+'/pending',{text:v});added=r.added;$('new').value='';render();toast('Added to Pending Confirmation')}catch(e){toast(e.message)}};
 render();
});
