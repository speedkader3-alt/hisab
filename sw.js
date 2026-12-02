const V="hisab-v2";
const FILES=["./","index.html","manifest.json","icon-192.png","icon-512.png","icon-maskable-512.png"];
const FB=["https://cdnjs.cloudflare.com/ajax/libs/firebase/11.9.0/firebase-app-compat.min.js","https://cdnjs.cloudflare.com/ajax/libs/firebase/11.9.0/firebase-auth-compat.min.js","https://cdnjs.cloudflare.com/ajax/libs/firebase/11.9.0/firebase-firestore-compat.min.js"];
self.addEventListener("install",e=>{
  e.waitUntil(caches.open(V).then(async c=>{
    await c.addAll(FILES);
    await Promise.all(FB.map(u=>fetch(u,{mode:"no-cors"}).then(r=>c.put(u,r)).catch(()=>{})));
  }).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET")return;
  if(FB.includes(r.url)){e.respondWith(caches.match(r.url).then(m=>m||fetch(r)));return;}
  if(new URL(r.url).origin!==location.origin)return;
  const net=fetch(r).then(res=>{if(res&&res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp));}return res;});
  const wait=new Promise(res=>setTimeout(()=>res(null),3000));
  e.respondWith(Promise.race([net,wait])
    .then(res=>res||caches.match(r,{ignoreSearch:true}).then(m=>m||net))
    .catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match("index.html"))));
});
