(()=>{const u=Store.get('user');if(!u||!Store.get('token')){Session.clear();location.replace('login.html');return}
const pref=Store.get('prefs')||{},here=location.pathname.split('/').pop().replace('.html','');
const nav=[['dashboard','Overview'],['analysis','New analysis'],['projects','My projects'],['results','Requirements review'],['questions','Clarification questions'],['brief','Project brief'],['checklist','Deliverables checklist'],['profile','Profile'],['settings','Settings']];
const e=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
document.querySelector('header.nav')?.remove();
document.body.className='app'+(pref.collapsed?' closed':'')+(pref.calm?' calm':'');
const notesOf=log=>pref.quiet?[]:(log||[]).map(l=>l.text);
const notesHtml=n=>n.map(t=>`<p>${e(t)}</p>`).join('')||'<p>Nothing new.</p>';
const notes=notesOf(Store.get('log'));
document.body.insertAdjacentHTML('afterbegin',`<aside class="rail" id="rail"><a class="logo" href="dashboard.html">BriefReady</a><nav>${nav.map(([f,n])=>`<a href="${f}.html" ${f===here?'aria-current="page"':''}>${n}</a>`).join('')}</nav></aside>
<div class="top"><button class="btn ghost" id="side" aria-controls="rail">Menu</button><b>${(nav.find(n=>n[0]===here)||[,''])[1]}</b><span class="grow"></span><details class="drop"><summary>Notifications (${notes.length})</summary><div>${notesHtml(notes)}</div></details><details class="drop"><summary aria-label="Account menu"><span class="av">${e(u.name[0].toUpperCase())}</span></summary><div><p>${e(u.name)}</p><p><a href="profile.html">Profile</a></p><button class="link" id="logout">Log out</button></div></details></div>`);
document.getElementById('side').onclick=()=>{if(innerWidth>850){pref.collapsed=document.body.classList.toggle('closed');Store.set('prefs',pref);Api.put('/users/me/prefs',{collapsed:!!pref.collapsed}).catch(()=>{})}else document.body.classList.toggle('drawer')};
addEventListener('keydown',v=>{if(v.key==='Escape'){document.body.classList.remove('drawer');document.querySelectorAll('.drop').forEach(d=>d.open=false)}});
addEventListener('click',v=>{if(!v.target.closest('.rail,#side'))document.body.classList.remove('drawer');document.querySelectorAll('.drop').forEach(d=>{if(!d.contains(v.target))d.open=false})});
document.getElementById('logout').onclick=()=>{Api.post('/auth/logout').catch(()=>{});Session.clear();location.href='index.html'};
// Refresh the account and notifications from the server.
const drops=document.querySelectorAll('.drop');
Api.get('/auth/me').then(r=>{Store.set('user',r.user);Store.set('prefs',r.user.prefs);
  drops[1].querySelector('.av').textContent=r.user.name[0].toUpperCase();drops[1].querySelector('p').textContent=r.user.name}).catch(()=>{});
Api.get('/activity').then(r=>{Store.set('log',r.activity);const n=notesOf(r.activity);
  drops[0].querySelector('summary').textContent=`Notifications (${n.length})`;drops[0].querySelector('div').innerHTML=notesHtml(n)}).catch(()=>{});
})();
