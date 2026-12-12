const PRI=['Critical','Important','Optional'];
const qs=()=>data.items.filter(i=>i.q&&i.decision!=='Rejected');
const pri=i=>i.pri||(i.t==='Timeline'?'Critical':i.t==='Visual quality'?'Optional':'Important');
async function persist(i,changes,msg){
 try{await patchItem(data,i,changes);if(msg)toast(msg);return true}
 catch(e){toast(e.message);return false}
}
function render(){
 $('groups').innerHTML=PRI.map(p=>`<h2>${p}</h2>`+(data.items.map((i,n)=>qs().includes(i)&&pri(i)===p?`<div class="req ${i.s}" data-n="${n}"><p class="mut">About: ${esc(i.t)}${i.done?' (addressed)':''}</p><textarea aria-label="Question about ${esc(i.t)}">${esc(i.q)}</textarea><div class="row"><select aria-label="Priority" style="width:auto">${PRI.map(x=>`<option ${x===p?'selected':''}>${x}</option>`).join('')}</select><button class="btn ghost" data-c>Copy</button><label class="check"><input type="checkbox" ${i.done?'checked':''}>Addressed</label></div></div>`:'').join('')||'<p class="mut">No questions in this group.</p>')).join('');
 document.querySelectorAll('[data-n]').forEach(c=>{const i=data.items[c.dataset.n];
  c.querySelector('textarea').onchange=async e=>{const v=e.target.value.trim();
   if(v)await persist(i,{q:v},'Question saved');e.target.value=i.q};
  c.querySelector('select').onchange=async e=>{await persist(i,{pri:e.target.value});render()};
  c.querySelector('[type=checkbox]').onchange=async e=>{await persist(i,{done:e.target.checked});render()};
  c.querySelector('[data-c]').onclick=()=>copy(i.q)});
}
ready.then(d=>{if(!d)return;render();
 // The server builds the grouped, priority-ordered message of all open questions.
 $('all').onclick=async()=>{try{const r=await Api.get(`/projects/${data.id}/questions`);r.copyText?copy(r.copyText):toast('No open questions to copy')}catch(e){toast(e.message)}}});
