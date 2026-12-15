const V='roots-v3', IMG='roots-img-v1';
const SHELL=['./','index.html','pages.json','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys()) if(k!==V&&k!==IMG) await caches.delete(k);
  await self.clients.claim();
})()));
// Download any photos not yet saved, a few at a time. The page asks for this on every launch,
// so an interrupted download simply resumes next time.
let filling=null;
async function fill(){
  const r=await caches.match('pages.json',{ignoreSearch:true}); if(!r) return;
  const pages=await r.json(), c=await caches.open(IMG), todo=[];
  for(const p of pages) if(p.i && !(await c.match(p.i))) todo.push(p.i);
  for(let k=0;k<todo.length;k+=6) await Promise.all(todo.slice(k,k+6).map(u=>fetch(u).then(r=>r.ok&&c.put(u,r)).catch(()=>{})));
}
self.addEventListener('message',e=>{if(e.data==='fill'){filling=filling||fill().finally(()=>{filling=null});e.waitUntil(filling)}});
function netFirst(e){
  const net=fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();e.waitUntil(caches.open(V).then(c=>c.put(e.request,cp)))}return r});
  e.waitUntil(net.catch(()=>{}));
  const slow=new Promise((_,rej)=>setTimeout(rej,4000));
  return Promise.race([net.then(r=>r.ok?r:Promise.reject()),slow])
    .catch(async()=>(await caches.match(e.request,{ignoreSearch:true}))||net);
}
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  const u=new URL(e.request.url);
  if(u.origin===location.origin&&(e.request.mode==='navigate'||u.pathname.endsWith('/')||u.pathname.endsWith('.html')||u.pathname.endsWith('pages.json'))){e.respondWith(netFirst(e));return}
  e.respondWith(caches.match(e.request,{ignoreSearch:u.origin===location.origin}).then(m=>m||fetch(e.request).then(r=>{
    if(r.ok||r.type==='opaque'){const cp=r.clone();e.waitUntil(caches.open(u.pathname.includes('/img/')?IMG:V).then(c=>c.put(e.request,cp)))}return r})));
});
