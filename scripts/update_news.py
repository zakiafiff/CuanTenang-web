#!/usr/bin/env python3
"""
Mengambil judul berita Indonesia terbaru dari RSS resmi beberapa media, lalu menulis
assets/news-data.js untuk halaman berita.html.

Yang disimpan HANYA judul, tautan, nama sumber, kategori, dan waktu terbit.
Pembaca diarahkan ke situs aslinya untuk membaca isi berita.

Dijalankan otomatis tiap jam oleh .github/workflows/deploy-pages.yml.
Bisa juga manual: python3 scripts/update_news.py

Mau menambah/mengurangi sumber? Ubah daftar FEEDS di bawah.
Feed yang gagal dilewati (tidak membuat seluruh proses gagal).
Pastikan kamu membaca ketentuan penggunaan tiap media sebelum menambah sumber baru.
"""
import email.utils
import html
import json
import os
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone

A = "https://www.antaranews.com/rss/"
FEEDS = [
    # (nama sumber, kategori, alamat RSS)   kategori: Terkini, Ekonomi, Bursa, Teknologi
    ("ANTARA", "Terkini", A + "terkini.xml"),
    ("ANTARA", "Terkini", A + "top-news.xml"),
    ("ANTARA", "Ekonomi", A + "ekonomi.xml"),
    ("ANTARA", "Ekonomi", A + "ekonomi-bisnis.xml"),
    ("ANTARA", "Ekonomi", A + "ekonomi-finansial.xml"),
    ("ANTARA", "Bursa", A + "ekonomi-bursa.xml"),
    ("ANTARA", "Teknologi", A + "tekno.xml"),
    ("CNBC Indonesia", "Terkini", "https://www.cnbcindonesia.com/news/rss"),
    ("CNBC Indonesia", "Ekonomi", "https://www.cnbcindonesia.com/market/rss/"),
]
INCLUDE_IMAGES = False  # gambar kecil dimuat langsung dari server media (tidak disalin ke situsmu). False = matikan.
PER_FEED = 20         # maksimal berita diambil per feed
PER_CATEGORY = 15     # berita yang disimpan per kategori
MAX_AGE_DAYS = 7      # abaikan berita yang lebih tua dari ini
TIMEOUT = 20

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "assets", "news-data.js")
REPO = os.environ.get("GITHUB_REPOSITORY", "cuantenang")
USER_AGENT = f"CuanTenangNewsBot/1.0 (+https://github.com/{REPO})"


def strip_tags(text):
    text = re.sub(r"<[^>]+>", "", text or "")
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def local(tag):
    return tag.rsplit("}", 1)[-1] if "}" in tag else tag


def parse_date(value):
    if not value:
        return None
    value = value.strip()
    try:
        dt = email.utils.parsedate_to_datetime(value)
    except (TypeError, ValueError):
        dt = None
    if dt is None:
        try:
            dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def child_text(node, names):
    for child in node:
        if local(child.tag) in names and (child.text or "").strip():
            return child.text.strip()
    return ""


IMG_EXT = (".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif")


def clean_image_url(url):
    url = (url or "").strip()
    if url.startswith("//"):
        url = "https:" + url
    if url.lower().startswith("http://"):
        url = "https://" + url[7:]          # halaman kita https, jadi gambar harus https
    if not url.lower().startswith("https://") or len(url) > 600:
        return ""
    return url


def find_image(node):
    """Cari gambar di item RSS: enclosure, media:content, media:thumbnail, atau <img> di isi."""
    if not INCLUDE_IMAGES:
        return ""
    candidates = []
    for child in node.iter():
        name = local(child.tag)
        attrs = child.attrib
        url = attrs.get("url") or ""
        kind = (attrs.get("type") or "").lower()
        medium = (attrs.get("medium") or "").lower()
        looks_image = url.lower().split("?")[0].endswith(IMG_EXT)
        if name == "enclosure" and url and (kind.startswith("image") or looks_image):
            candidates.append(url)
        elif name == "content" and url and (medium == "image" or kind.startswith("image") or looks_image):
            candidates.append(url)
        elif name == "thumbnail" and url:
            candidates.append(url)
    for child in node:
        if local(child.tag) in ("description", "encoded", "content", "summary") and child.text:
            m = re.search(r"<img[^>]+src=[\"']([^\"']+)[\"']", child.text, flags=re.I)
            if m:
                candidates.append(m.group(1))
    for url in candidates:
        url = clean_image_url(html.unescape(url))
        if url:
            return url
    return ""


def parse_feed(xml_bytes, source, category):
    root = ET.fromstring(xml_bytes)
    items = []
    for node in root.iter():
        if local(node.tag) not in ("item", "entry"):
            continue
        title = strip_tags(child_text(node, {"title"}))
        link = child_text(node, {"link"})
        if not link:  # Atom: <link href="...">
            for child in node:
                if local(child.tag) == "link" and child.attrib.get("href"):
                    link = child.attrib["href"].strip()
                    break
        when = parse_date(child_text(node, {"pubDate", "published", "updated", "date"}))
        if not title or not link.lower().startswith(("http://", "https://")):
            continue
        items.append({
            "title": title[:220],
            "link": link,
            "source": source,
            "cats": [category],
            "published": when.strftime("%Y-%m-%dT%H:%M:%SZ") if when else None,
            "image": find_image(node),
        })
    return items


def fetch(url):
    req = urllib.request.Request(url, headers={
        "User-Agent": USER_AGENT,
        "Accept": "application/rss+xml, application/xml, text/xml, */*",
    })
    with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
        return resp.read()


def collect():
    all_items, ok, failed = [], 0, []
    for source, category, url in FEEDS:
        label = f"{source}/{category}"
        try:
            items = parse_feed(fetch(url), source, category)
            items.sort(key=lambda i: i["published"] or "", reverse=True)
            all_items.extend(items[:PER_FEED])
            ok += 1
            print(f"OK   {label}: {len(items)} berita")
        except Exception as e:  # satu feed gagal tidak boleh menggagalkan semuanya
            failed.append(label)
            print(f"SKIP {label}: {type(e).__name__}: {e}")
    return all_items, ok, failed


def finalize(items):
    # gabungkan berita yang sama (satu artikel bisa muncul di beberapa feed)
    merged = {}
    for it in items:
        key = it["link"].split("?")[0]
        if key in merged:
            for c in it["cats"]:
                if c not in merged[key]["cats"]:
                    merged[key]["cats"].append(c)
            if not merged[key].get("image") and it.get("image"):
                merged[key]["image"] = it["image"]
        else:
            merged[key] = dict(it)
    cutoff = (datetime.now(timezone.utc) - timedelta(days=MAX_AGE_DAYS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    pool = [i for i in merged.values() if i["published"] is None or i["published"] >= cutoff]
    if not pool:
        pool = list(merged.values())
    pool.sort(key=lambda i: i["published"] or "", reverse=True)

    # ambil teratas per kategori, lalu gabungkan
    keep, counts = [], {}
    for it in pool:
        if any(counts.get(c, 0) < PER_CATEGORY for c in it["cats"]):
            keep.append(it)
            for c in it["cats"]:
                counts[c] = counts.get(c, 0) + 1
    return keep


def write_js(items):
    payload = {"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "items": items}
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        f.write("/* Dibuat otomatis oleh scripts/update_news.py. Jangan diedit manual. */\n")
        f.write("window.NEWS_DATA = " + json.dumps(payload, ensure_ascii=False, indent=1) + ";\n")


def main():
    items, ok, failed = collect()
    if ok == 0:
        print("::error::Semua sumber berita gagal diambil.")
        sys.exit(1)
    final = finalize(items)
    if not final:
        print("::error::Tidak ada berita yang valid ditemukan.")
        sys.exit(1)
    write_js(final)
    print(f"Selesai: {len(final)} berita disimpan. Feed gagal: {', '.join(failed) or '-'}")


if __name__ == "__main__":
    main()