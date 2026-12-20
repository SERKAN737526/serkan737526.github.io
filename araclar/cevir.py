#!/usr/bin/env python3
"""Bedava Oyun Radarı: İngilizce oyun açıklamalarını Türkçeye çevirir.

Ücretsiz ve açık kaynak bir model kullanır: Helsinki-NLP/opus-mt-tc-big-en-tr
(CC BY 4.0, https://huggingface.co/Helsinki-NLP/opus-mt-tc-big-en-tr). Model
GitHub Actions makinesinde çalışır; hiçbir ücretli çeviri servisi kullanılmaz.

Çeviriler önbellekte tutulur: aynı metin bir daha çevrilmez, model yalnızca
yeni bir açıklama geldiğinde yüklenir.

Kullanım:  python3 araclar/cevir.py veri.json ceviri-onbellek.json
"""
from __future__ import annotations

import hashlib
import json
import re
import sys

MODEL = "Helsinki-NLP/opus-mt-tc-big-en-tr"
BOLUMLER = ("dogrulandi", "yakinda", "dogrulanamadi")
# Büyük harfle yazılmış ama özel ad olmayan sıradan kelimeler (bunlar çevrilsin)
SIRADAN_BUYUK = {"PLEASE", "NOTE", "NEW", "FREE", "NOW", "THE", "AND", "FOR", "YOU", "ALL", "NOT", "DLC", "PC"}


def anahtar(metin: str) -> str:
    return hashlib.sha1(metin.encode("utf-8")).hexdigest()[:16]


def korunacaklar(metin: str, baslik: str) -> list[str]:
    """Çevrilmemesi gereken özel adlar: oyunun adı ve tamamı büyük harfli kelimeler."""
    adaylar = set()
    if baslik and baslik in metin:
        adaylar.add(baslik)
    for k in re.findall(r"\b[A-Z][A-Z0-9]{2,}\b", metin):
        if k not in SIRADAN_BUYUK:
            adaylar.add(k)
    return sorted(adaylar, key=len, reverse=True)


class Cevirmen:
    def __init__(self):
        from transformers import MarianMTModel, MarianTokenizer  # yalnızca gerektiğinde yüklenir
        self.tok = MarianTokenizer.from_pretrained(MODEL)
        self.model = MarianMTModel.from_pretrained(MODEL)

    def cevir(self, metin: str, baslik: str) -> str:
        koru = korunacaklar(metin, baslik)
        yer = {}
        for i, k in enumerate(koru):
            isaret = f"Zq{i}x"
            yer[isaret] = k
            metin = metin.replace(k, isaret)
        cumleler = [c for c in re.split(r"(?<=[.!?])\s+", metin) if c.strip()]
        girdi = self.tok(cumleler, return_tensors="pt", padding=True, truncation=True)
        cikti = self.model.generate(**girdi, num_beams=4, max_new_tokens=256)
        sonuc = " ".join(self.tok.batch_decode(cikti, skip_special_tokens=True))
        for isaret, k in yer.items():
            sonuc = re.sub(re.escape(isaret), k, sonuc, flags=re.I)
        # Model bir işareti bozduysa (ör. Zq0x'i çevirdiyse) güvenli tarafta kal: çeviriyi kullanma
        if re.search(r"zq\d", sonuc, re.I):
            raise ValueError("özel ad korunamadı")
        return sonuc.strip()


def main(veri_yolu: str, onbellek_yolu: str) -> int:
    with open(veri_yolu, encoding="utf-8") as f:
        veri = json.load(f)
    try:
        with open(onbellek_yolu, encoding="utf-8") as f:
            onbellek = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        onbellek = {}

    bekleyen = []
    for bolum in BOLUMLER:
        for o in veri.get(bolum) or []:
            if o.get("aciklama") and o.get("aciklama_dil", "en") == "en":
                bekleyen.append(o)

    cevirmen = None
    yeni = 0
    # (sözlük, metin alanı, dil alanı) üçlüleri: kısa açıklama + büyüyen karttaki uzun açıklama
    isler = [(o, "aciklama", "aciklama_dil") for o in bekleyen] + _uzunlar(veri)
    for o, alan, dil_alani in isler:
        k = anahtar(o[alan])
        if k not in onbellek:
            if cevirmen is None:
                cevirmen = Cevirmen()
            try:
                onbellek[k] = cevirmen.cevir(o[alan], o.get("baslik") or o.get("_baslik") or "")
                yeni += 1
            except Exception as e:  # çevrilemezse orijinal İngilizce kalır
                print("çevrilemedi:", o.get("baslik") or o.get("_baslik"), e)
                continue
        o[alan + "_orijinal"] = o[alan]
        o[alan] = onbellek[k]
        o[dil_alani] = "tr"
        o["makine_cevirisi" if alan == "aciklama" else alan + "_makine"] = True
    for bolum in BOLUMLER:
        for o in veri.get(bolum) or []:
            (o.get("detay") or {}).pop("_baslik", None)

    with open(veri_yolu, "w", encoding="utf-8") as f:
        json.dump(veri, f, ensure_ascii=False, indent=1)
    with open(onbellek_yolu, "w", encoding="utf-8") as f:
        json.dump(onbellek, f, ensure_ascii=False, indent=1)
    print(f"çeviri: {len(bekleyen)} açıklama, {yeni} yeni çeviri, önbellekte {len(onbellek)}")
    return 0


def _uzunlar(veri: dict) -> list:
    isler = []
    for bolum in BOLUMLER:
        for o in veri.get(bolum) or []:
            d = o.get("detay") or {}
            if d.get("uzun_aciklama") and d.get("uzun_aciklama_dil", "en") == "en":
                d["_baslik"] = o.get("baslik") or ""
                isler.append((d, "uzun_aciklama", "uzun_aciklama_dil"))
    return isler


def gerekli_mi(veri_yolu: str, onbellek_yolu: str) -> int:
    """Çıkış kodu 0: yeni çeviri gerekiyor (modeli kur), 1: gerekmiyor."""
    veri = json.load(open(veri_yolu, encoding="utf-8"))
    try:
        onbellek = json.load(open(onbellek_yolu, encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        onbellek = {}
    for bolum in BOLUMLER:
        for o in veri.get(bolum) or []:
            if o.get("aciklama") and o.get("aciklama_dil", "en") == "en" and anahtar(o["aciklama"]) not in onbellek:
                return 0
    for d, alan, _ in _uzunlar(veri):
        if anahtar(d[alan]) not in onbellek:
            return 0
    return 1


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--gerekli-mi":
        sys.exit(gerekli_mi(sys.argv[2], sys.argv[3]))
    sys.exit(main(sys.argv[1], sys.argv[2]))
