// sliding-puzzle service worker. Cache version tied to asset version in
// index.html (?v=20261223-sp01); bump both together on CSS/JS changes.
const CACHE = "sliding-puzzle-20261223-sp01";
const SHELL = [
  "./","./index.html","./manifest.webmanifest",
  "./src/styles/tokens.css?v=20261223-sp01",
  "./src/styles/app.css?v=20261223-sp01",
  "./src/app.js?v=20261223-sp01",
  "./src/pwa.js","./src/engine.js",
  "./favicon.ico","./favicon-32.png","./apple-touch-icon.png",
  "./icon-192.png","./icon-512.png","./maskable-512.png"
];
self.addEventListener("install",(e)=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",(e)=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",(e)=>{
  const {request}=e; if(request.method!=="GET")return;
  if(request.mode==="navigate"){
    e.respondWith(fetch(request).then(res=>{const c=res.clone();caches.open(CACHE).then(cache=>cache.put("./index.html",c));return res}).catch(()=>caches.match("./index.html")));
    return;
  }
  e.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(res=>{
    if(res&&(res.ok||res.type==="opaque")){const c=res.clone();caches.open(CACHE).then(cache=>cache.put(request,c))}
    return res;
  })));
});
