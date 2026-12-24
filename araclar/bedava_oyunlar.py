#!/usr/bin/env python3
"""Bedava Oyun Radarı: veri toplayıcı.

Ücretli olup geçici olarak ücretsiz hâle gelen PC oyunlarını toplar ve her birini
mümkünse MAĞAZANIN KENDİ VERİSİYLE doğrular. Yalnızca Python standart kitaplığı
kullanır; API anahtarı, ücretli servis veya ek paket gerekmez.

Kaynaklar:
  - Epic Games Store resmi ücretsiz oyun servisi (freeGamesPromotions)
  - Steam mağaza servisleri (arama + appdetails + oyun sayfası)
  - GOG ana sayfasındaki resmi "Giveaway" bölümü + GOG fiyat servisi
  - itch.io oyun sayfalarının data.json çıktısı
  - GamerPower API (aday listesi; https://www.gamerpower.com bağlantısı zorunludur)
  - TCMB günlük döviz kuru (dolar fiyatlarını yaklaşık TL'ye çevirmek için)

Kural: bir oyun ancak mağazanın kendi verisi şu an ücretsiz olduğunu söylüyorsa
"dogrulandi" listesine girer. Diğerleri "dogrulanamadi" listesine düşer ve arayüz
onlara "ücretsiz" demez.

Kullanım:  python3 araclar/bedava_oyunlar.py cikti/veri.json
"""
from __future__ import annotations

import html
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone

UA = "BedavaOyunRadari/1.0 (+https://serkan737526.github.io/bedava-oyunlar/)"
UTC = timezone.utc
SIMDI = datetime.now(UTC)
UYARILAR: list[str] = []


# ----------------------------------------------------------------- ağ yardımcıları
class _YonlendirmeYok(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):  # yönlendirmeyi izleme, sadece oku
        return None


_acici_yonsuz = urllib.request.build_opener(_YonlendirmeYok)


def getir(url: str, *, cerez: str | None = None, deneme: int = 2, zaman: int = 25) -> bytes:
    for i in range(deneme + 1):
        istek = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8"})
        if cerez:
            istek.add_header("Cookie", cerez)
        try:
            with urllib.request.urlopen(istek, timeout=zaman) as y:
                return y.read()
        except urllib.error.HTTPError as h:
            if h.code in (429, 500, 502, 503, 504) and i < deneme:
                time.sleep(4 * (i + 1))
                continue
            raise
        except (urllib.error.URLError, TimeoutError):
            if i < deneme:
                time.sleep(3)
                continue
            raise
    raise RuntimeError("ulaşılamadı: " + url)


def getir_json(url: str, **k):
    return json.loads(getir(url, **k).decode("utf-8"))


def yonlendirme_hedefi(url: str) -> str | None:
    """GamerPower 'open' bağlantısının gittiği mağaza adresini okur (takip etmeden)."""
    istek = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with _acici_yonsuz.open(istek, timeout=20) as y:
            return y.geturl() if y.geturl() != url else None
    except urllib.error.HTTPError as h:
        if h.code in (301, 302, 303, 307, 308):
            return h.headers.get("Location")
        return None
    except Exception:
        return None


def guvenli(ad: str, f, *a, varsayilan=None, **k):
    try:
        return f(*a, **k)
    except Exception as e:  # tek kaynak çökse bile diğerleri çalışsın
        UYARILAR.append(f"{ad}: {type(e).__name__}: {e}"[:300])
        return varsayilan


def iso(dt: datetime | None) -> str | None:
    return dt.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ") if dt else None


def iso_oku(s: str | None) -> datetime | None:
    if not s:
        return None
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(UTC)
    except ValueError:
        return None


def metin_kisalt(s: str | None, n: int = 260) -> str:
    if not s:
        return ""
    s = html.unescape(re.sub(r"<[^>]+>", " ", s))
    s = re.sub(r"([a-z0-9][.!?])([A-Z])", r"\1 \2", s)  # "game.All" -> "game. All"
    s = re.sub(r"\s+", " ", s).strip()
    if len(s) <= n:
        return s
    kes = s[:n].rsplit(" ", 1)[0]
    return kes.rstrip(",.;:") + "…"


def normal_ad(s: str) -> str:
    s = s.lower()
    s = re.sub(r"\((epic games|steam|gog|itch\.?io|stove|indiegala)\)", "", s)
    s = re.sub(r"\b(key )?giveaway\b", "", s)
    return re.sub(r"[^a-z0-9]+", "", s)


def fiyat(tutar: float | None, para: str | None, *, kaynak: str, yaklasik: bool = False) -> dict | None:
    if tutar is None or para is None:
        return None
    return {"tutar": round(float(tutar), 2), "para": para, "kaynak": kaynak, "yaklasik": yaklasik}


# ----------------------------------------------------------------- TCMB kuru
def tcmb_kuru() -> dict | None:
    kok = ET.fromstring(getir("https://www.tcmb.gov.tr/kurlar/today.xml"))
    for c in kok.findall("Currency"):
        if c.get("CurrencyCode") == "USD":
            satis = float(c.findtext("ForexSelling"))
            return {"USD_TRY": satis, "tarih": kok.get("Tarih"), "kaynak": "TCMB döviz satış kuru"}
    return None


# ----------------------------------------------------------------- GamerPower
def yedek_kur() -> dict | None:
    """TCMB'ye ulaşılamazsa: Avrupa Merkez Bankası günlük kuru (Frankfurter; ücretsiz, anahtarsız)."""
    v = getir_json("https://api.frankfurter.dev/v1/latest?base=USD&symbols=TRY")
    gun = datetime.strptime(v["date"], "%Y-%m-%d").strftime("%d.%m.%Y")
    return {"USD_TRY": round(float(v["rates"]["TRY"]), 4), "tarih": gun, "kaynak": "Avrupa Merkez Bankası kuru"}


def gamerpower_listesi() -> list[dict]:
    veri = getir_json("https://www.gamerpower.com/api/giveaways?platform=pc&type=game")
    return veri if isinstance(veri, list) else []


REKLAM_CUMLESI = re.compile(r"(free to keep|for free|free via|free on|giveaway|limited time|right now|claim it|grab it|check it out|give it a try)", re.I)


def gp_aciklama(metin: str | None) -> str:
    """GamerPower açıklamasından 'şimdi bedava al!' gibi tanıtım cümlelerini ayıklar, oyunu anlatan kısmı bırakır."""
    cumleler = re.split(r"(?<=[.!?])\s+", html.unescape(metin or "").strip())
    kalan = [c for c in cumleler if c and not REKLAM_CUMLESI.search(c)]
    return metin_kisalt(" ".join(kalan) or metin)


def gp_dolar(worth: str | None) -> float | None:
    m = re.search(r"([\d.]+)", worth or "")
    return float(m.group(1)) if m else None


# ----------------------------------------------------------------- Epic
EPIC_URL = ("https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions"
            "?locale=tr&country=TR&allowCountries=TR")


def _epic_teklif(promosyon_grubu) -> list[dict]:
    cikti = []
    for g in promosyon_grubu or []:
        for t in g.get("promotionalOffers") or []:
            cikti.append(t)
    return cikti


def _epic_slug(e: dict) -> str | None:
    for m in (e.get("catalogNs") or {}).get("mappings") or []:
        if m.get("pageSlug"):
            return m["pageSlug"]
    for m in e.get("offerMappings") or []:
        if m.get("pageSlug"):
            return m["pageSlug"]
    slug = e.get("productSlug") or ""
    return slug.split("/")[0] or None


def _epic_gorsel(e: dict) -> str | None:
    tercih = ["OfferImageWide", "DieselStoreFrontWide", "featuredMedia", "Thumbnail", "OfferImageTall"]
    gorseller = {k.get("type"): k.get("url") for k in e.get("keyImages") or []}
    for t in tercih:
        if gorseller.get(t):
            return gorseller[t]
    return None


def epic_oyunlari() -> tuple[list[dict], list[dict], set[str]]:
    veri = getir_json(EPIC_URL)
    ogeler = (((veri.get("data") or {}).get("Catalog") or {}).get("searchStore") or {}).get("elements") or []
    simdi, yakinda, sluglar = [], [], set()
    for e in ogeler:
        promo = e.get("promotions") or {}
        fiyat_t = (e.get("price") or {}).get("totalPrice") or {}
        ondalik = 10 ** ((fiyat_t.get("currencyInfo") or {}).get("decimals", 2))
        para = fiyat_t.get("currencyCode") or "TRY"
        orijinal = (fiyat_t.get("originalPrice") or 0) / ondalik
        indirimli = (fiyat_t.get("discountPrice") or 0) / ondalik
        slug = _epic_slug(e)
        baslik = (e.get("title") or "").strip()
        gizemli = "mystery game" in baslik.lower() or "gizemli oyun" in baslik.lower()
        temel = {
            "magaza": "epic",
            "baslik": baslik,
            "aciklama": metin_kisalt(e.get("description")),
            "aciklama_dil": "tr" if turkce_mi(e.get("description") or "") else "en",
            "gorsel": _epic_gorsel(e),
            "link": f"https://store.epicgames.com/tr/p/{slug}" if slug and not gizemli else "https://store.epicgames.com/tr/free-games",
            "tur": "Eklenti" if e.get("offerType") in ("ADD_ON", "DLC") else "Oyun",
        }
        for t in _epic_teklif(promo.get("promotionalOffers")):
            bas, bit = iso_oku(t.get("startDate")), iso_oku(t.get("endDate"))
            ayar = t.get("discountSetting") or {}
            # Epic'te discountPercentage, ödenen yüzdedir: 0 = tamamen ücretsiz.
            if ayar.get("discountPercentage") == 0 and bas and bit and bas <= SIMDI < bit and indirimli == 0 and not gizemli:
                o = dict(temel, baslangic=iso(bas), bitis=iso(bit), dogrulama="Epic Games Store'un resmi ücretsiz oyun servisi")
                o["normal_fiyat"] = fiyat(orijinal, para, kaynak="Epic Games Store") if orijinal > 0 else None
                o["simdiki_fiyat"] = fiyat(0, para, kaynak="Epic Games Store")
                simdi.append(o)
                if slug:
                    sluglar.add(slug.lower())
        for t in _epic_teklif(promo.get("upcomingPromotionalOffers")):
            bas, bit = iso_oku(t.get("startDate")), iso_oku(t.get("endDate"))
            ayar = t.get("discountSetting") or {}
            if ayar.get("discountPercentage") == 0 and bas and bas > SIMDI:
                o = dict(temel, baslangic=iso(bas), bitis=iso(bit), gizemli=gizemli)
                if gizemli:
                    o["baslik"] = "Gizemli oyun"
                    o["aciklama"] = "Epic hangi oyun olduğunu açılış anında gösteriyor."
                    o["aciklama_dil"] = "tr"
                o["normal_fiyat"] = fiyat(orijinal, para, kaynak="Epic Games Store") if orijinal > 0 else None
                yakinda.append(o)
    return simdi, yakinda, sluglar


# ----------------------------------------------------------------- Steam
STEAM_CEREZ = "birthtime=0; wants_mature_content=1; lastagecheckage=1-0-1990; timezoneOffset=0,0"
AYLAR = {a: i + 1 for i, a in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"])}


def steam_arama_adaylari() -> set[int]:
    url = ("https://store.steampowered.com/search/results/?query&start=0&count=100"
           "&maxprice=free&specials=1&infinite=1&cc=tr&l=english")
    veri = getir_json(url)
    return {int(x) for x in re.findall(r'data-ds-appid="(\d+)"', veri.get("results_html", ""))}


_STEAM_SAYFA: dict[tuple[int, str], str] = {}
_STEAM_DETAY: dict[int, dict] = {}


def _steam_sayfa(appid: int, dil: str = "turkish") -> str:
    k = (appid, dil)
    if k not in _STEAM_SAYFA:
        _STEAM_SAYFA[k] = getir(f"https://store.steampowered.com/app/{appid}/?cc=tr&l={dil}", cerez=STEAM_CEREZ).decode("utf-8", "ignore")
    return _STEAM_SAYFA[k]


def _steam_detay(appid: int) -> dict:
    if appid not in _STEAM_DETAY:
        v = getir_json(f"https://store.steampowered.com/api/appdetails?appids={appid}&cc=tr&l=turkish")
        kayit = v.get(str(appid)) or {}
        _STEAM_DETAY[appid] = (kayit.get("data") or {}) if kayit.get("success") else {}
    return _STEAM_DETAY[appid]


TR_KELIMELER = {"ve", "bir", "bu", "için", "ile", "olan", "oyun", "oyunu", "daha", "gibi", "her", "çok", "sen", "sizi"}


def turkce_mi(metin: str) -> bool:
    kelimeler = re.findall(r"\w+", (metin or "").lower())
    if not kelimeler:
        return False
    tr = sum(1 for k in kelimeler if k in TR_KELIMELER) + 2 * len(re.findall(r"[ğışĞİŞ]", metin))
    return tr / len(kelimeler) > 0.08


def steam_diller(d: dict) -> dict | None:
    """appdetails 'supported_languages' alanından Türkçe desteğini okur (l=turkish ile Türkçe gelir)."""
    ham = d.get("supported_languages")
    if not ham:
        return None
    parcalar = [p.strip() for p in re.split(r",|<br>", ham) if p.strip()]
    for p in parcalar:
        temiz = re.sub(r"<[^>]+>", "", p).replace("*", "").strip()
        if temiz in ("Türkçe", "Turkish"):
            return {"turkce": True, "seslendirme": "*" in p, "kaynak": "Steam"}
    return {"turkce": False, "seslendirme": False, "kaynak": "Steam"}


def steam_puanlari(appid: int, d: dict) -> list[dict]:
    puanlar = []
    sayfa = guvenli(f"steam sayfa {appid}", _steam_sayfa, appid, varsayilan="") or ""
    # Mağaza sayfasındaki "Tüm incelemeler" satırı: "Bu oyun için yazılan 5,542 adet kullanıcı incelemesinden %95 kadarı olumlu."
    for m in re.finditer(r'user_reviews_summary_row"[^>]*data-tooltip-html="([^"]+)"(.*?)</a>', sayfa, re.S):
        ipucu = html.unescape(m.group(1))
        t = re.search(r"Bu oyun için yazılan ([\d.,]+) adet kullanıcı incelemesinden %(\d+)", ipucu)
        ozet = re.search(r'game_review_summary[^"]*"[^>]*>([^<]+)<', m.group(2))
        if t and ozet:
            puanlar.append({"kaynak": "Steam kullanıcıları", "etiket": ozet.group(1).strip(), "yuzde": int(t.group(2)),
                            "adet": int(re.sub(r"[.,]", "", t.group(1))), "link": f"https://store.steampowered.com/app/{appid}/#app_reviews_hash"})
            break
    mc = d.get("metacritic") or {}
    if mc.get("score"):
        puanlar.append({"kaynak": "Metacritic", "puan": int(mc["score"]), "olcek": 100, "link": (mc.get("url") or "").split("?")[0] or None})
    return puanlar


def steam_detay_bilgisi(d: dict) -> dict:
    """Büyüyen kartta gösterilecek ayrıntılar (mağazanın kendi verisi)."""
    uzun = metin_kisalt(d.get("about_the_game") or d.get("detailed_description"), 650)
    platform = [ad for ad, var in (("Windows", (d.get("platforms") or {}).get("windows")),
                                   ("macOS", (d.get("platforms") or {}).get("mac")),
                                   ("Linux", (d.get("platforms") or {}).get("linux"))) if var]
    return {
        "uzun_aciklama": uzun,
        "uzun_aciklama_dil": "tr" if turkce_mi(uzun) else "en",
        "gelistirici": ", ".join(d.get("developers") or [])[:80] or None,
        "yayinci": ", ".join(d.get("publishers") or [])[:80] or None,
        "cikis": ((d.get("release_date") or {}).get("date")) or None,
        "platformlar": platform,
        "ekran_goruntuleri": [x.get("path_thumbnail") for x in (d.get("screenshots") or [])[:6] if x.get("path_thumbnail")],
        "kaynak": "Steam",
    }


def steam_zenginlestir(appid: int, *, karsilik: bool = False) -> dict:
    """Bir Steam oyunu için Türkçe açıklama, Türkçe dil desteği ve puanları toplar."""
    d = guvenli(f"steam detay {appid}", _steam_detay, appid, varsayilan={}) or {}
    if not d:
        return {}
    acik = metin_kisalt(d.get("short_description"))
    ek = {"diller": steam_diller(d), "puanlar": steam_puanlari(appid, d), "detay": steam_detay_bilgisi(d)}
    if acik:
        ek["aciklama"] = acik
        ek["aciklama_dil"] = "tr" if turkce_mi(acik) else "en"
    if karsilik:
        ek["steam_karsiligi"] = {"appid": appid, "ad": d.get("name"), "link": f"https://store.steampowered.com/app/{appid}/"}
        if ek.get("diller"):
            ek["diller"]["kaynak"] = "Steam sürümüne göre"
    return ek


def steam_karsiligi_bul(baslik: str) -> int | None:
    """Epic/GOG/itch oyununun Steam'deki aynı adlı sürümünü bulur (puan ve Türkçe bilgisi için)."""
    if not baslik:
        return None
    v = getir_json("https://store.steampowered.com/api/storesearch/?" + urllib.parse.urlencode({"term": baslik, "cc": "tr", "l": "turkish"}))
    hedef = normal_ad(baslik)
    for o in v.get("items") or []:
        if o.get("type") == "app" and normal_ad(o.get("name", "")) == hedef:
            return int(o["id"])
    return None


def _steam_bitis(appid: int) -> datetime | None:
    sayfa = _steam_sayfa(appid, "english")
    # 1. tercih: sayfaya gömülü satın alma verisindeki kesin zaman damgası
    damgalar = [int(x) for x in re.findall(r"free_to_keep_ends(?:&quot;|\")\s*:\s*(\d{9,11})", sayfa)]
    damgalar = [d for d in damgalar if d > SIMDI.timestamp()]
    if damgalar:
        return datetime.fromtimestamp(min(damgalar), UTC)
    # 2. tercih: "Free to keep when you get it before 20 Dec @ 4:00pm" yazısı
    m = re.search(r"Free to keep when you get it before (\d{1,2}) (\w{3})\w*,? ?(\d{4})? @ (\d{1,2}):(\d{2})\s*([ap]m)", sayfa, re.I)
    if not m:
        return None
    gun, ay, yil_yazili, saat, dk, ogle = int(m[1]), AYLAR.get(m[2].lower()), m[3], int(m[4]), int(m[5]), m[6].lower()
    if not ay:
        return None
    saat = saat % 12 + (12 if ogle == "pm" else 0)
    if yil_yazili:
        return datetime(int(yil_yazili), ay, gun, saat, dk, tzinfo=UTC)
    # Çerezdeki timezoneOffset=0,0 sayesinde saat UTC'dir. Yıl yazılmadıysa en yakın geleceği seç.
    for yil in (SIMDI.year, SIMDI.year + 1):
        aday = datetime(yil, ay, gun, saat, dk, tzinfo=UTC)
        if aday > SIMDI - timedelta(days=1):
            return aday
    return None


def steam_dogrula(appid: int, ipucu: dict | None = None) -> dict | None:
    d = _steam_detay(appid)
    if not d:
        return None
    po = d.get("price_overview") or {}
    if not (po.get("discount_percent") == 100 and (po.get("initial") or 0) > 0):
        return None  # mağaza şu an %100 indirim göstermiyor: ücretsiz deme
    if d.get("type") not in ("game", "dlc"):
        return None
    bitis = guvenli(f"steam bitiş {appid}", _steam_bitis, appid)
    turler = ", ".join(g.get("description", "") for g in (d.get("genres") or [])[:3])
    ana = (d.get("fullgame") or {}).get("name")
    return {
        "magaza": "steam",
        "baslik": d.get("name") or (ipucu or {}).get("baslik") or f"Steam #{appid}",
        **steam_zenginlestir(appid),
        "turler": turler,
        "tur": "Eklenti" if d.get("type") == "dlc" else "Oyun",
        "ana_oyun": ana,
        "gorsel": d.get("header_image"),
        "link": f"https://store.steampowered.com/app/{appid}/",
        "normal_fiyat": fiyat(po["initial"] / 100, po.get("currency", "USD"), kaynak="Steam (Türkiye bölgesi)"),
        "simdiki_fiyat": fiyat(0, po.get("currency", "USD"), kaynak="Steam (Türkiye bölgesi)"),
        "bitis": iso(bitis),
        "dogrulama": "Steam mağazası: %100 indirim (Türkiye bölgesi)",
    }


# ----------------------------------------------------------------- GOG
def gog_hediyesi() -> dict | None:
    sayfa = getir("https://www.gog.com/en/").decode("utf-8", "ignore")
    m = re.search(r'<script id="gogcom-store-state" type="application/json">(.*?)</script>', sayfa, re.S)
    if not m:
        return None
    durum = json.loads(m.group(1))
    bolum_id = None
    for anahtar, deger in durum.items():
        govde = (deger or {}).get("body") if isinstance(deger, dict) else None
        if isinstance(govde, dict) and isinstance(govde.get("sections"), list):
            for s in govde["sections"]:
                if s.get("sectionType") == "GIVEAWAY_SECTION":
                    bolum_id = s.get("sectionId") or s.get("id")
    if not bolum_id:
        return None
    for anahtar, deger in durum.items():
        if bolum_id in anahtar and isinstance(deger, dict):
            ozellik = ((deger.get("body") or {}).get("properties")) or {}
            urun = ozellik.get("product") or {}
            bitis = iso_oku(ozellik.get("endDate"))
            if not urun.get("id") or not bitis or bitis <= SIMDI:
                return None
            pid = urun["id"]
            ayrinti = guvenli("gog ayrıntı", getir_json, f"https://api.gog.com/products/{pid}?expand=description,screenshots", varsayilan={}) or {}
            fiyatlar = guvenli("gog fiyat", getir_json, f"https://api.gog.com/products/{pid}/prices?countryCode=TR", varsayilan={}) or {}
            normal = None
            for p in ((fiyatlar.get("_embedded") or {}).get("prices")) or []:
                if (p.get("currency") or {}).get("code") == "TRY":
                    t = re.match(r"(\d+)", p.get("basePrice", ""))
                    if t and int(t.group(1)) > 0:
                        normal = fiyat(int(t.group(1)) / 100, "TRY", kaynak="GOG (Türkiye)")
            aciklama = ((ayrinti.get("description") or {}).get("lead")) or ((ayrinti.get("description") or {}).get("full"))
            slug = urun.get("slug")
            diller = None
            if isinstance(ayrinti.get("languages"), dict):
                diller = {"turkce": "tr" in ayrinti["languages"], "seslendirme": None, "kaynak": "GOG"}
            puanlar = []
            katalog = guvenli("gog puan", getir_json, "https://catalog.gog.com/v1/catalog?" + urllib.parse.urlencode(
                {"limit": 10, "query": "like:" + (urun.get("title") or ""), "countryCode": "TR", "locale": "en-US", "currencyCode": "USD"}), varsayilan={}) or {}
            uzun = metin_kisalt((ayrinti.get("description") or {}).get("full"), 650)
            detay = {
                "uzun_aciklama": uzun, "uzun_aciklama_dil": "tr" if turkce_mi(uzun) else "en",
                "cikis": (ayrinti.get("release_date") or "")[:10] or None,
                "platformlar": [ad for k2, ad in (("windows", "Windows"), ("osx", "macOS"), ("linux", "Linux"))
                                if (ayrinti.get("content_system_compatibility") or {}).get(k2)],
                "ekran_goruntuleri": [(x.get("formatter_template_url") or "").replace("{formatter}", "ggvgm").replace(".png", ".jpg")
                                      for x in (ayrinti.get("screenshots") or [])[:6] if x.get("formatter_template_url")],
                "kaynak": "GOG",
            }
            for k in katalog.get("products") or []:
                if str(k.get("id")) == str(pid):
                    detay["gelistirici"] = ", ".join(k.get("developers") or []) or None
                    m2 = re.match(r"(\d{4})\.(\d{2})\.(\d{2})", k.get("releaseDate") or "")
                    if m2:  # GOG'daki yayın değil, oyunun asıl çıkış tarihi
                        ay_ad = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"][int(m2[2]) - 1]
                        detay["cikis"] = f"{int(m2[3])} {ay_ad} {m2[1]}"
                    detay["yayinci"] = ", ".join(k.get("publishers") or []) or None
            for k in katalog.get("products") or []:
                if str(k.get("id")) == str(pid) and k.get("reviewsCount"):
                    puanlar.append({"kaynak": "GOG kullanıcıları", "puan": round(k["reviewsRating"] / 10, 1), "olcek": 5,
                                    "adet": k["reviewsCount"], "link": f"https://www.gog.com/en/game/{slug}#reviews"})
            return {
                "magaza": "gog",
                "baslik": urun.get("title"),
                "aciklama": metin_kisalt(aciklama),
                "turler": ", ".join(t.get("name", "") for t in (urun.get("tags") or [])[:3]),
                "tur": "Oyun",
                "gorsel": urun.get("coverHorizontal"),
                "link": f"https://www.gog.com/en/game/{slug}" if slug else "https://www.gog.com/en/",
                "talep_notu": "GOG ana sayfasındaki hediye kutusundan alınır.",
                "aciklama_dil": "tr" if turkce_mi(aciklama or "") else "en",
                "diller": diller,
                "puanlar": puanlar,
                "detay": detay,
                "normal_fiyat": normal,
                "simdiki_fiyat": fiyat(0, "TRY", kaynak="GOG hediye bölümü"),
                "bitis": iso(bitis),
                "dogrulama": "GOG ana sayfasındaki resmi hediye (giveaway) bölümü",
                "_slug": (slug or "").lower(),
            }
    return None


# ----------------------------------------------------------------- itch.io
def itch_dogrula(magaza_url: str, ipucu: dict) -> dict | None:
    p = urllib.parse.urlparse(magaza_url)
    if not p.netloc.endswith(".itch.io") or p.netloc == "www.itch.io":
        return None
    yol = p.path.rstrip("/")
    d = getir_json(f"https://{p.netloc}{yol}/data.json")
    satis = d.get("sale") or {}
    if satis.get("rate") != 100:
        return None
    bitis = None
    if satis.get("end_date"):
        try:
            bitis = datetime.strptime(satis["end_date"], "%Y-%m-%d %H:%M:%S").replace(tzinfo=UTC)
        except ValueError:
            bitis = None
    if bitis and bitis <= SIMDI:
        return None
    orijinal = gp_dolar(d.get("original_price"))
    if not orijinal:
        return None
    return {
        "magaza": "itch",
        "baslik": d.get("title") or ipucu.get("baslik"),
        "aciklama": ipucu.get("aciklama", ""),
        "aciklama_dil": "en",
        "turler": ", ".join((d.get("tags") or [])[:3]),
        "tur": "Oyun",
        "gorsel": d.get("cover_image") or ipucu.get("gorsel"),
        "detay": {"ekran_goruntuleri": (d.get("screenshots") or [])[:6], "platformlar": [],
                  "gelistirici": ", ".join(a.get("name", "") for a in d.get("authors") or []) or None, "kaynak": "itch.io"},
        "link": f"https://{p.netloc}{yol}",
        "normal_fiyat": fiyat(orijinal, "USD", kaynak="itch.io"),
        "simdiki_fiyat": fiyat(0, "USD", kaynak="itch.io"),
        "bitis": iso(bitis),
        "dogrulama": "itch.io oyun sayfası: %100 indirim",
    }


# ----------------------------------------------------------------- indirimler (%75 ve üstü)
INDIRIM_ESIGI = 75


def steam_indirimleri(sayfa_sayisi: int = 3) -> list[dict]:
    """Steam'in kendi indirim araması: en çok incelenen indirimli oyunlardan %75 ve üstü olanlar."""
    cikti, gorulen = [], set()
    for sayfa in range(sayfa_sayisi):
        v = getir_json("https://store.steampowered.com/search/results/?" + urllib.parse.urlencode({
            "query": "", "start": sayfa * 100, "count": 100, "specials": 1, "category1": 998,
            "sort_by": "Reviews_DESC", "infinite": 1, "cc": "tr", "l": "turkish"}))
        h = v.get("results_html", "")
        for r in re.split(r'(?=<a href="https://store\.steampowered\.com/app/)', h)[1:]:
            app = re.search(r'data-ds-appid="(\d+)"', r)
            pct = re.search(r'data-discount="(\d+)"', r)
            son = re.search(r'data-price-final="(\d+)"', r)
            if not (app and pct and son) or int(pct[1]) < INDIRIM_ESIGI or app[1] in gorulen:
                continue
            gorulen.add(app[1])
            yuzde = int(pct[1]); son_fiyat = int(son[1]) / 100
            ilk = re.search(r'discount_original_price">\$?([\d.,]+)', r)
            normal = float(ilk[1].replace(",", "")) if ilk else round(son_fiyat / (1 - yuzde / 100), 2)
            if son_fiyat <= 0:
                continue  # bedava olanlar zaten ana listede
            baslik = re.search(r'<span class="title">([^<]+)', r)
            img = re.search(r'<img src="([^"]+)"', r)
            puanlar = []
            ipucu = re.search(r'search_review_summary[^"]*" data-tooltip-html="([^"]+)"', r)
            if ipucu:
                t = html.unescape(ipucu[1])
                m = re.search(r"^([^<]+)<br>.*?([\d.,]+) adet kullanıcı incelemesinden %(\d+)", t)
                if m:
                    puanlar.append({"kaynak": "Steam kullanıcıları", "etiket": m[1].strip(), "yuzde": int(m[3]),
                                    "adet": int(re.sub(r"[.,]", "", m[2])), "link": f"https://store.steampowered.com/app/{app[1]}/#app_reviews_hash"})
            cikti.append({
                "magaza": "steam", "baslik": html.unescape(baslik[1]) if baslik else f"Steam #{app[1]}",
                "gorsel": img[1].replace("shared.fastly.", "shared.akamai.").split("?")[0] if img else None,
                "link": f"https://store.steampowered.com/app/{app[1]}/",
                "indirim": yuzde,
                "normal_fiyat": fiyat(normal, "USD", kaynak="Steam (Türkiye bölgesi)"),
                "simdiki_fiyat": fiyat(son_fiyat, "USD", kaynak="Steam (Türkiye bölgesi)"),
                "puanlar": puanlar,
            })
        time.sleep(0.5)
    return cikti


def gog_indirimleri() -> list[dict]:
    """GOG kataloğundaki trend indirimli oyunlardan %75 ve üstü olanlar (Türkiye, TL fiyat)."""
    v = getir_json("https://catalog.gog.com/v1/catalog?" + urllib.parse.urlencode({
        "limit": 100, "order": "desc:trending", "discounted": "eq:true", "productType": "in:game,pack",
        "countryCode": "TR", "locale": "en-US", "currencyCode": "TRY"}))
    cikti = []
    for p in v.get("products") or []:
        fp = p.get("price") or {}
        m = re.match(r"-(\d+)%", fp.get("discount") or "")
        if not m or int(m[1]) < INDIRIM_ESIGI:
            continue
        son = float((fp.get("finalMoney") or {}).get("amount") or 0)
        normal = float((fp.get("baseMoney") or {}).get("amount") or 0)
        if son <= 0 or normal <= 0:
            continue
        puanlar = []
        if p.get("reviewsCount"):
            puanlar.append({"kaynak": "GOG kullanıcıları", "puan": round(p["reviewsRating"] / 10, 1), "olcek": 5,
                            "adet": p["reviewsCount"], "link": f"https://www.gog.com/en/game/{p.get('slug')}#reviews"})
        cikti.append({
            "magaza": "gog", "baslik": p.get("title"), "gorsel": p.get("coverHorizontal"),
            "link": f"https://www.gog.com/en/game/{p.get('slug')}",
            "indirim": int(m[1]),
            "normal_fiyat": fiyat(normal, "TRY", kaynak="GOG (Türkiye)"),
            "simdiki_fiyat": fiyat(son, "TRY", kaynak="GOG (Türkiye)"),
            "turler": ", ".join(g.get("name", "") for g in (p.get("genres") or [])[:3]),
            "puanlar": puanlar,
        })
    return cikti


# ----------------------------------------------------------------- birleştirme
MAGAZA_ADI = {
    "store.steampowered.com": "steam", "store.epicgames.com": "epic", "www.gog.com": "gog",
    "store.ubisoft.com": "ubisoft", "www.ea.com": "ea", "apps.microsoft.com": "microsoft",
    "www.microsoft.com": "microsoft", "store.onstove.com": "stove", "www.indiegala.com": "indiegala",
    "freebies.indiegala.com": "indiegala",
}


def magaza_bul(url: str | None) -> str:
    if not url:
        return "bilinmiyor"
    host = urllib.parse.urlparse(url).netloc.lower()
    if host.endswith(".itch.io"):
        return "itch"
    if host.endswith("indiegala.com"):
        return "indiegala"
    return MAGAZA_ADI.get(host, "diger")


def main(cikti_yolu: str) -> int:
    kur = guvenli("TCMB", tcmb_kuru) or guvenli("Yedek kur", yedek_kur)
    dogrulandi: list[dict] = []
    dogrulanamadi: list[dict] = []
    anahtarlar: set[str] = set()

    def ekle(o: dict, ipucu: dict | None = None):
        k = o["magaza"] + ":" + normal_ad(o["baslik"] or "")
        if k in anahtarlar:
            return
        anahtarlar.add(k)
        gp = (ipucu or {}).get("gp")
        if gp and not o.get("normal_fiyat"):
            usd = gp_dolar(gp.get("worth"))
            if usd:
                o["normal_fiyat"] = fiyat(usd, "USD", kaynak="GamerPower (ABD fiyatı)", yaklasik=True)
        if gp and (not o.get("aciklama") or normal_ad(o["aciklama"]) == normal_ad(o["baslik"] or "")):
            o["aciklama"] = gp_aciklama(gp.get("description"))
            o["aciklama_dil"] = "en"
        if o["magaza"] != "steam":
            appid = guvenli("steam karşılığı", steam_karsiligi_bul, o["baslik"])
            if appid:
                ek = steam_zenginlestir(appid, karsilik=True)
                o["steam_karsiligi"] = ek.get("steam_karsiligi")
                o["puanlar"] = (o.get("puanlar") or []) + [p for p in ek.get("puanlar") or [] if p["kaynak"] not in {q["kaynak"] for q in o.get("puanlar") or []}]
                if not o.get("diller") and ek.get("diller"):
                    o["diller"] = ek["diller"]
                if ek.get("detay"):
                    det = o.setdefault("detay", {})
                    kendi_kaynak = det.get("kaynak")
                    eklendi = False
                    for k2, v2 in ek["detay"].items():
                        if v2 and not det.get(k2) and k2 != "kaynak":
                            det[k2] = v2
                            eklendi = True
                    if not kendi_kaynak:
                        det["kaynak"] = "Steam sürümüne göre"
                    elif eklendi:
                        det["kaynak"] = kendi_kaynak + " ve Steam sürümü"
                # Mağazanın kendi açıklaması Türkçe değilse Steam'in (varsa Türkçe) açıklamasını tercih et
                if ek.get("aciklama") and (o.get("aciklama_dil") != "tr") and (ek.get("aciklama_dil") == "tr" or o["magaza"] in ("epic", "itch")):
                    o["aciklama"], o["aciklama_dil"] = ek["aciklama"], ek["aciklama_dil"]
        if gp:
            o["gamerpower"] = gp.get("gamerpower_url")
            o.setdefault("baslangic", iso(_gp_tarih(gp.get("published_date"))))
        dogrulandi.append(o)

    # 1) Mağazaların kendi listeleri
    epic_simdi, epic_yakinda, epic_sluglar = guvenli("Epic", epic_oyunlari, varsayilan=([], [], set()))
    gog = guvenli("GOG", gog_hediyesi)
    steam_adaylar = guvenli("Steam arama", steam_arama_adaylari, varsayilan=set()) or set()

    # 2) GamerPower adayları (mağaza linkini çöz)
    gp_liste = guvenli("GamerPower", gamerpower_listesi, varsayilan=[]) or []
    gp_hedefler: list[tuple[dict, str | None]] = []
    for g in gp_liste:
        if (g.get("status") or "").lower() != "active":
            continue
        hedef = yonlendirme_hedefi(g.get("open_giveaway_url") or "")
        gp_hedefler.append((g, hedef))
        time.sleep(0.15)

    gp_epic = {}
    for g, hedef in gp_hedefler:
        if magaza_bul(hedef) == "epic":
            m = re.search(r"/p/([^/?#]+)", hedef or "")
            if m:
                gp_epic[m.group(1).lower()] = g

    for o in epic_simdi:
        slug = o["link"].rsplit("/", 1)[-1].lower()
        ekle(o, {"gp": gp_epic.get(slug) or _gp_ada_gore(gp_hedefler, o["baslik"], "epic")})
    if gog:
        ekle({k: v for k, v in gog.items() if not k.startswith("_")}, {"gp": _gp_ada_gore(gp_hedefler, gog["baslik"], "gog")})

    steam_bekleyen: dict[int, dict | None] = {a: None for a in steam_adaylar}
    for g, hedef in gp_hedefler:
        magaza = magaza_bul(hedef)
        ipucu = {
            "gp": g, "baslik": re.sub(r"\s*\((?:[^)]*)\)\s*(Key\s*)?Giveaway\s*$", "", g.get("title", "")).strip(),
            "aciklama": gp_aciklama(g.get("description")), "gorsel": g.get("image") or g.get("thumbnail"),
        }
        if magaza == "steam":
            m = re.search(r"/app/(\d+)", hedef or "")
            if m:
                steam_bekleyen[int(m.group(1))] = ipucu
                continue
        elif magaza == "epic":
            m = re.search(r"/p/([^/?#]+)", hedef or "")
            if m and m.group(1).lower() in epic_sluglar:
                continue  # zaten resmi Epic listesinden doğrulandı
        elif magaza == "gog":
            if gog and gog.get("_slug") and gog["_slug"] in (hedef or "").lower():
                continue
        elif magaza == "itch":
            time.sleep(2)  # itch.io art arda isteklere 429 veriyor
            o = guvenli(f"itch {hedef}", itch_dogrula, hedef, ipucu)
            if o:
                ekle(o, ipucu)
                continue
        if magaza in ("stove", "indiegala", "diger", "bilinmiyor"):
            continue  # takip ettiğimiz PC mağazalarından biri değil (anahtar dağıtan siteler vb.)
        # Doğrulanamayan aday: arayüz "ücretsiz" demez, sadece bildirildiğini söyler.
        dogrulanamadi.append({
            "magaza": magaza,
            "baslik": ipucu["baslik"],
            "aciklama": ipucu["aciklama"],
            "gorsel": ipucu["gorsel"],
            "link": hedef or g.get("open_giveaway_url"),
            "normal_fiyat": fiyat(gp_dolar(g.get("worth")), "USD", kaynak="GamerPower (ABD fiyatı)", yaklasik=True) if gp_dolar(g.get("worth")) else None,
            "bitis_bildirilen": None if (g.get("end_date") or "N/A") == "N/A" else g["end_date"].replace(" ", "T") + "Z",
            "gamerpower": g.get("gamerpower_url"),
            "neden": _neden(magaza, hedef),
        })

    for appid, ipucu in sorted(steam_bekleyen.items()):
        o = guvenli(f"Steam {appid}", steam_dogrula, appid, ipucu)
        time.sleep(0.4)
        if o:
            ekle(o, ipucu)
        elif ipucu:
            dogrulanamadi.append({
                "magaza": "steam", "baslik": ipucu["baslik"], "aciklama": ipucu["aciklama"], "gorsel": ipucu["gorsel"],
                "link": f"https://store.steampowered.com/app/{appid}/", "normal_fiyat": None, "bitis_bildirilen": None,
                "gamerpower": ipucu["gp"].get("gamerpower_url"),
                "neden": "Steam mağazası şu an %100 indirim göstermiyor (bitmiş ya da bölgede geçerli değil olabilir).",
            })

    # Bitiş tarihine göre sırala (en yakın biten üstte)
    dogrulandi.sort(key=lambda o: o.get("bitis") or "9999")
    indirimler = (guvenli("Steam indirimleri", steam_indirimleri, varsayilan=[]) or []) + (guvenli("GOG indirimleri", gog_indirimleri, varsayilan=[]) or [])
    paket = {
        "surum": 1,
        "indirimler": indirimler,
        "son_kontrol": iso(SIMDI),
        "kur": kur,
        "dogrulandi": dogrulandi,
        "yakinda": epic_yakinda,
        "dogrulanamadi": dogrulanamadi,
        "uyarilar": UYARILAR,
        "kaynaklar": ["Epic Games Store", "Steam", "GOG", "itch.io", "GamerPower", "TCMB"],
    }
    with open(cikti_yolu, "w", encoding="utf-8") as f:
        json.dump(paket, f, ensure_ascii=False, indent=1)
    print(f"doğrulandı={len(dogrulandi)} yakında={len(epic_yakinda)} doğrulanamadı={len(dogrulanamadi)} indirim={len(indirimler)} uyarı={len(UYARILAR)}")
    for u in UYARILAR:
        print("  uyarı:", u)
    # Hiçbir mağazadan veri gelmediyse eski veriyi ezmemek için hata kodu ver
    return 0 if (epic_simdi or gog or steam_adaylar or gp_liste) else 2


def _gp_tarih(s: str | None) -> datetime | None:
    try:
        return datetime.strptime(s, "%Y-%m-%d %H:%M:%S").replace(tzinfo=UTC) if s else None
    except ValueError:
        return None


def _gp_ada_gore(hedefler, baslik: str, magaza: str):
    hedef_ad = normal_ad(baslik or "")
    for g, h in hedefler:
        if magaza_bul(h) == magaza and normal_ad(g.get("title", "")) == hedef_ad:
            return g
    return None


def _neden(magaza: str, hedef: str | None) -> str:
    if magaza == "epic":
        return "Epic'in resmi ücretsiz oyun listesinde yok; mağaza sayfası otomatik okunamıyor."
    if magaza == "gog":
        return "GOG ana sayfasındaki hediye bölümünde görünmüyor."
    if magaza == "itch":
        return "itch.io sayfası %100 indirim göstermiyor ya da okunamadı."
    if magaza in ("ubisoft", "ea", "microsoft"):
        return "Bu mağazanın fiyatı otomatik doğrulanamıyor."
    if magaza in ("stove", "indiegala", "diger"):
        return "Takip edilen mağazalardan biri değil; kendi sitesinde kontrol et."
    return "Mağaza bağlantısı çözülemedi."


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "veri.json"))
