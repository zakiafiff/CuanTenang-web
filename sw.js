/* Service worker CuanTenang.
   Fungsi: membuat web bisa dipasang seperti aplikasi dan tetap terbuka (halaman yang
   pernah dikunjungi) walau sinyal hilang. Data harga Antam dan berita selalu
   diutamakan dari internet supaya tidak basi.
   Kalau kamu mengubah banyak file dan tampilan lama masih nyangkut,
   naikkan angka VERSION di bawah (misal v2). */
const VERSION = "v1";
const CORE_CACHE = "cuantenang-core-" + VERSION;
const RUNTIME_CACHE = "cuantenang-runtime-" + VERSION;

const CORE_ASSETS = [
  "./",
  "index.html",
  "template.html",
  "belajar.html",
  "kalkulator.html",
  "pasar.html",
  "berita.html",
  "tentang.html",
  "assets/app.js",
  "assets/pwa.js",
  "assets/news.js",
  "assets/tw-config.js",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "manifest.webmanifest"
];

const FRESH_FIRST = ["antam-data.js", "news-data.js"];           // selalu coba internet dulu
const CROSS_ORIGIN_CACHE = ["cdn.tailwindcss.com", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CORE_CACHE).then((cache) =>
      // satu per satu: kalau ada file yang tidak ada (misal belum dibuat), yang lain tetap tersimpan
      Promise.all(CORE_ASSETS.map((url) => cache.add(url).catch(() => null)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CORE_CACHE && k !== RUNTIME_CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function networkFirst(request, cacheName) {
  return fetch(request)
    .then((response) => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(cacheName).then((c) => c.put(request, copy));
      }
      return response;
    })
    .catch(() => caches.match(request, { ignoreSearch: true }));
}

function staleWhileRevalidate(request, cacheName) {
  return caches.open(cacheName).then((cache) =>
    cache.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && (response.ok || response.type === "opaque")) cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached || Response.error());
      return cached || network;
    })
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Pihak luar: hanya simpan Tailwind dan font. Widget TradingView dan lainnya biarkan langsung.
  if (url.origin !== self.location.origin) {
    if (CROSS_ORIGIN_CACHE.includes(url.hostname)) {
      event.respondWith(staleWhileRevalidate(request, RUNTIME_CACHE));
    }
    return;
  }

  // File template Excel: jangan disimpan, ambil langsung.
  if (url.pathname.includes("/templates/")) return;

  // Data yang sering berubah: internet dulu.
  if (FRESH_FIRST.some((name) => url.pathname.endsWith(name))) {
    // permintaan dengan ?t=... (pemeriksaan berita tiap 10 menit) langsung ke internet
    if (url.search) return;
    event.respondWith(networkFirst(request, RUNTIME_CACHE));
    return;
  }

  // Halaman HTML: internet dulu, kalau offline pakai simpanan, terakhir beranda.
  if (request.mode === "navigate") {
    event.respondWith(
      networkFirst(request, CORE_CACHE).then((r) => r || caches.match("index.html"))
    );
    return;
  }

  // File statis lain (js, gambar): pakai simpanan sambil diperbarui di belakang.
  event.respondWith(staleWhileRevalidate(request, CORE_CACHE));
});
