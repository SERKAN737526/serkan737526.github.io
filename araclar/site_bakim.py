"""Site bakımı: sayfaların arama/paylaşım bilgilerini, küçük kart görsellerini, "sıradaki projeler"
bölümünü ve site haritasını tek yerden üretir. Yeni proje eklenince PROJELER'e satır ekleyip çalıştırın:

    python araclar/site_bakim.py

Yalnızca <!-- bakim --> işaretleri arasını yazar; tekrar tekrar çalıştırılabilir. Gereken tek paket: Pillow.
"""
from __future__ import annotations

import html
import json
import pathlib
import re
import subprocess

from PIL import Image

KOK = pathlib.Path(__file__).resolve().parents[1]
SITE = "https://serkan737526.github.io/"
SURUM = 8          # assets/style.css ya da ortak betikler değişince bir artırın
KISI = {"@type": "Person", "name": "Serkan A.", "url": SITE}

# adres, ad, kısa tanım, görsel, şema türü
PROJELER = [
    ("projeler/altyazi-sefi.html", "Altyazı Şefi", "Yabancı altyazı ve konuşmayı anında Türkçeye çevirir.", "altyazi-sefi-1.jpg", "WebApplication"),
    ("bedava-oyunlar/", "Bedava Oyun Radarı", "Şu an bedava olan ücretli PC oyunları.", "bedava-oyunlar-1.jpg", "WebApplication"),
    ("projeler/streetline-anatolia.html", "Streetline: Anatolia", "Ankara'da geçen açık dünya sürüş oyunu.", "streetline-1.jpg", "VideoGame"),
    ("projeler/plaka-81.html", "PLAKA 81", "Türkiye sokaklarında araba yarışı, tarayıcı demosu.", "plaka-81-1.jpg", "VideoGame"),
    ("projeler/temelden-sehre.html", "Temelden Şehre", "Metro inşaatı ve iş makinesi simülasyonu.", "ameleden-yol.jpg", "VideoGame"),
    ("lulu-yap/", "Lülü Atölyesi", "Karakterini tasarla, 3D yazıcıda bas.", "lulu-atolyesi.jpg", "WebApplication"),
    ("projeler/baski-yardimcisi.html", "Ender 3 Baskı Yardımcısı", "3D baskı ayarlarını kendisi seçen ücretsiz araç.", "baski-yardimcisi-1.jpg", "WebApplication"),
    ("projeler/son-sinyal.html", "Son Sinyal", "Hikâyeli birinci şahıs nişancı oyunu.", "son-sinyal-1.jpg", "VideoGame"),
    ("projeler/yildiz-kacisi.html", "Yıldız Kaçışı", "Uzay temalı nişancı oyunu.", "yildiz-kacisi-1.jpg", "VideoGame"),
    ("projeler/dentist-simulator.html", "Dentist Simulator", "Tarayıcıda oynanan diş hekimliği simülasyonu.", "dentist-simulator-1.jpg", "VideoGame"),
    ("site-yap/", "Site Yap", "Kod bilmeden web siteni kur, ücretsiz yayınla.", "site-yap.jpg", "WebApplication"),
    ("projeler/maden-baronu.html", "Maden Baronu", "2B maden şirketi yönetim oyunu.", "maden-baronu-1.jpg", "VideoGame"),
    ("projeler/foto3d-studyo.html", "Fotoform", "Fotoğraftan 3D model üreten uygulama.", "foto3d-1.jpg", "SoftwareApplication"),
    ("projeler/ekran-cevirici.html", "Türkçe Perde", "Ekrandaki İngilizce yazıları Türkçeye çevirir.", "ekran-cevirici-program-sonra.jpg", "SoftwareApplication"),
]
EK_SAYFA = {   # projeler dışında bilgi yazılacak sayfalar: görsel
    "index.html": "paylasim-karti.jpg", "en/index.html": "paylasim-karti.jpg", "fotoform-dene/index.html": "foto3d-1.jpg",
}
HARITA_EK = ["", "en/", "fotoform-dene/", "baski-yardimcisi/", "projeler/karbon-kopya.html", "projeler/dip-akintisi.html", "projeler/camur.html", "oyun-serileri/"]


def dosya(adres: str) -> pathlib.Path:
    return KOK / (adres + "index.html" if adres.endswith("/") or not adres else adres)


def kucult():
    """Kart görselleri: 720 piksel genişlikte WebP (telefon ve bilgisayarda yeterince keskin, çok daha hafif)."""
    hedef = KOK / "assets/img/kucuk"
    hedef.mkdir(exist_ok=True)
    adlar = {p[3] for p in PROJELER} | {"tarayicida-android-1.jpg"}
    eski = yeni = 0
    for ad in sorted(adlar):
        kaynak, cikti = KOK / "assets/img" / ad, hedef / (pathlib.Path(ad).stem + ".webp")
        im = Image.open(kaynak).convert("RGB")
        im.resize((720, round(im.height * 720 / im.width)), Image.LANCZOS).save(cikti, "WEBP", quality=80, method=6)
        eski += kaynak.stat().st_size
        yeni += cikti.stat().st_size
    print(f"kart görselleri: {eski // 1024} KB -> {yeni // 1024} KB")


def arasina(s: str, ad: str, icerik: str, once: str) -> str:
    bas, son = f"<!-- bakim:{ad} -->", f"<!-- /bakim:{ad} -->"
    s = re.sub(rf"(?s)[ \t]*{re.escape(bas)}.*?{re.escape(son)}\n?", "", s)
    i = s.index(once)
    i = s.rindex("\n", 0, i) + 1
    return s[:i] + f"{bas}\n{icerik}\n{son}\n" + s[i:]


def bilgi(s: str, adres: str, gorsel: str, proje=None) -> str:
    """<head> içine eksik paylaşım etiketlerini ve şema bilgisini yazar; sayfada elle yazılmış olana dokunmaz."""
    s = re.sub(r"(?s)[ \t]*<!-- bakim:bilgi -->.*?<!-- /bakim:bilgi -->\n?", "", s)
    bul = lambda d: (m := re.search(d, s, re.S)) and html.unescape(m.group(1)).strip()
    baslik = bul(r"<title>(.*?)</title>")
    tanim = bul(r'<meta name="description" content="([^"]*)"') or ""
    kacir = lambda t: html.escape(t, quote=True)
    resim = Image.open(KOK / "assets/img" / gorsel)
    ister = [
        ("og:title", baslik), ("og:description", tanim), ("og:type", "website"), ("og:url", SITE + adres),
        ("og:image", SITE + "assets/img/" + gorsel), ("og:site_name", "Serkan A."),
        ("og:locale", "en_US" if adres == "en/" else "tr_TR"),
    ]
    satir = [f'<meta property="{k}" content="{kacir(v)}">' for k, v in ister if f'property="{k}"' not in s]
    if 'property="og:image:width"' not in s:
        satir += [f'<meta property="og:image:width" content="{resim.width}">', f'<meta property="og:image:height" content="{resim.height}">']
    if 'name="twitter:card"' not in s:
        satir.append('<meta name="twitter:card" content="summary_large_image">')
    kok = "../" * adres.count("/")
    satir += [
        '<meta name="theme-color" content="#0e1015">',
        f'<link rel="apple-touch-icon" href="{kok}assets/img/simge-180.png">',
        f'<link rel="manifest" href="{kok}site.webmanifest">',
    ]
    if proje:
        _, ad, _, _, tur = proje
        sema = [
            {"@type": tur, "name": ad, "description": tanim, "url": SITE + adres, "image": SITE + "assets/img/" + gorsel, "inLanguage": "tr", "author": KISI},
            {"@type": "BreadcrumbList", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Projeler", "item": SITE + "#projeler"},
                {"@type": "ListItem", "position": 2, "name": ad, "item": SITE + adres}]},
        ]
    elif adres in ("", "en/"):
        en = adres == "en/"
        sema = [{"@type": "ProfilePage", "url": SITE + adres, "inLanguage": "en" if en else "tr", "mainEntity": {
            **KISI, "jobTitle": "Field Operations Supervisor" if en else "Saha Operasyon Sorumlusu",
            "alumniOf": {"@type": "CollegeOrUniversity", "name": "Gazi University" if en else "Gazi Üniversitesi"},
            "sameAs": ["https://github.com/SERKAN737526"]}}]
    else:
        sema = None
    if sema:
        j = json.dumps({"@context": "https://schema.org", "@graph": sema}, ensure_ascii=False).replace("</", "<\\/")
        satir.append(f'<script type="application/ld+json">{j}</script>')
    return arasina(s, "bilgi", "\n".join("  " + x for x in satir), "</head>")


def siradaki(s: str, sira: int) -> str:
    kartlar = []
    for k in range(1, 4):
        adres, ad, tanim, gorsel, _ = PROJELER[(sira + k) % len(PROJELER)]
        im = Image.open(KOK / "assets/img" / gorsel)
        kartlar.append(
            f'        <article class="card">\n          <a href="../{adres}" tabindex="-1" aria-hidden="true"><img class="thumb" src="../assets/img/kucuk/{pathlib.Path(gorsel).stem}.webp" alt="" loading="lazy" width="720" height="{round(im.height * 720 / im.width)}"></a>\n'
            f'          <div class="body"><h3><a href="../{adres}">{html.escape(ad)}</a></h3><p>{html.escape(tanim, quote=False)}</p></div>\n        </article>')
    ic = '    <section class="siradaki" aria-labelledby="siradaki-baslik">\n      <h2 id="siradaki-baslik">Sıradaki projeler</h2>\n      <div class="grid">\n' + "\n".join(kartlar) + "\n      </div>\n    </section>"
    return arasina(s, "siradaki", ic, "</main>")


def ortak(s: str) -> str:
    """Ortak stil/betik sürümü ve ekrana gelince oynayan videolar."""
    s = re.sub(r"(assets/style\.css)(\?v=\d+)?", rf"\1?v={SURUM}", s)
    s = re.sub(r'(assets/site\.js)(\?v=\d+)?"', rf'\1?v={SURUM}"', s)
    s = s.replace(' autoplay preload="metadata"', ' data-oto preload="none"')
    return s


def tema(s: str) -> str:
    if "assets/js/tema.js" not in s:
        s = re.sub(r'([ \t]*)<link rel="stylesheet" href="([^"]*)assets/style\.css', r'\1<script src="\2assets/js/tema.js?v=1"></script>\n\g<0>', s, count=1)
    return s


def harita():
    def tarih(yol):
        t = subprocess.run(["git", "log", "-1", "--format=%cs", "--", str(yol)], cwd=KOK, capture_output=True, text=True).stdout.strip()
        kirli = subprocess.run(["git", "status", "--porcelain", "--", str(yol)], cwd=KOK, capture_output=True, text=True).stdout.strip()
        if kirli or not t:
            import datetime
            t = datetime.date.today().isoformat()
        return t
    satir = [f"  <url><loc>{SITE}{a}</loc><lastmod>{tarih(dosya(a))}</lastmod></url>" for a in HARITA_EK[:2] + [p[0] for p in PROJELER] + HARITA_EK[2:]]
    (KOK / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(satir) + "\n</urlset>\n", encoding="utf-8", newline="\n")


def main():
    kucult()
    isler = {str(dosya(p[0]).relative_to(KOK)).replace("\\", "/"): (p[0], p[3], p, i) for i, p in enumerate(PROJELER)}
    for yol, g in EK_SAYFA.items():
        isler[yol] = (yol.removesuffix("index.html"), g, None, None)
    acik = {"lulu-yap/index.html", "bedava-oyunlar/index.html"}   # kendi koyu tasarımları var: görünüm düğmesi yok
    for yol, (adres, gorsel, proje, sira) in isler.items():
        f = KOK / yol
        s = f.read_text(encoding="utf-8")
        s = ortak(bilgi(s, adres, gorsel, proje))
        if yol not in acik:
            s = tema(s)
        if yol.startswith("projeler/"):
            s = siradaki(s, sira)
        f.write_text(s, encoding="utf-8", newline="\n")
    for yol in ("404.html", "yonetim/istekler.html", "yonetim/rapor.html", "projeler/karbon-kopya.html", "projeler/dip-akintisi.html", "projeler/camur.html"):
        f = KOK / yol
        f.write_text(ortak(f.read_text(encoding="utf-8")), encoding="utf-8", newline="\n")
    harita()
    print(len(isler), "sayfa işlendi")


if __name__ == "__main__":
    main()
