// © 2026 Serkan A. Tüm hakları saklıdır.
// Fotoform tarayıcı denemesi: fotoğraf istek kutusuna gider, istekler 10 dakikada bir toplanıp bulut GPU'sunda
// modele çevrilir. Ziyaretçi takip koduyla modeli görür. Fotoğraf seçilince nesne tarayıcıda tanınır (fotoform-tanima.js).
// Dış kütüphane yok; model görüntüleyici sitenin kendi kopyası.
import { tani } from "./fotoform-tanima.js?v=2";
import { renkliModel, hizliSekil } from "./fotoform-hizli.js?v=2";

const API = (document.documentElement.dataset.api || "").replace(/\/$/, "");   // <html data-api="https://…workers.dev">
const LIMIT = 3;
const KEY = "fotoform_dene_kodlar";
const KOD = /^[0-9A-HJKMNP-TV-Z]{8}$/;
const $ = (id) => document.getElementById(id);

let foto = null;
let gonderiliyor = false;
let izleyici = null;
const onizlemeler = new Map();          // kod → hızlı model (nesne adresi): renkli ya da renksiz şekil
const onizlemeRenkli = new Map();       // kod → hızlı model renkli mi (GLB'deki dokudan)
const hazirlar = new Set();             // asıl modeli gösterilen kodlar

function kodlar() {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]").filter((k) => KOD.test(k)); } catch { return []; }
}
function kodEkle(k) {
  try { localStorage.setItem(KEY, JSON.stringify([k, ...kodlar().filter((x) => x !== k)].slice(0, 10))); } catch { /* özel pencere */ }
}
function kalan() { return Math.max(0, LIMIT - kodlar().length); }

function durum(metin, hata = false) {
  const d = $("durum");
  d.textContent = metin;
  d.classList.toggle("hata", hata);
}
function guncelle() {
  const k = kalan();
  $("hak").textContent = k > 0 ? `Bu tarayıcıda kalan deneme: ${k} / ${LIMIT}` :
    "Deneme hakkınız doldu. Sınırsız kullanım için Fotoform programını kullanın.";
  $("gonder").disabled = !API || gonderiliyor || !foto || !$("izin").checked || k <= 0;
  const list = $("gecmis");
  list.replaceChildren();
  for (const kd of kodlar()) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn"; b.textContent = kd;
    b.addEventListener("click", () => izle(kd));
    list.appendChild(b);
  }
  $("gecmis-kutu").hidden = !kodlar().length;
}

function fotoAyarla(blob) {
  foto = blob;
  const img = $("onizleme");
  img.src = URL.createObjectURL(blob);
  img.style.display = "block";
  guncelle();
  taniBaslat(blob);
}

// ---------------------------------------------------------------- tarayıcıda nesne tanıma
const MODEL_INDI = "fotoform_tanima_model2";   // SigLIP 2 (eski CLIP'i indirmiş olmak yeni modeli indirmiş saymaz)
let taniNo = 0;
function modelIndiMi() { try { return localStorage.getItem(MODEL_INDI) === "1"; } catch { return false; } }

function taniYaz(parcalar, sinif = "") {
  const el = $("tanima");
  el.className = "note" + (sinif ? " " + sinif : "");
  el.replaceChildren(...parcalar.map((p) => {
    if (typeof p === "string") return document.createTextNode(p);
    const b = document.createElement("b"); b.textContent = p.kalin; return b;
  }));
  el.hidden = false;
}

async function taniBaslat(blob, zorla = false) {
  const no = ++taniNo;
  const tasarruf = navigator.connection && navigator.connection.saveData;
  if (tasarruf && !zorla && !modelIndiMi()) {       // veri tasarrufu açıksa model kendiliğinden indirilmez
    $("tanima").hidden = true; $("tani-dugme").hidden = false; return;
  }
  $("tani-dugme").hidden = true;
  taniYaz(["Fotoğraftaki nesne tarayıcınızda tanınıyor…"]);
  try {
    const r = await tani(blob, (y) => {
      if (no === taniNo) taniYaz([`Tanıma modeli indiriliyor (yalnızca ilk seferde, ~95 MB): %${y}`]);
    });
    if (no !== taniNo) return;
    try { localStorage.setItem(MODEL_INDI, "1"); } catch { /* özel pencere */ }
    if (r.red) {
      taniYaz(["Bu fotoğraf ", { kalin: r.ad }, " gibi görünüyor. En iyi sonuç için tek bir nesnenin, sade arka planlı " +
        "fotoğrafını kullanın; yine de gönderebilirsiniz."], "uyari");
    } else if (r.emin) {
      taniYaz([r.olasilik < 0.5 ? "Büyük olasılıkla: " : "Tanınan nesne: ", { kalin: r.ad },
        ". Tanıma tarayıcınızda yapıldı; fotoğraf bunun için hiçbir yere gönderilmedi."]);
    } else {
      const adlar = r.ilk3.map((x) => x.ad);
      const parca = ["Nesneden emin olamadım. En yakın tahminler: "];
      adlar.forEach((a, i) => { parca.push({ kalin: a }); if (i < adlar.length - 1) parca.push(i === adlar.length - 2 ? " ya da " : ", "); });
      parca.push(". Model yine de üretilebilir.");
      taniYaz(parca);
    }
  } catch (e) {
    if (no !== taniNo || /yeni fotoğraf/.test(String(e && e.message))) return;
    taniYaz(["Bu tarayıcıda nesne tanıma çalışmadı; fotoğrafı yine de gönderebilirsiniz."]);
  }
}

// Büyük fotoğrafı tarayıcıda küçült (en uzun kenar 1600 px, JPEG): hızlı yükleme, 8 MB sınırına takılmaz.
async function kucult(blob) {
  try {
    const bmp = await createImageBitmap(blob);
    const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
  } catch { return blob; }
}

$("dosya").addEventListener("change", (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  if (!f.type.startsWith("image/")) { durum("Lütfen bir fotoğraf dosyası seçin.", true); return; }
  fotoAyarla(f);
});
$("ornek").addEventListener("click", async () => {
  try { fotoAyarla(await (await fetch("../assets/img/foto3d-termos-foto.jpg")).blob()); }
  catch { durum("Örnek fotoğraf yüklenemedi.", true); }
});
$("izin").addEventListener("change", guncelle);
$("tani-dugme").addEventListener("click", () => { if (foto) taniBaslat(foto, true); });

async function gonder() {
  if (gonderiliyor || !foto || kalan() <= 0) return;
  gonderiliyor = true; guncelle();
  try {
    durum("Fotoğraf gönderiliyor…");
    const veri = await kucult(foto);
    const r = await fetch(API + "/istek", { method: "POST", headers: { "Content-Type": veri.type || "image/jpeg" }, body: veri });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.kod) throw new Error(j.hata || "İstek kutusuna ulaşılamadı.");
    kodEkle(j.kod);
    izle(j.kod);
    hizliBaslat(veri, j.kod);
  } catch (e) {
    durum(e.message || String(e), true);
  } finally {
    gonderiliyor = false; guncelle();
  }
}
$("gonder").addEventListener("click", gonder);

function bicim(d) {
  if (d.durum === "bekliyor" && d.mesaj) return d.mesaj + " Bu sayfayı kapatabilirsiniz, kodunuz kayıtlı.";
  if (d.durum === "bekliyor") return `Sırada${d.sira ? ` (${d.sira}. sıra)` : ""}. İstekler 10 dakikada bir GPU'ya gönderilir; model genelde 10-30 dakikada hazır olur. Bu sayfayı kapatabilirsiniz, kodunuz kayıtlı.`;
  if (d.durum === "isleniyor") {
    const dk = d.zaman ? Math.max(0, Math.round((Date.now() - d.zaman) / 60000)) : 0;
    if (d.asama === "sirada") return `GPU sırasında bekliyor · ${dk} dakikadır. Ücretsiz GPU'lar şu an dolu; sıra gelince üretim kendiliğinden başlar. 2 saat içinde başlamazsa istek kapanır ve hakkınız iade edilir. Bu sayfayı kapatabilirsiniz, kodunuz kayıtlı.`;
    if (d.asama === "calisiyor") return `Üretiliyor · ${dk} dakikadır (GPU'da çalışıyor, genelde 10-30 dakika)…`;
    if (dk >= 40) return `Üretiliyor · ${dk} dakikadır. Ücretsiz GPU sırası şu an yoğun. 2 saat içinde başlamazsa istek kapanır ve hakkınız iade edilir. Bu sayfayı kapatabilirsiniz, kodunuz kayıtlı.`;
    return `Üretiliyor${dk ? ` · ${dk} dakikadır` : ""} (ücretsiz bulut GPU'su, genelde 10-30 dakika)…`;
  }
  if (d.durum === "hata") return d.mesaj || "Bu fotoğraftan model üretilemedi.";
  return "";
}

async function izle(kod) {
  clearTimeout(izleyici);
  if ($("kod").textContent !== kod) {             // başka koda geçildi: eski modelin düğmesi ve görüntüsü kalmasın
    $("indir").hidden = true; hizliYaz("");
    if (!onizlemeler.has(kod)) { $("sonuc").removeAttribute("src"); $("sonuc").style.display = "none"; }
  }
  $("kod").textContent = kod;
  $("kod-kutu").hidden = false;
  if (!API) return;
  try {
    const r = await fetch(`${API}/durum/${kod}`, { cache: "no-store" });
    const d = await r.json();
    if (!r.ok) { durum(d.hata || "Durum alınamadı.", true); return; }
    if (d.durum === "hazir") return goster(kod);
    if (d.onizleme && !onizlemeler.has(kod)) await onizlemeIndir(kod);
    durum(bicim(d), d.durum === "hata" && !onizlemeler.has(kod));    // hızlı model elde varsa kırmızı hata değil
    onizlemeGoster(kod, d.durum === "hata");
    if (d.durum !== "hata") izleyici = setTimeout(() => izle(kod), 30000);
  } catch {
    durum("İstek kutusuna ulaşılamadı. Biraz sonra yeniden denenecek.", true);
    izleyici = setTimeout(() => izle(kod), 60000);
  }
}

// ---------------------------------------------------------------- hızlı önizleme (GPU sırası beklenirken)
function hizliYaz(metin) { const el = $("hizli"); el.textContent = metin; el.hidden = !metin; }

// Önizleme kodla sunucuda saklanır: sayfa kapansa ya da GPU sonucu hiç gelmese de kodla yeniden açılır.
async function onizlemeIndir(kod) {
  try {
    const r = await fetch(`${API}/onizleme/${kod}`, { cache: "no-store" });
    if (r.ok) await onizlemeKoy(kod, await r.blob());
  } catch { /* önizleme yoksa yalnız durum gösterilir */ }
}

// GLB'de doku (görsel) varsa model renklidir; dosyanın kendisinden okunur.
async function onizlemeKoy(kod, blob) {
  let renkli = false;
  try {
    const b = await blob.arrayBuffer(), dv = new DataView(b);
    const js = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, dv.getUint32(12, true))));
    renkli = (js.images || []).length > 0 && (js.textures || []).length > 0;
  } catch { /* okunamazsa renksiz sayılır */ }
  onizlemeRenkli.set(kod, renkli);
  onizlemeler.set(kod, URL.createObjectURL(blob));
}

function onizlemeGoster(kod, sonuncu = false) {
  const u = onizlemeler.get(kod);
  if (!u || hazirlar.has(kod) || $("kod").textContent !== kod) return;
  const mv = $("sonuc");
  const yaz = (renkli) => {
    const a = $("indir"); a.href = u; a.download = `fotoform_${kod}_hizli.glb`; a.textContent = "Hızlı modeli indir (GLB)"; a.hidden = false;
    const tur = renkli ? "renkli hızlı model" : "renksiz şekil önizlemesi";
    hizliYaz(sonuncu
      ? `GPU'daki ayrıntılı model gelmedi, ama fotoğrafınızın ${renkli ? "renkli hızlı modeli" : tur} hazır: döndürüp inceleyebilir, GLB olarak indirebilirsiniz.`
      : `Gördüğünüz ${tur}. GPU'daki daha ayrıntılı model hazır olursa burada kendiliğinden değişecek.`);
  };
  if (mv.src !== u) {
    if (!onizlemeRenkli.get(kod)) mv.addEventListener("load", () => {   // renksiz ağ beyaz parlar: mat gri ki biçimi okunsun
      try { for (const m of mv.model.materials) { const p = m.pbrMetallicRoughness; p.setBaseColorFactor([0.62, 0.64, 0.68, 1]); p.setMetallicFactor(0); p.setRoughnessFactor(0.7); } } catch { /* eski görüntüleyici */ }
    }, { once: true });
    mv.src = u; mv.style.display = "block";
  }
  yaz(!!onizlemeRenkli.get(kod));
}

async function hizliBaslat(veri, kod) {
  const bildir = (m) => { if ($("kod").textContent === kod && !hazirlar.has(kod)) hizliYaz(`Hızlı model hazırlanıyor: ${m}…`); };
  hizliYaz("Hızlı model hazırlanıyor (genelde 10-60 saniye)…");
  try {
    let glb;
    try { glb = await renkliModel(veri, bildir); }               // renkli, birkaç saniye
    catch { glb = await hizliSekil(veri, bildir); }               // olmazsa renksiz şekil
    await onizlemeKoy(kod, glb);
    onizlemeGoster(kod);
    fetch(`${API}/onizleme/${kod}`, { method: "PUT", headers: { "Content-Type": "model/gltf-binary" }, body: glb }).catch(() => {});
  } catch {
    if ($("kod").textContent === kod && !onizlemeler.has(kod)) hizliYaz("");   // kota dolu ya da alan kapalı: yalnız sıra
  }
}

async function goster(kod) {
  durum("Model indiriliyor…");
  const r = await fetch(`${API}/model/${kod}`, { cache: "no-store" });
  if (!r.ok) { durum("Model indirilemedi.", true); return; }
  const yerel = URL.createObjectURL(await r.blob());
  const mv = $("sonuc");
  mv.src = yerel; mv.style.display = "block";
  hazirlar.add(kod); hizliYaz("");
  const a = $("indir"); a.href = yerel; a.download = `fotoform_${kod}.glb`; a.textContent = "GLB olarak indir"; a.hidden = false;
  durum("Hazır. Fareyle ya da parmağınızla döndürebilirsiniz. Model 7 gün saklanır.");
}

$("kod-ac").addEventListener("click", () => {
  const k = ($("kod-gir").value || "").trim().toUpperCase();
  if (KOD.test(k)) izle(k); else durum("Kod 8 karakter olmalı (ör. 7KX2M9QD).", true);
});

if (!API) durum("Deneme kutusu henüz açılmadı. Yakında burada olacak.", true);
guncelle();
const ilk = (new URLSearchParams(location.search).get("kod") || "").toUpperCase();
if (KOD.test(ilk)) izle(ilk);
else if (kodlar().length) izle(kodlar()[0]);
