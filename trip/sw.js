// Europe Trip: offline support. App shell and map tiles are cached; the plan itself is kept in localStorage by the page.
const SHELL='trip-shell-v4',TILES='trip-tiles';
const CORE=['./','index.html','manifest.webmanifest','icon-180.png','icon-512.png',
 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css','https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(SHELL).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('trip-shell-')&&k!==SHELL).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.hostname.endsWith('supabase.co')||u.hostname.startsWith('nominatim')||u.hostname.includes('photon')||u.hostname.includes('open-meteo')||u.hostname.includes('er-api'))return;
  if(u.hostname.endsWith('basemaps.cartocdn.com')){
    // same tile from any subdomain shares one cache entry
    const key=`https://a.basemaps.cartocdn.com${u.pathname}`;
    e.respondWith(caches.open(TILES).then(async c=>{const hit=await c.match(key);if(hit)return hit;
      try{const r=await fetch(e.request);if(r.ok)c.put(key,r.clone());return r}catch(err){return new Response('',{status:504})}}));return}
  if(e.request.mode==='navigate'){
    // open instantly from the saved copy; refresh it in the background when there is a connection
    const net=fetch(e.request,{cache:'no-cache'}).then(async r=>{if(r.ok){const c=await caches.open(SHELL),old=await c.match('index.html'),txt=await r.clone().text();
      if(!old||(await old.text())!==txt){await c.put('index.html',new Response(txt,{headers:{'Content-Type':'text/html; charset=utf-8'}}));if(old){const cl=await self.clients.matchAll({type:'window'});cl.forEach(x=>x.postMessage('updated'))}}}return r});
    e.respondWith(caches.match('index.html').then(hit=>{if(hit){e.waitUntil(net.catch(()=>{}));return hit}return net.catch(()=>new Response('Offline and not saved yet. Open the app once with internet.',{status:503,headers:{'Content-Type':'text/plain'}}))}));return}
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(r.ok&&(u.origin===location.origin||u.hostname.endsWith('cdnjs.cloudflare.com')||u.hostname==='cdn.jsdelivr.net'||u.hostname.includes('fonts.g'))){const cp=r.clone();caches.open(SHELL).then(c=>c.put(e.request,cp))}return r})));
});
