/* CuanTenang - halaman Berita.
   Menampilkan judul berita dari assets/news-data.js (diisi otomatis tiap jam oleh robot).
   - Tab kategori, tombol "Muat lebih banyak"
   - Memeriksa data baru tiap 10 menit tanpa perlu muat ulang halaman
   Yang ditampilkan hanya judul + sumber + waktu; klik judul membuka situs aslinya. */
(function () {
  "use strict";

  var CATEGORIES = ["Semua", "Terkini", "Ekonomi", "Bursa", "Teknologi"];
  var PAGE = 15;
  var CHECK_EVERY_MS = 10 * 60 * 1000;
  var state = { cat: "Semua", shown: PAGE };

  function timeAgo(iso, nowMs) {
    if (!iso) return "";
    var t = Date.parse(iso);
    if (isNaN(t)) return "";
    var s = Math.max(0, Math.round(((nowMs || Date.now()) - t) / 1000));
    if (s < 60) return "baru saja";
    var m = Math.round(s / 60);
    if (m < 60) return m + " menit lalu";
    var h = Math.round(m / 60);
    if (h < 24) return h + " jam lalu";
    var d = Math.round(h / 24);
    if (d < 8) return d + " hari lalu";
    return new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  }

  function filterItems(items, cat) {
    if (!cat || cat === "Semua") return items.slice();
    return items.filter(function (it) { return (it.cats || []).indexOf(cat) !== -1; });
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function render(root) {
    var data = window.NEWS_DATA || {};
    var all = (data.items || []).slice().sort(function (a, b) {
      return (b.published || "") < (a.published || "") ? -1 : 1;
    });
    var status = root.querySelector("[data-news-status]");
    var list = root.querySelector("[data-news-list]");
    var tabs = root.querySelector("[data-news-tabs]");
    var more = root.querySelector("[data-news-more]");

    // tab kategori
    tabs.textContent = "";
    CATEGORIES.forEach(function (c) {
      var count = filterItems(all, c).length;
      if (c !== "Semua" && !count) return;
      var on = c === state.cat;
      var b = el("button", "rounded-lg px-space-md py-space-xs text-label-lg font-label-lg " +
        (on ? "bg-primary-container text-on-primary" : "bg-surface-container text-on-surface hover:bg-surface-container-high"), c);
      b.type = "button";
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.addEventListener("click", function () { state.cat = c; state.shown = PAGE; render(root); });
      tabs.appendChild(b);
    });

    list.textContent = "";
    if (!all.length) {
      status.textContent = "Berita belum tersedia. Coba lagi beberapa saat lagi.";
      more.classList.add("hidden");
      return;
    }
    status.textContent = data.updated ? "Terakhir diperbarui " + timeAgo(data.updated) + ". Halaman ini memeriksa berita baru otomatis." : "";

    var items = filterItems(all, state.cat);
    items.slice(0, state.shown).forEach(function (it) {
      var li = el("li", "py-space-md");
      
      // Container untuk gambar dan konten
      var container = el("div", "flex gap-space-md");
      
      // Gambar thumbnail (jika ada)
      if (it.image) {
        var imgLink = el("a", "flex-shrink-0");
        imgLink.href = it.link;
        imgLink.target = "_blank";
        imgLink.rel = "noopener noreferrer";
        
        var img = document.createElement("img");
        img.src = it.image;
        img.alt = "";
        img.className = "w-24 h-24 md:w-32 md:h-32 object-cover rounded-lg";
        img.loading = "lazy";
        imgLink.appendChild(img);
        container.appendChild(imgLink);
      }
      
      // Konten berita
      var content = el("div", "flex-1 min-w-0");
      var a = el("a", "block hover:underline font-label-lg text-body-lg text-primary", it.title);
      a.href = it.link;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      var meta = el("span", "block mt-space-xs text-label-md text-on-surface-variant",
        it.source + (it.published ? " \u00b7 " + timeAgo(it.published) : ""));
      content.appendChild(a);
      content.appendChild(meta);
      container.appendChild(content);
      
      li.appendChild(container);
      list.appendChild(li);
    });
    if (items.length > state.shown) more.classList.remove("hidden"); else more.classList.add("hidden");
  }

  // ambil data terbaru (tambah ?t= supaya tidak memakai salinan lama)
  function reloadData(root) {
    var s = document.createElement("script");
    s.src = "assets/news-data.js?t=" + Date.now();
    s.onload = function () { render(root); if (s.parentNode) s.parentNode.removeChild(s); };
    s.onerror = function () { if (s.parentNode) s.parentNode.removeChild(s); };
    document.head.appendChild(s);
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", function () {
      var root = document.querySelector("[data-news]");
      if (!root) return;
      var moreBtn = root.querySelector("[data-news-more]");
      if (!moreBtn || !root.querySelector("[data-news-tabs]") || !root.querySelector("[data-news-list]")) return;
      moreBtn.addEventListener("click", function () { state.shown += PAGE; render(root); });
      render(root);
      setInterval(function () { render(root); }, 60 * 1000);       // segarkan "x menit lalu"
      setInterval(function () { reloadData(root); }, CHECK_EVERY_MS);
    });
  }
  if (typeof module !== "undefined") module.exports = { timeAgo: timeAgo, filterItems: filterItems };
})();
