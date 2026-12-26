const CACHE = "family-dashboard-shell-v15";
const BASE = self.registration.scope;
const SHELL = ["./","./index.html","./styles.css?v=12","./app.js?v=11","./database.js?v=12","./weather.js?v=11","./config.js","./favicon.png?v=12","./favicon-dark.png?v=12","./manifest.webmanifest","./icons/icon-192.png?v=11","./icons/icon-512.png?v=11","./icons/apple-touch-icon.png?v=11"];
const urls = new Set(SHELL.map(path=>new URL(path,BASE).href));
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("family-dashboard-shell-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET")return;
  const url=new URL(req.url);
  if(!url.href.startsWith(BASE))return;
  if(req.mode==="navigate"){
    event.respondWith(fetch(req).catch(()=>caches.match(new URL("index.html",BASE).href)));
    return;
  }
  if(!urls.has(url.href))return;
  // Network first so updated configurations and application files take effect.
  event.respondWith((async()=>{
    try{
      const response=await fetch(req);
      if(response.ok){const cache=await caches.open(CACHE);await cache.put(req,response.clone());}
      return response;
    }catch{ return await caches.match(req)||Response.error(); }
  })());
});
