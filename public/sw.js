/* Aurora — service worker mínimo: guarda só o casco do app (nunca dados, nunca /api, nunca Supabase).
 * HTML: rede primeiro (sempre a versão nova do deploy); sem rede, mostra a página offline. */
const CACHE = "aurora-shell-v3";
const OFFLINE = "/offline.html";
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, "/icon-192.png"])).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;
  if (r.mode === "navigate") e.respondWith(fetch(r).catch(() => caches.match(OFFLINE)));
});

/* Notificações: recebe push do servidor (quando existir) e abre o app ao tocar no aviso. */
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { titulo: "Aurora", corpo: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.titulo || "Aurora", { body: d.corpo || "", icon: "/icon-192.png", badge: "/icon-192.png", tag: d.tag, data: { tela: d.tela || "avisos" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const tela = (e.notification.data && e.notification.data.tela) || "avisos";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => {
    for (const c of l) { if ("focus" in c) { c.postMessage({ tipo: "abrir", tela }); return c.focus(); } }
    return self.clients.openWindow("/");
  }));
});
