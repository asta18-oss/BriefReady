(()=>{const $=id=>document.getElementById(id),u=Store.get('user');if(!u)return;
if($('pf')){
 const fill=u=>{$('name').value=u.name;$('email').value=u.email;$('type').value=u.accountType||'Freelancer';$('joined').textContent=new Date(u.joinedAt).toLocaleDateString()};
 fill(u);Api.get('/users/me').then(r=>{Store.set('user',r.user);fill(r.user)}).catch(()=>{});
 $('pf').onsubmit=async v=>{v.preventDefault();
  try{const r=await Api.put('/users/me',{name:$('name').value.trim()||u.name,email:$('email').value.trim()||u.email,accountType:$('type').value});
   Store.set('user',r.user);toast('Profile saved');setTimeout(()=>location.reload(),800)}
  catch(e){toast(e.details?Object.values(e.details)[0]:e.message)}};
 $('pw').onsubmit=async v=>{v.preventDefault();const a=$('p1').value;if(a.length<8||a!==$('p2').value)return toast('Use 8 or more characters and make both match');
  try{const r=await Api.put('/users/me/password',{newPassword:a});Store.set('token',r.token);Store.set('user',r.user);v.target.reset();toast('Password changed')}
  catch(e){toast(e.message)}}}
else{const p=Store.get('prefs')||{};
 ['calm','quiet'].forEach(k=>{$(k).checked=!!p[k];$(k).onchange=async()=>{p[k]=$(k).checked;
  try{await Api.put('/users/me/prefs',{[k]:p[k]});Store.set('prefs',p);location.reload()}catch(e){$(k).checked=!p[k];p[k]=$(k).checked;toast(e.message)}}});
 $('reset').onclick=()=>$('confirm').showModal();
 $('yes').onclick=async v=>{v.preventDefault();
  try{await Api.del('/users/me/data');Session.clear();['draft','remember'].forEach(Store.remove);location.href='index.html'}
  catch(e){$('confirm').close();toast(e.message)}}}
})();
