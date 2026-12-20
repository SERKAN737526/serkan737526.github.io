#!/usr/bin/env python3
"""Bedava Oyun Radarı: arşiv.

- Her taramada şu an bedava olan oyunları arşive işler (ilk ve son görülme zamanı).
- Süresi biten bedavalar "Kaçırdıkların" listesine düşer; silinmez.
- Her oyuna, kayıtlarımıza göre daha önce kaç kez bedava olduğu yazılır.

Kullanım:  python3 araclar/arsiv.py veri.json arsiv.json
"""
from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timezone

UTC = timezone.utc
SIMDI = datetime.now(UTC)
MAGAZA_ADI = {"steam": "Steam", "epic": "Epic Games", "gog": "GOG", "itch": "itch.io"}
SAKLANAN = ("magaza", "baslik", "link", "gorsel", "normal_fiyat", "tur", "turler", "bitis", "baslangic", "aciklama")


def normal_ad(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", (s or "").lower())


def iso(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def oku(dt: str | None) -> datetime | None:
    if not dt:
        return None
    try:
        return datetime.fromisoformat(dt.replace("Z", "+00:00"))
    except ValueError:
        return None


def anahtar(o: dict) -> str:
    """Bir bedava dağıtımını tanımlar: aynı oyun, aynı mağaza, aynı bitiş günü."""
    gun = (o.get("bitis") or o.get("baslangic") or iso(SIMDI))[:10]
    return f"{o.get('magaza')}:{normal_ad(o.get('baslik'))}:{gun}"


def main(veri_yolu: str, arsiv_yolu: str) -> int:
    veri = json.load(open(veri_yolu, encoding="utf-8"))
    try:
        arsiv = json.load(open(arsiv_yolu, encoding="utf-8"))
        ilk_calisma = False
    except (FileNotFoundError, json.JSONDecodeError):
        arsiv = {"baslangic": iso(SIMDI), "kayitlar": {}}
        ilk_calisma = True
    kayitlar = arsiv.setdefault("kayitlar", {})

    yeniler = []
    simdiki = set()
    anahtarlar = {}
    for o in veri.get("dogrulandi") or []:
        k = anahtar(o)
        if not (o.get("bitis") or o.get("baslangic")):
            # Tarihi bilinmeyen dağıtım her gün yeni kayıt sayılmasın: hâlâ süren kaydı sürdür.
            onek = f"{o.get('magaza')}:{normal_ad(o.get('baslik'))}:"
            for kk, x in kayitlar.items():
                son = oku(x.get("son_goruldu"))
                if kk.startswith(onek) and not x.get("bitis") and son and (SIMDI - son).total_seconds() <= 6 * 3600:
                    k = kk
                    break
        simdiki.add(k)
        anahtarlar[id(o)] = k
        kayit = kayitlar.get(k)
        if not kayit:
            kayit = {"ilk_goruldu": iso(SIMDI)}
            yeniler.append(o)
        kayit.update({a: o.get(a) for a in SAKLANAN if o.get(a) is not None})
        kayit["son_goruldu"] = iso(SIMDI)
        kayitlar[k] = kayit

    # Geçmiş: aynı oyun (mağazadan bağımsız) daha önce kaç kez bedava oldu
    for o in veri.get("dogrulandi") or []:
        ad, k = normal_ad(o.get("baslik")), anahtarlar[id(o)]
        onceki = [x for kk, x in kayitlar.items() if kk != k and normal_ad(x.get("baslik")) == ad]
        o["gecmis"] = {
            "onceki_sayi": len(onceki),
            "son": max((x.get("bitis") or x.get("son_goruldu") for x in onceki), default=None),
            "magazalar": sorted({MAGAZA_ADI.get(x.get("magaza"), x.get("magaza")) for x in onceki}),
        }

    # Kaçırdıkların: listede artık olmayan ya da süresi biten dağıtımlar (en yeniler önce)
    kacan = []
    for k, x in kayitlar.items():
        bitis = oku(x.get("bitis"))
        son = oku(x.get("son_goruldu")) or SIMDI
        # Süresi dolduysa ya da 6 saattir hiçbir taramada görünmediyse (erken bitti) arşive düşer.
        # Tek bir taramada kaynak geçici olarak cevap vermezse yanlışlıkla arşive atılmasın diye 6 saat beklenir.
        bitti = (bitis is not None and bitis <= SIMDI) or (k not in simdiki and (SIMDI - son).total_seconds() > 6 * 3600)
        if bitti:
            kacan.append(dict(x, bitti=x.get("bitis") or x.get("son_goruldu")))
    kacan.sort(key=lambda x: x.get("bitti") or "", reverse=True)
    for x in kacan:
        ad = normal_ad(x.get("baslik"))
        x["toplam_sayi"] = sum(1 for y in kayitlar.values() if normal_ad(y.get("baslik")) == ad)
    veri["arsiv"] = kacan[:120]
    veri["arsiv_baslangic"] = arsiv.get("baslangic")
    veri["yeni_sayisi"] = 0 if ilk_calisma else len(yeniler)

    json.dump(veri, open(veri_yolu, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(arsiv, open(arsiv_yolu, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"arşiv: {len(kayitlar)} kayıt, {len(kacan)} biten, {len(yeniler)} yeni{' (ilk çalışma)' if ilk_calisma else ''}")
    return 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:3]))
