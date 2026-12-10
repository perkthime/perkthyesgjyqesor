/* Service worker i "Vlerësimi formativ".
   Ruan vetëm guaskën e faqes dhe bibliotekat publike (CDN), që faqja të hapet shpejt dhe të ngarkohet edhe pa internet.
   NUK ruan asnjë të dhënë të nxënësve, notave, materialeve apo hyrjes: kërkesat drejt Supabase kalojnë gjithmonë direkt në rrjet. */
const V = "vf-pwa-v1";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"];
const LIB = /^(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("vf-pwa-") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const keep = res => res && (res.ok || res.type === "opaque");
async function swr(req) {            /* nga cache menjëherë, rifreskohet në prapavijë */
  const c = await caches.open(V), hit = await c.match(req);
  const net = fetch(req).then(r => { if (keep(r)) c.put(req, r.clone()); return r }).catch(() => null);
  return hit || (await net) || Response.error();
}
async function nav(req) {            /* faqja: rrjeti e para (merr versionin e ri), cache vetëm kur s'ka internet */
  const c = await caches.open(V);
  try {
    const r = await Promise.race([fetch(req), new Promise((_, j) => setTimeout(() => j(new Error("timeout")), 5000))]);
    if (r.ok) c.put("index.html", r.clone());
    return r;
  } catch (e) {
    return (await c.match("index.html")) || (await c.match("./")) || Response.error();
  }
}
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    if (r.mode === "navigate") return e.respondWith(nav(r));
    if (SHELL.some(p => u.pathname.endsWith(p.replace("./", "")) && p !== "./")) return e.respondWith(swr(r));
    return;
  }
  if (LIB.test(u.hostname)) return e.respondWith(swr(r));
  /* gjithçka tjetër (Supabase, API, skedarë të nxënësve) → rrjeti, pa cache */
});
