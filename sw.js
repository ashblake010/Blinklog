const VERSION='logus-v7';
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
    await Promise.all(keys.filter(k=>(k.startsWith('logus-v')||k.startsWith('blinklog-v'))&&k!==VERSION).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;

  if(request.mode==='navigate'){
    event.respondWith((async()=>{
      const cache=await caches.open(VERSION);
      try{
        const response=await fetch(request);
        if(response.ok)cache.put('./index.html',response.clone());
        return response;
      }catch(error){
        return (await cache.match(request))||(await cache.match('./index.html'))||
          new Response('Offline — reconnect and reload Logus.',{status:503,headers:{'Content-Type':'text/plain'}});
      }
    })());
    return;
  }

  event.respondWith((async()=>{
    const cache=await caches.open(VERSION);
    const cached=await cache.match(request,{ignoreSearch:true});
    if(cached)return cached;
    try{
      const response=await fetch(request);
      if(response.ok&&/\.(html|css|js|svg|json)$/.test(url.pathname))cache.put(request,response.clone());
      return response;
    }catch(error){
      return new Response('Offline — reconnect and reload Logus.',{status:503,headers:{'Content-Type':'text/plain'}});
    }
  })());
});

self.addEventListener('periodicsync',event=>{
  if(event.tag==='daily-reminder')event.waitUntil(remind());
});

self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    if(windows.length)return windows[0].focus();
    return self.clients.openWindow('./index.html');
  })());
});

async function remind(){
  const cache=await caches.open('blinklog-settings');
  const response=await cache.match(SETTINGS);
  if(!response)return;
  const settings=await response.json();
  if(!settings.on||!settings.time)return;
  const d=new Date(),[h,m]=settings.time.split(':').map(Number),[eh,em]=(settings.until||'22:00').split(':').map(Number);
  const now=d.getHours()*60+d.getMinutes(),start=h*60+m,end=eh*60+em;
  if(now<start||now>end||Date.now()-(Number(settings.last)||0)<55*60*1000)return;
  settings.last=Date.now();
  await cache.put(SETTINGS,new Response(JSON.stringify(settings),{headers:{'Content-Type':'application/json'}}));
  await self.registration.showNotification('Time for a Logus moment 🌼',{
    body:'Capture a tiny memory when you have a moment.',
    icon:'icon.svg',tag:'logus-reminder',renotify:false
  });
}
