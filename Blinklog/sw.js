const C='blinklog-v4',F=['./','./index.html','./manifest.json','./icon.svg'],SK='./settings.json';
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('blinklog-v')&&x!==C).map(x=>caches.delete(x))))));
self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request))));
self.addEventListener('periodicsync',e=>{if(e.tag==='daily-reminder')e.waitUntil(remind())});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window'}).then(w=>w.length?w[0].focus():clients.openWindow('./index.html')))});
async function remind(){
  const c=await caches.open('blinklog-settings'),r=await c.match(SK);if(!r)return;
  const s=await r.json();if(!s.on||!s.time)return;
  const d=new Date(),[h,m]=s.time.split(':').map(Number),[uh,um]=(s.until||'22:00').split(':').map(Number),x=d.getHours()*60+d.getMinutes();
  if(x<h*60+m||x>uh*60+um||Date.now()-(+s.last||0)<55*60*1000)return;
  s.last=Date.now();await c.put(SK,new Response(JSON.stringify(s),{headers:{'Content-Type':'application/json'}}));
  await self.registration.showNotification('Time to record a clip',{body:'Blinklog: capture 2 seconds of this hour.',icon:'icon.svg',tag:'hourly',renotify:true});
}
