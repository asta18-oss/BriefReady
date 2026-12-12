(()=>{const $=id=>document.getElementById(id),e=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
let doomed,seq=0,timer;
async function render(){const my=++seq;
 const qs=new URLSearchParams({q:$('q').value.trim(),status:$('filter').value,sort:$('sort').value});
 let l;try{l=(await Api.get('/projects?'+qs)).projects}catch(err){return toast(err.message)}
 if(my!==seq)return; // a newer search is already running
 $('cards').innerHTML=l.map(p=>`<div class="req" data-id="${p.id}"><b>${e(p.name)}</b><p class="mut">${new Date(p.createdAt).toLocaleDateString()}. Analysis complete.</p><p>${p.confirmed} confirmed, ${p.pending} pending</p><p>Brief: ${p.briefSaved?'saved':'draft'}</p><div class="row"><button class="btn" data-a="open">Open</button><button class="btn ghost" data-a="del">Delete</button></div></div>`).join('')||'<p class="warn">No projects to show. Start an analysis, load samples or change the filters.</p>'}
$('cards').onclick=v=>{const b=v.target.closest('[data-a]');if(!b)return;const id=b.closest('[data-id]').dataset.id;
 if(b.dataset.a==='open'){Store.set('current',id);location.href='results.html'}else{doomed=id;$('confirm').showModal()}};
$('yes').onclick=async()=>{try{await Api.del('/projects/'+doomed);if(Store.get('current')===doomed)Store.remove('current');await render();toast('Project deleted')}catch(err){toast(err.message)}};
$('q').oninput=()=>{clearTimeout(timer);timer=setTimeout(render,250)};
['filter','sort'].forEach(i=>$(i).oninput=render);
$('view').onclick=()=>{const list=$('cards').classList.toggle('list');$('view').textContent=list?'Grid view':'List view'};
$('seed').onclick=async()=>{try{const r=await Api.post('/projects/seed');await render();toast(r.added?'Sample projects added':'Samples already added')}catch(err){toast(err.message)}};
render();})();
