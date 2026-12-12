(()=>{const u=Store.get('user');if(!u)return;
const $=id=>document.getElementById(id),e=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
$('hi').textContent=`Welcome back, ${u.name.split(' ')[0]}!`;
Api.get('/dashboard').then(({stats:s,recent,activity})=>{
$('sum').innerHTML=[['Total analyses',s.totalAnalyses],['Briefs saved',s.briefsSaved],['Pending clarifications',s.pendingClarifications],['Saved projects',s.savedProjects]].map(([t,v])=>`<div><b>${v}</b>${t}</div>`).join('');
$('recent').innerHTML=recent.map(p=>`<div class="req"><b>${e(p.name)}</b> <span class="tag ${p.briefSaved?'ok':'un'}">${p.status}</span><p class="mut">${p.pending} open questions</p></div>`).join('')||'<div class="warn"><b>No projects yet.</b><p>Paste your first client request to start.</p><a class="btn" href="analysis.html">New analysis</a></div>';
$('log').innerHTML=activity.map(x=>`<li>${e(x.text)}, ${new Date(x.at).toLocaleString()}</li>`).join('')||'<li>No activity yet.</li>';
}).catch(err=>{toast(err.message);$('log').innerHTML='<li>No activity yet.</li>'});
})();
