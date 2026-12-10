const VERSION='logus-v6';
const FILES=['./','./index.html','./manifest.json','./icon.svg'];
const SETTINGS='./settings.json';
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(VERSION);
    await cache.addAll(FILES);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith('blinklog-v')||k.startsWith('logus-v')).filter(k=>k!==VERSION).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin) return;
  event.respondWith((async()=>{
    const cache=await caches.open(VERSION);
    const cached=await cache.match(event.request,{ignoreSearch:true});
    if(cached) return cached;
    try{
      const response=await fetch(event.request);
      if(response.ok && (url.pathname.endsWith('.html')||url.pathname.endsWith('.css')||url.pathname.endsWith('.js')||url.pathname.endsWith('.svg')||url.pathname.endsWith('.json'))){
        cache.put(event.request,response.clone());
      }
      return response;
    }catch(error){
      return new Response('Offline — reconnect and reload Logus.',{status:503,headers:{'Content-Type':'text/plain'}});
    }
  })());
});
self.addEventListener('periodicsync',event=>{if(event.tag==='daily-reminder')event.waitUntil(remind())});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil(self.clients.matchAll({type:'window'}).then(w=>w.length?w[0].focus():self.clients.openWindow('./index.html')));
});
async function remind(){
  const cache=await caches.open('blinklog-settings');
  const response=await cache.match(SETTINGS);
  if(!response)return;
  const s=await response.json();
  if(!s.on||!s.time)return;
  const d=new Date(),[h,m]=s.time.split(':').map(Number),[uh,um]=(s.until||'22:00').split(':').map(Number);
  const now=d.getHours()*60+d.getMinutes();
  if(now<h*60+m||now>uh*60+um||Date.now()-(+s.last||0)<55*60*1000)return;
  s.last=Date.now();
  await cache.put(SETTINGS,new Response(JSON.stringify(s),{headers:{'Content-Type':'application/json'}}));
  await self.registration.showNotification('Time for a Logus moment 🌼',{body:'Capture a tiny 2-second memory.',icon:'icon.svg',tag:'hourly',renotify:true});
}
