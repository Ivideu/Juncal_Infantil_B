/* Avisos push en la PWA (Firebase Cloud Messaging). FCM muestra solo la notificación; aquí se gestiona el toque. */
try{importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js","https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js");
  firebase.initializeApp({apiKey:"AIzaSyDXqBUkie30z_Cmyj__ayhzGYyYxZMrB3Q",projectId:"juncal-f0b64",messagingSenderId:"511933624372",appId:"1:511933624372:web:9b832e6103f4465e0f5a61"});
  firebase.messaging();}catch(e){}
self.addEventListener("notificationclick",e=>{e.notification.close();
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{for(const c of l){if(c.url.includes("app.html")&&"focus"in c)return c.focus()}return self.clients.openWindow("./app.html")}))});
/* Service worker de la app (PWA). Los datos siempre se piden a la red; la caché solo sirve de apoyo si no hay conexión. */
const V = "juncal-app-v3";
const BASE = ["./app.html", "./Images/icon-192.png", "./Images/escudo.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(BASE)).catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;   // Firebase, Maps, fuentes… pasan directos
  e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => caches.match(r).then(m => m || (r.mode === "navigate" ? caches.match("./app.html") : Response.error()))));
});
