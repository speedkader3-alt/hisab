/* Confidence Hisab — PC ওয়েব সার্ভিস ওয়ার্কার
 * অ্যাপ শেল ক্যাশ করে অফলাইনেও খোলে; নতুন সংস্করণ এলে পুরনো ক্যাশ মুছে যায়।
 * ডাটা (Firebase/localStorage) এই ক্যাশে থাকে না — সিঙ্ক আগের মতোই। */
const V = "hisab-pc-v1.0.27-1";
const FILES = [
  "./",
  "index.html",
  "manifest.json",
  "css/app.css",
  "js/engine.js",
  "js/billscan.js",
  "js/voice.js",
  "js/vendor/firebase-app-compat.min.js",
  "js/vendor/firebase-auth-compat.min.js",
  "js/vendor/firebase-firestore-compat.min.js",
  "js/store.js",
  "js/native.js",
  "js/qr.js",
  "js/barcode.js",
  "js/xlsx.js",
  "js/app.js",
  "js/screens-core.js",
  "js/screens-new.js",
  "img/logo.png",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "icon-180.png",
  "favicon-32.png",
  "favicon-16.png"
];
const FB = [
  "https://cdnjs.cloudflare.com/ajax/libs/firebase/11.9.0/firebase-app-compat.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/firebase/11.9.0/firebase-auth-compat.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/firebase/11.9.0/firebase-firestore-compat.min.js"
];
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(V).then(async (c) => {
      await c.addAll(FILES);
      await Promise.all(FB.map((u) => fetch(u, { mode: "no-cors" }).then((r) => c.put(u, r)).catch(() => {})));
    }).then(() => self.skipWaiting())
  );
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  if (FB.includes(r.url)) {
    e.respondWith(caches.match(r.url).then((m) => m || fetch(r)));
    return;
  }
  if (new URL(r.url).origin !== location.origin) return;
  const net = fetch(r).then((res) => {
    if (res && res.ok) {
      const cp = res.clone();
      caches.open(V).then((c) => c.put(r, cp));
    }
    return res;
  });
  const wait = new Promise((res) => setTimeout(() => res(null), 3000));
  e.respondWith(
    Promise.race([net, wait])
      .then((res) => res || caches.match(r, { ignoreSearch: true }).then((m) => m || net))
      .catch(() => caches.match(r, { ignoreSearch: true }).then((m) => m || caches.match("index.html")))
  );
});
