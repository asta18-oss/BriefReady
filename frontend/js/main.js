function toast(msg){const t=document.createElement('div');t.className='toast';t.role='status';t.textContent=msg;document.body.append(t);setTimeout(()=>t.remove(),3000)}
const menu=document.querySelector('.menu'),links=document.querySelector('.links');
if(menu){
  const toggle=o=>{links.classList.toggle('open',o);menu.setAttribute('aria-expanded',o)};
  menu.onclick=()=>toggle(!links.classList.contains('open'));
  links.onclick=e=>{if(e.target.tagName==='A')toggle(false)};
  addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)});
}
// Drifting requirement sheets: confirmed, unclear and missing.
(()=>{const b=document.createElement('div');b.className='bg';b.setAttribute('aria-hidden','true');
b.innerHTML='<span class="glow"></span><span class="glow"></span>'+Array.from({length:12},(_,n)=>`<i style="left:${(n*8.3+3)%96}%;animation-duration:${18+(n*7)%15}s;animation-delay:-${(n*11)%29}s;scale:${.6+(n%4)*.18}">${'✓?!'[n%3]}</i>`).join('');
document.body.append(b)})();
