const $=id=>document.getElementById(id);
let data=null;
// Resolves with the current project (loaded from the API), or null after redirecting away.
const ready=loadCurrent().then(p=>data=p);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const copy=t=>navigator.clipboard.writeText(t).then(()=>toast('Copied'),()=>toast('Copy failed. Select the text and copy it manually.'));
