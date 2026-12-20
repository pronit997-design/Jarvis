const CACHE='jarvis-static-v7';
const URLS=['./','./index.html','./assistant.js','./icon-192.png','./icon-512.png','./jarvis-logo.svg?v=jarvis-reactor-2','./manifest.webmanifest','./mini-ronit-avatar.webp.b64'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(URLS))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(x=>x.startsWith('jarvis-static-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!URLS.some(u=>new URL(u,self.registration.scope).href===e.request.url))return;
 e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));
});
