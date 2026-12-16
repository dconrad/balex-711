import { writeFileSync, readdirSync } from "node:fs";
const files = [
  "./",
  "./stores.geojson",
  "./192.png",
  "./512.png",
  "./180.png",
  "./manifest.webmanifest",
  ...readdirSync("dist/assets").map((f) => "./assets/" + f),
];
writeFileSync(
  "dist/sw.js",
  `
const prefix='balex-'+self.registration.scope
const key=prefix+'-${Date.now()}'
self.addEventListener('install',event=>event.waitUntil(caches.open(key).then(cache=>cache.addAll(${JSON.stringify(files)}))))
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix+'-')&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim())))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method==='GET'&&req.url.startsWith(self.registration.scope))
 event.respondWith(caches.open(key).then(cache=>cache.match(req.mode==='navigate'?self.registration.scope:req,{ignoreVary:true})).then(hit=>hit||fetch(req)))
})
`,
);
