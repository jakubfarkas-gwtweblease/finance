'use strict';
const KEY='finance-'+self.registration.scope+'-';
const VERSION='1.3.0',CACHE=KEY+VERSION;
const FILES=['./','./style.css','./glass.css','./Inter-400Regular.woff','./Inter-700Bold.woff','./studio.js','./core.js','./backup.js','./icons.js','./ui.js','./apple.png','./apple-touch-icon.png','./icon.png','./visual.js','./journal.js','./app.webmanifest'];
const url=f=>new URL(f,self.registration.scope).href;
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 await Promise.all(FILES.map(async f=>{
  const r=await fetch(url(f),{cache:'reload'});
  if(!r.ok||r.redirected||(f.endsWith('.js')&&!(r.headers.get('Content-Type')||'').includes('javascript')))throw Error('Asset not available');
  await c.put(url(f),r)
 }));
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(let k of await caches.keys())if(k.startsWith(KEY)&&k!==CACHE)await caches.delete(k);
 await self.clients.claim()
})()));
self.addEventListener('message',e=>{if(e.data==='activate')self.skipWaiting()});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const u=new URL(e.request.url);u.search='';u.hash='';
 let key=u.href===url('./index.html')?url('./'):u.href;
 if(!FILES.some(f=>url(f)===key))return;
 e.respondWith(caches.open(CACHE).then(async c=>(await c.match(key))||fetch(e.request)))
});
