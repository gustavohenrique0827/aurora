/* Aurora — service worker mínimo: guarda só o casco do app (nunca dados, nunca /api, nunca Supabase).
 * HTML: rede primeiro (sempre a versão nova do deploy); sem rede, mostra a página offline. */
const CACHE = "aurora-shell-v2";
const OFFLINE = "/offline.html";
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, "/icon-192.png"])).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;
  if (r.mode === "navigate") e.respondWith(fetch(r).catch(() => caches.match(OFFLINE)));
});
