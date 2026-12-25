/* CuanTenang - memasang web sebagai aplikasi (PWA).
   1) mendaftarkan service worker (sw.js)
   2) menampilkan kartu kecil "Pasang aplikasi" (Android/komputer: tombol pasang;
      iPhone: petunjuk Tambah ke Layar Utama). Bisa ditutup, dan tidak muncul lagi 14 hari. */
(function () {
  "use strict";

  var DISMISS_KEY = "ct-install-dismissed";
  var DISMISS_DAYS = 14;

  // 1) service worker (hanya di https atau localhost)
  var secure = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
  if ("serviceWorker" in navigator && secure) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { /* diam saja */ });
    });
  }

  // 2) kartu pasang aplikasi
  var standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  if (standalone) return;

  function recentlyDismissed() {
    try {
      var t = parseInt(localStorage.getItem(DISMISS_KEY) || "0", 10);
      return t && (Date.now() - t) < DISMISS_DAYS * 86400000;
    } catch (e) { return false; }
  }
  function remember() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) { /* abaikan */ }
  }
  if (recentlyDismissed()) return;

  var deferredPrompt = null;
  var card = null;

  function addStyle() {
    if (document.getElementById("ct-install-style")) return;
    var st = document.createElement("style");
    st.id = "ct-install-style";
    st.textContent =
      "#ct-install{position:fixed;left:12px;right:12px;bottom:76px;z-index:60;max-width:420px;margin:0 auto;" +
      "background:#0f2942;color:#fff;border-radius:12px;padding:14px 14px 14px 16px;box-shadow:0 8px 24px rgba(0,0,0,.25);" +
      "font-family:Inter,system-ui,sans-serif;font-size:14px;line-height:1.4}" +
      "#ct-install b{display:block;font-size:15px;margin-bottom:2px}" +
      "#ct-install .ct-row{display:flex;gap:8px;margin-top:10px;justify-content:flex-end}" +
      "#ct-install button{border:0;border-radius:8px;padding:8px 14px;font-weight:600;font-size:14px;cursor:pointer}" +
      "#ct-install .ct-go{background:#82f5c1;color:#00231a}" +
      "#ct-install .ct-no{background:rgba(255,255,255,.14);color:#fff}" +
      "@media(min-width:768px){#ct-install{left:auto;right:20px;bottom:20px;margin:0}}";
    document.head.appendChild(st);
  }

  function hide() {
    if (card && card.parentNode) card.parentNode.removeChild(card);
    card = null;
  }

  function show(mode) {
    if (card || !document.body) return;
    addStyle();
    card = document.createElement("div");
    card.id = "ct-install";
    card.setAttribute("role", "region");
    card.setAttribute("aria-label", "Pasang aplikasi CuanTenang");

    var title = document.createElement("b");
    title.textContent = "Pasang CuanTenang di perangkatmu";
    var text = document.createElement("span");
    text.textContent = mode === "ios"
      ? "Ketuk ikon Bagikan di Safari, lalu pilih \"Tambah ke Layar Utama\"."
      : "Buka lebih cepat dari layar utama, seperti aplikasi biasa.";
    card.appendChild(title);
    card.appendChild(text);

    var row = document.createElement("div");
    row.className = "ct-row";
    var no = document.createElement("button");
    no.type = "button";
    no.className = "ct-no";
    no.textContent = mode === "ios" ? "Mengerti" : "Nanti";
    no.addEventListener("click", function () { remember(); hide(); });
    row.appendChild(no);

    if (mode !== "ios") {
      var go = document.createElement("button");
      go.type = "button";
      go.className = "ct-go";
      go.textContent = "Pasang";
      go.addEventListener("click", function () {
        if (!deferredPrompt) { hide(); return; }
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function () { deferredPrompt = null; remember(); hide(); });
      });
      row.appendChild(go);
    }
    card.appendChild(row);
    document.body.appendChild(card);
  }

  // Android dan komputer (Chrome/Edge)
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    show("prompt");
  });
  window.addEventListener("appinstalled", function () { remember(); hide(); });

  // iPhone/iPad (Safari tidak punya tombol pasang otomatis)
  var ua = window.navigator.userAgent || "";
  var isIOS = /iphone|ipad|ipod/i.test(ua) && !window.MSStream;
  var isSafari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
  if (isIOS && isSafari) {
    window.addEventListener("load", function () { setTimeout(function () { show("ios"); }, 2500); });
  }
})();
