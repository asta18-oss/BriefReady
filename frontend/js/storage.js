// Data layer. All real data lives in MongoDB behind the Express API.
// localStorage only keeps light per-browser conveniences: the login token, a cached copy of the
// user (so the page shell renders instantly), the current project id, the draft and "remember me".
const Store={
  get(k){try{return JSON.parse(localStorage.getItem('br_'+k))}catch{return null}},
  set(k,v){try{localStorage.setItem('br_'+k,JSON.stringify(v))}catch{}},
  remove(k){try{localStorage.removeItem('br_'+k)}catch{}}
};
const Session={
  clear(){['token','user','current','prefs','log'].forEach(Store.remove)}
};

// Same origin by default. To point the pages at an API on another origin run, in the console:
//   localStorage.setItem('br_api','"http://localhost:5000/api"')
const API_BASE=Store.get('api')||'https://briefready-backend-7ffh.onrender.com/api';
class ApiError extends Error{constructor(status,message,details){super(message);this.status=status;this.details=details}}
const Api={
  async call(method,path,body){
    const token=Store.get('token');
    let res;
    try{
      res=await fetch(API_BASE+path,{method,
        headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},
        body:body!==undefined?JSON.stringify(body):undefined});
    }catch{throw new ApiError(0,'Can’t reach the server. Check that the backend is running.')}
    let json=null;try{json=await res.json()}catch{}
    if(!res.ok){
      if(res.status===401&&!path.startsWith('/auth/')){Session.clear();location.replace('login.html')}
      throw new ApiError(res.status,(json&&json.error)||'Something went wrong. Please try again.',json&&json.details);
    }
    return json;
  },
  get:p=>Api.call('GET',p),
  post:(p,b={})=>Api.call('POST',p,b),
  put:(p,b)=>Api.call('PUT',p,b),
  patch:(p,b)=>Api.call('PATCH',p,b),
  del:p=>Api.call('DELETE',p)
};

// The pages use short keys (t, cat, s ...). These map them to and from the API's field names.
const S2U={confirmed:'c',unclear:'u',missing:'m'};
const itemUi=i=>({id:i.id,t:i.title,cat:i.category,s:S2U[i.status],ev:i.evidence,d:i.description,why:i.reason,need:i.decisionNeeded,q:i.question,pri:i.priority,done:i.addressed,decision:i.decision,review:i.needsReview});
const ITEM_FIELD={d:'description',review:'needsReview',decision:'decision',q:'question',pri:'priority',done:'addressed'};
const projectUi=p=>({...p,items:p.items.map(itemUi),conflicts:p.conflicts.map(c=>({a:c.a,b:c.b,r:c.reason}))});

// Saves changes (in page keys) to one requirement item and refreshes it from the server's reply.
async function patchItem(project,item,changes){
  const body={};for(const k in changes)body[ITEM_FIELD[k]]=changes[k];
  const r=await Api.patch(`/projects/${project.id}/items/${item.id}`,body);
  Object.assign(item,itemUi(r.item));
  return r;
}

// Loads the project chosen on "My projects" or created by "New analysis".
async function loadCurrent(){
  const id=Store.get('current');
  if(!id){location.replace('analysis.html');return null}
  try{return projectUi((await Api.get('/projects/'+id)).project)}
  catch(e){
    if(e.status===404){Store.remove('current');location.replace('analysis.html')}
    else if(typeof toast==='function')toast(e.message);
    return null;
  }
}
