const $=id=>document.getElementById(id);
document.querySelectorAll('[data-show]').forEach(b=>b.onclick=()=>{const i=$(b.dataset.show),hidden=i.type==='password';i.type=hidden?'text':'password';b.textContent=hidden?'Hide password':'Show password'});
document.querySelectorAll('[data-info]').forEach(b=>b.onclick=e=>{e.preventDefault();$('dlgText').textContent=b.dataset.info;$('dlg').showModal()});
function check(id,ok,msg){const el=$(id);el.setAttribute('aria-invalid',!ok);$(id+'E').textContent=ok?'':msg;return ok}
function enter(res){Store.set('token',res.token);Store.set('user',res.user);Store.set('prefs',res.user.prefs);toast('Success. Opening your workspace…');setTimeout(()=>location.href='dashboard.html',900)}
// Show an API error on the matching field, or as a toast when it isn't about a field.
function fail(err,fallbackField){
  const d=err.details||{};let shown=false;
  for(const k in d)if($(k+'E')){check(k,false,d[k]);shown=true}
  if(!shown){if(err.status>=400&&err.status<500&&fallbackField)check(fallbackField,false,err.message);else toast(err.message)}
  const bad=document.querySelector('[aria-invalid=true]');if(bad)bad.focus();
}
const pw=$('password');
if($('meter'))pw.oninput=()=>{const v=pw.value,n=[v.length>=8,/[a-z]/.test(v)&&/[A-Z]/.test(v),/\d/.test(v),/[^A-Za-z0-9]/.test(v)].filter(Boolean).length;$('meter').value=n;$('strength').textContent=v?['Very weak','Weak','Fair','Good','Strong'][n]:''};
const emailOk=()=>check('email',/^\S+@\S+\.\S+$/.test($('email').value.trim()),'Enter an email like name@example.com.');
const signup=$('signup'),login=$('login');
async function submit(form,fn,field){
  const btn=form.querySelector('button.btn:not(.ghost)');if(btn)btn.disabled=true;
  try{enter(await fn())}catch(err){fail(err,field)}finally{if(btn)btn.disabled=false}
}
if(signup)signup.onsubmit=e=>{e.preventDefault();
  const r=[check('name',$('name').value.trim().length>1,'Enter your full name.'),emailOk(),check('password',pw.value.length>=8,'Use at least 8 characters.'),check('confirm',$('confirm').value&&$('confirm').value===pw.value,'Passwords don’t match.'),check('terms',$('terms').checked,'Accept the terms to continue.')];
  if(r.every(Boolean))submit(signup,()=>Api.post('/auth/signup',{name:$('name').value.trim(),email:$('email').value.trim(),password:pw.value}),'email');
  else signup.querySelector('[aria-invalid=true]').focus()};
if(login){
  $('email').value=Store.get('remember')||'';$('remember').checked=!!$('email').value;
  login.onsubmit=e=>{e.preventDefault();
    const r=[emailOk(),check('password',pw.value.length>0,'Enter your password.')];
    if(!r.every(Boolean))return;
    const email=$('email').value.trim();$('remember').checked?Store.set('remember',email):Store.remove('remember');
    submit(login,()=>Api.post('/auth/login',{email,password:pw.value}),'password')};
  $('demo').onclick=async()=>{$('demo').disabled=true;try{enter(await Api.post('/auth/demo'))}catch(err){toast(err.message)}finally{$('demo').disabled=false}};
}
