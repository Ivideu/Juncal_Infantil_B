/* Service worker de la app (PWA). Los datos siempre se piden a la red; la caché solo sirve de apoyo si no hay conexión. */
const V = "juncal-app-v1";
const BASE = ["./app.html", "./Images/icon-192.png", "./Images/escudo.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(BASE)).catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;   // Firebase, Maps, fuentes… pasan directos
  e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => caches.match(r).then(m => m || (r.mode === "navigate" ? caches.match("./app.html") : Response.error()))));
});
