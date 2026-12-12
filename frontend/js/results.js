const $=id=>document.getElementById(id);
let data=null;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const NAME={c:'Confirmed',u:'Unclear',m:'Missing'},TAG={c:'ok',u:'un',m:'mi'};
let filter='all';const open=new Set();
function original(){
 let html='',at=0;
 data.items.filter(i=>i.ev).map(i=>({i,p:data.text.indexOf(i.ev)})).sort((a,b)=>a.p-b.p).forEach(({i,p})=>{
  if(p<at)return;html+=esc(data.text.slice(at,p))+`<mark class="${i.s}">${esc(i.ev)}</mark>`;at=p+i.ev.length});
 $('orig').innerHTML=html+esc(data.text.slice(at));
}
function summary(){
 const n=s=>data.items.filter(i=>i.s===s).length,r=data.items.filter(i=>i.review).length+data.conflicts.length;
 $('sum').innerHTML=[['Confirmed',n('c')],['Unclear',n('u')],['Missing',n('m')],['Needs review',r]].map(([l,v])=>`<div><b>${v}</b>${l}</div>`).join('');
}
// Saves a change to one item. Returns false (and shows why) if the server refused it.
async function persist(i,changes,msg){
 try{await patchItem(data,i,changes);if(msg)toast(msg);return true}
 catch(e){toast(e.message);return false}
}
function list(){
 const q=$('search').value.toLowerCase();
 const shown=data.items.map((i,n)=>[i,n]).filter(([i])=>(filter==='all'||i.s===filter)&&[i.t,i.cat,i.d,i.ev,i.q].join(' ').toLowerCase().includes(q));
 $('list').innerHTML=shown.map(([i,n])=>`<details class="req ${i.s}" data-n="${n}" ${open.has(n)?'open':''}><summary>${esc(i.t)}<span class="tag ${TAG[i.s]}">${NAME[i.s]}</span></summary><div>
 <p class="mut">${esc(i.cat)}</p>${i.ev?`<p>Source phrase: “${esc(i.ev)}”</p>`:'<p>Not stated in the request.</p>'}
 ${i.why?`<p>${esc(i.why)}</p>`:''}${i.need?`<p>Decision needed: ${esc(i.need)}</p>`:''}
 ${i.s==='m'?'<p><b>To be confirmed</b></p>':`<label>Description<textarea>${esc(i.d)}</textarea></label>`}
 ${i.q?`<p>Suggested question: ${esc(i.q)}</p><div class="row"><button class="btn ghost" data-a="Accepted" aria-pressed="${i.decision==='Accepted'}">${i.decision==='Accepted'?'✓ Accepted':'Accept question'}</button><button class="btn ghost" data-a="Rejected">${i.decision==='Rejected'?'✓ Rejected':'Reject'}</button></div>`:''}
 <label class="check"><input type="checkbox" style="width:auto" ${i.review?'checked':''}>Mark for review</label></div></details>`).join('')||'<p class="warn">No items match. Try another search or filter.</p>';
 $('list').querySelectorAll('details').forEach(d=>{const n=+d.dataset.n,i=data.items[n];
  d.ontoggle=()=>d.open?open.add(n):open.delete(n);
  const t=d.querySelector('textarea');if(t)t.onchange=async()=>{if(await persist(i,{d:t.value},'Description saved'))t.value=i.d};
  d.querySelector('[type=checkbox]').onchange=async e=>{const on=e.target.checked;if(await persist(i,{review:on}))summary();else e.target.checked=!on};
  d.querySelectorAll('[data-a]').forEach(b=>b.onclick=async()=>{const dec=b.dataset.a;if(await persist(i,{decision:dec},'Question '+dec.toLowerCase()))list()});
 });
}
loadCurrent().then(d=>{
 data=d;if(!data)return;
 document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filter=b.dataset.f;document.querySelectorAll('[data-f]').forEach(x=>x.setAttribute('aria-pressed',x===b));list()});
 $('search').oninput=list;
 $('conflicts').innerHTML=data.conflicts.map(c=>`<div class="warn"><b>Possible conflict: “${esc(c.a)}” and “${esc(c.b)}”</b><p>${esc(c.r)} A person needs to confirm which applies.</p></div>`).join('')||'<p class="mut">The analysis found no conflict. Please still read the request yourself.</p>';
 original();summary();list();
});
