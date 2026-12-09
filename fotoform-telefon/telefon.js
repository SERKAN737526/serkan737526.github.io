// Fotoform Telefon: fotoğrafı eşlenmiş anahtarla gönderir, bilgisayarda üretilen modeli gösterir.
// Anahtar QR adresinin # kısmında gelir (sunucuya gitmez) ve yalnızca bu telefonda saklanır.
// İnternet yoksa fotoğraflar telefonda bekler, bağlantı gelince kendiliğinden gönderilir.
const KUTU = "fotoform-paylasilan";
const $ = (id) => document.getElementById(id);
const KOD = /^[0-9A-HJKMNP-TV-Z]{8}$/;
const EN_UZUN = 2048;
const SET = "application/x-fotoform-set";   // aynı nesnenin birden çok karesi: tek istek, tek model (FFS1 kabı)

function oku(k, v) { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } }
function yaz(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* dolu */ } }

// --- eşleşme
(function eslestir() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("k") && h.get("w")) {
    yaz("ff_tel", { k: h.get("k"), w: h.get("w").replace(/\/$/, "") });
    history.replaceState(null, "", location.pathname);
  }
})();
const TEL = oku("ff_tel", null);
const UYGULAMA = /FotoformApp\//.test(navigator.userAgent);   // Android uygulamasının içinde mi?
const bagli = !!(TEL && TEL.k && /^https:\/\//.test(TEL.w || ""));
$("eslesmedi").style.display = bagli ? "none" : "block";
$("ana").hidden = !bagli;
if (!UYGULAMA && !window.matchMedia("(display-mode: standalone)").matches) $("kur").style.display = "block";
if (UYGULAMA) $("eslesmedi-not").textContent = "Bilgisayarda Fotoform'u açın: Otomasyon → Telefonu bağla. Çıkan QR kodu telefonun kamerasıyla okutun; bu uygulama açılır ve bir kez eşlenir. Kamera tarayıcıda açarsa sayfadaki \"Uygulamaya bağla\" düğmesine dokunun.";
// Tarayıcıda eşlendiyse ve telefon Android ise: anahtarı uygulamaya da ver (bir kez)
if (bagli && !UYGULAMA && /Android/i.test(navigator.userAgent)) {
  const q = new URLSearchParams({ k: TEL.k, w: TEL.w }).toString();
  $("uygulama").href = `intent://esle?${q}#Intent;scheme=fotoform;package=io.github.serkan737526.fotoform;end`;
  $("uygulama-kutu").hidden = false;
}
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

function durum(t, kotu = false) { $("durum").textContent = t; $("durum").className = kotu ? "kotu" : ""; }

// --- kayıtlar (son 30 gönderim)
const kayitlar = () => oku("ff_tel_liste", []);
const kayitYaz = (l) => yaz("ff_tel_liste", l.slice(0, 30));

// --- fotoğrafı küçült (hızlı gönderim, 8 MB sınırı) + küçük önizleme
async function hazirla(dosya) {
  const bmp = await createImageBitmap(dosya, { imageOrientation: "from-image" });
  const o = Math.min(1, EN_UZUN / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * o); c.height = Math.round(bmp.height * o);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
  const k = document.createElement("canvas");
  const ko = 96 / Math.max(c.width, c.height);
  k.width = Math.round(c.width * ko); k.height = Math.round(c.height * ko);
  k.getContext("2d").drawImage(c, 0, 0, k.width, k.height);
  return { blob, onizleme: k.toDataURL("image/jpeg", 0.7) };
}

// --- bekleyen kutusu: çekilen/paylaşılan her fotoğraf önce telefona konur, sonra gönderilir
async function kutuyaKoy(dosyalar) {
  const kutu = await caches.open(KUTU);
  let i = 0;
  for (const f of dosyalar) {
    if (!f.type.startsWith("image/")) continue;
    await kutu.put(`./bekleyen/${Date.now()}-${i++}`, new Response(f, { headers: { "Content-Type": f.type } }));
  }
}

let gonderiyor = false;
async function gonder() {
  if (!bagli || gonderiyor) return;
  gonderiyor = true;
  let tekrar = false;
  try {
    const kutu = await caches.open(KUTU);
    const anahtarlar = await kutu.keys();
    let n = 0;
    for (const istek of anahtarlar) {
      const yanit = await kutu.match(istek);
      if (!yanit) continue;
      const tur = yanit.headers.get("Content-Type") || "image/jpeg";
      const set = tur === SET;
      const adet = parseInt(yanit.headers.get("X-Adet") || "1", 10) || 1;
      let h;
      if (set) {
        h = { blob: await yanit.blob(), onizleme: yanit.headers.get("X-Onizleme") || "" };
        durum(`Gönderiliyor… (${adet} kare, ${(h.blob.size / 1048576).toFixed(1)} MB)`);
      } else {
        const dosya = new File([await yanit.blob()], "foto", { type: tur });
        durum(`Gönderiliyor… (${anahtarlar.length - n} fotoğraf)`);
        try { h = await hazirla(dosya); } catch { await kutu.delete(istek); durum("Bu dosya okunamadı.", true); continue; }
      }
      let r;
      try {
        r = await fetch(`${TEL.w}/telefon/istek`, { method: "POST", body: h.blob,
          headers: { "Content-Type": set ? SET : "image/jpeg", Authorization: "Bearer " + TEL.k } });
      } catch {
        durum("İnternet yok: fotoğraflar telefonda bekliyor, bağlantı gelince kendiliğinden gönderilecek.", true);
        return;
      }
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) { durum(j.hata || "Eşleşme geçersiz; programda QR kodu yeniden okutun.", true); return; }
      if (r.status === 413 || r.status === 415) { await kutu.delete(istek); durum(j.hata || "Bu gönderi kabul edilmedi.", true); continue; }
      if (!r.ok || !KOD.test(j.kod || "")) { durum(j.hata || "Gönderilemedi; biraz sonra yeniden denenecek.", true); return; }
      await kutu.delete(istek);
      kayitYaz([{ kod: j.kod, zaman: Date.now(), onizleme: h.onizleme, durum: "telefon",
                  adet: set ? adet : 1, tur: set ? (yanit.headers.get("X-Tur") || "") : "" }, ...kayitlar()]);
      n++;
      ciz();
    }
    if (n) durum(`${n} gönderi bilgisayara ulaştı.`);
    tekrar = (await kutu.keys()).length > 0;        // gönderim sürerken yeni kare çekildiyse onu da gönder
  } finally {
    gonderiyor = false;
    if (tekrar) setTimeout(gonder, 200);
  }
}

// --- liste ve durum takibi
const METIN = {
  telefon: "Bilgisayara ulaştı; Fotoform açıkken 1-2 dakikada üretilir.",
  isleniyor: "Bilgisayarda 3D modele çevriliyor…",
  hazir: "Hazır",
};
function saat(t) { return new Date(t).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); }

function ciz() {
  const l = kayitlar();
  const ul = $("liste");
  ul.textContent = "";
  for (const k of l) {
    const d = document.createElement("div"); d.className = "oge";
    const img = document.createElement("img"); img.src = k.onizleme || "simge-192.png"; img.alt = "";
    const sag = document.createElement("div");
    const b = document.createElement("b");
    b.textContent = saat(k.zaman) + (k.adet > 1 ? ` · ${k.adet} kare, tek model` : "");
    const s = document.createElement("small");
    s.textContent = k.durum === "hata" ? (k.mesaj || "Üretilemedi.") : (METIN[k.durum] || "Bekliyor");
    if (k.durum === "hazir") s.className = "hazir";
    if (k.durum === "hata") s.className = "hata";
    sag.append(b, s);
    if (k.durum === "hazir") {
      const e = document.createElement("div"); e.className = "eylem";
      const g = document.createElement("button"); g.type = "button"; g.textContent = "3B gör";
      g.addEventListener("click", () => goster(k.kod));
      e.append(g); sag.append(e);
    }
    d.append(img, sag); ul.append(d);
  }
}

async function takip() {
  if (!bagli) return;
  const l = kayitlar();
  let degisti = false;
  for (const k of l) {
    if (k.durum === "hazir" || k.durum === "hata" || Date.now() - k.zaman > 7 * 86400e3) continue;
    try {
      const r = await fetch(`${TEL.w}/durum/${k.kod}`, { cache: "no-store" });
      if (r.status === 404) { k.durum = "hata"; k.mesaj = "Sunucuda bulunamadı (7 günden eski)."; degisti = true; continue; }
      const j = await r.json();
      if (j.durum && (j.durum !== k.durum || (j.mesaj || "") !== (k.mesaj || ""))) { k.durum = j.durum; k.mesaj = j.mesaj || ""; degisti = true; }
    } catch { break; }
  }
  if (degisti) { kayitYaz(l); ciz(); }
}

let modelAdres = "";
async function goster(kod) {
  durum("Model indiriliyor…");
  const r = await fetch(`${TEL.w}/model/${kod}`, { cache: "no-store" }).catch(() => null);
  if (!r || !r.ok) { durum("Model indirilemedi.", true); return; }
  if (modelAdres) URL.revokeObjectURL(modelAdres);
  modelAdres = URL.createObjectURL(await r.blob());
  $("mv").src = modelAdres;
  $("indir").href = modelAdres; $("indir").download = `fotoform_${kod}.glb`;
  $("gorunum").style.display = "flex";
  durum("");
}
$("kapat").addEventListener("click", () => { $("gorunum").style.display = "none"; });

// --- Android uygulamasından gelen fotoğraf ("Paylaş → Fotoform"): önce telefonda saklanır, sonra gönderilir
window.fotoformAl = async (b64) => {
  const ikili = atob(b64);
  const u8 = new Uint8Array(ikili.length);
  for (let i = 0; i < ikili.length; i++) u8[i] = ikili.charCodeAt(i);
  await kutuyaKoy([new File([u8], "foto.jpg", { type: "image/jpeg" })]);
  gonder();
};

// --- uygulama içi kamera: deklanşöre her dokunuş bir kare (onay sormaz)
// Tek tek: her kare ayrı model. Çok açı: ön / yan / arka / öteki yan → tek model. Tarama: nesnenin çevresinde tur → tek model.
// Açı adları bilgisayardaki çoklu görünüm modelinin adlarıdır: önden sağa doğru dönünce görünen yan "left".
const ACILAR = [["front", "1/4 · Önden çekin"], ["left", "2/4 · Sağa doğru dönün, yandan çekin"],
                ["back", "3/4 · Arkasından çekin"], ["right", "4/4 · Öteki yanından çekin"]];
const TARAMA_ARALIK = 450, TARAMA_EN_COK = 48, TARAMA_EN_AZ = 8;
let akis = null, kip = "tek", kareler = [], nokta = null, taramaZ = null, tekSayi = 0;

function u32(n) { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; }
function setYap(meta, bloblar) {
  const m = new TextEncoder().encode(JSON.stringify(meta));
  const p = [new TextEncoder().encode("FFS1"), u32(m.length), m];
  for (const b of bloblar) p.push(u32(b.size), b);
  return new Blob(p, { type: SET });
}

// Videonun o anki karesi: { blob, onizleme }
async function kareAl(enUzun, kalite) {
  const v = $("vid");
  if (!v.videoWidth) return null;
  const o = Math.min(1, enUzun / Math.max(v.videoWidth, v.videoHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(v.videoWidth * o); c.height = Math.round(v.videoHeight * o);
  c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", kalite));
  if (!blob) return null;
  const k = document.createElement("canvas");
  const ko = 96 / Math.max(c.width, c.height);
  k.width = Math.round(c.width * ko); k.height = Math.round(c.height * ko);
  k.getContext("2d").drawImage(c, 0, 0, k.width, k.height);
  return { blob, onizleme: k.toDataURL("image/jpeg", 0.7) };
}

function cakar() { const c = $("cakar"); c.style.transition = "none"; c.style.opacity = ".55"; requestAnimationFrame(() => { c.style.transition = ""; c.style.opacity = "0"; }); }

function kipCiz() {
  for (const b of document.querySelectorAll("#cekim .kipler button")) b.classList.toggle("secili", b.dataset.kip === kip);
  const n = kareler.length;
  let ipucu = "", sayac = "";
  if (kip === "tek") {
    ipucu = "Her dokunuş ayrı bir model olur." + (nokta ? "" : " Nesne ortada değilse üstüne dokunun.");
    sayac = tekSayi ? `${tekSayi} gönderildi` : "";
  } else if (kip === "acilar") {
    ipucu = n < 4 ? ACILAR[n][1] : "";
    sayac = n ? `${n}/4 kare` : "Tek model";
  } else {
    ipucu = taramaZ ? "Sağa doğru yürüyerek nesnenin etrafında tam bir tur atın; bitince düğmeye dokunun."
      : (n ? (n < TARAMA_EN_AZ ? `En az ${TARAMA_EN_AZ} kare gerekli; yeniden başlatın.` : "Tur tamamsa Gönder'e dokunun.")
           : "Nesnenin önünde durun, düğmeye dokunun ve sağa doğru yürüyerek etrafında tam bir tur atın.");
    sayac = n ? `${n} kare` : "Tek model";
  }
  $("c-ipucu").textContent = ipucu;
  $("c-sayac").textContent = sayac;
  $("deklansor").classList.toggle("kayit", !!taramaZ);
  $("c-gonder").hidden = taramaZ || !((kip === "acilar" && n >= 2) || (kip === "tarama" && n >= TARAMA_EN_AZ));
}

function taramaDur() { if (taramaZ) { clearInterval(taramaZ); taramaZ = null; } }

function kipSec(yeni) {
  taramaDur();
  kip = yeni; kareler = [];
  kipCiz();
}

async function setGonder() {
  taramaDur();
  await cekiyor;                       // son dokunuşun karesi hâlâ hazırlanıyorsa bekle
  if (kareler.length < 2) return;
  const meta = { tur: kip };
  if (kip === "acilar") meta.acilar = kareler.map((k) => k.aci);
  if (nokta) meta.nokta = [+nokta.x.toFixed(4), +nokta.y.toFixed(4)];
  const blob = setYap(meta, kareler.map((k) => k.blob));
  const kutu = await caches.open(KUTU);
  await kutu.put(`./bekleyen/${Date.now()}-set`, new Response(blob, { headers: {
    "Content-Type": SET, "X-Adet": String(kareler.length), "X-Tur": kip, "X-Onizleme": kareler[0].onizleme } }));
  kareler = [];
  kameraKapat();
  gonder();
}

let cekiyor = Promise.resolve();
function deklansor() { cekiyor = cekiyor.then(kareCek).catch(() => {}); return cekiyor; }

async function kareCek() {
  if (kip === "tarama") {
    if (taramaZ) { taramaDur(); kipCiz(); return; }
    kareler = [];
    const al = async () => {
      const k = await kareAl(1280, 0.8);
      if (!k || !taramaZ) return;
      kareler.push(k);
      if (kareler.length >= TARAMA_EN_COK) taramaDur();
      kipCiz();
    };
    taramaZ = setInterval(al, TARAMA_ARALIK);
    al(); kipCiz();
    return;
  }
  const k = await kareAl(kip === "tek" ? EN_UZUN : 1600, 0.9);
  if (!k) return;
  cakar();
  if (navigator.vibrate) navigator.vibrate(15);
  if (kip === "tek") {
    const kutu = await caches.open(KUTU);
    if (nokta) {            // nesneye dokunulduysa nokta da gider: bilgisayar yalnızca o nesneyi alır
      const blob = setYap({ tur: "tek", nokta: [+nokta.x.toFixed(4), +nokta.y.toFixed(4)] }, [k.blob]);
      await kutu.put(`./bekleyen/${Date.now()}-tek`, new Response(blob, { headers: {
        "Content-Type": SET, "X-Adet": "1", "X-Tur": "tek", "X-Onizleme": k.onizleme } }));
    } else {
      await kutu.put(`./bekleyen/${Date.now()}-0`, new Response(k.blob, { headers: { "Content-Type": "image/jpeg" } }));
    }
    tekSayi++;
    kipCiz();
    gonder();
    return;
  }
  kareler.push({ ...k, aci: ACILAR[kareler.length][0] });
  if (kareler.length >= 4) { setGonder(); return; }
  kipCiz();
}

// Nesnenin üstüne dokunma: işaret ekranda kalır, sonraki karelerde nesneyi işaretin altında tutun
function noktaKoy(e) {
  const v = $("vid");
  if (!v.videoWidth) return;
  const r = v.getBoundingClientRect();
  const o = Math.min(r.width / v.videoWidth, r.height / v.videoHeight);        // object-fit: contain
  const gw = v.videoWidth * o, gh = v.videoHeight * o;
  const x = (e.clientX - r.left - (r.width - gw) / 2) / gw, y = (e.clientY - r.top - (r.height - gh) / 2) / gh;
  if (x < 0 || x > 1 || y < 0 || y > 1) return;
  const n = $("nisan");
  if (nokta && Math.hypot(e.clientX - nokta.ex, e.clientY - nokta.ey) < 40) { nokta = null; n.style.display = "none"; kipCiz(); return; }
  nokta = { x, y, ex: e.clientX, ey: e.clientY };
  n.style.left = e.clientX + "px"; n.style.top = e.clientY + "px"; n.style.display = "block";
  kipCiz();
}

async function kameraAc() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
  try {
    akis = await navigator.mediaDevices.getUserMedia({ audio: false,
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  } catch { akis = null; return false; }
  const v = $("vid");
  v.srcObject = akis;
  try { await v.play(); } catch { /* otomatik oynar */ }
  tekSayi = 0; kareler = []; nokta = null; $("nisan").style.display = "none";
  $("cekim").style.display = "block";
  kipCiz();
  return true;
}

function kameraKapat() {
  taramaDur();
  if (akis) { for (const t of akis.getTracks()) t.stop(); akis = null; }
  $("vid").srcObject = null;
  $("cekim").style.display = "none";
  kareler = [];
}

$("deklansor").addEventListener("click", deklansor);
$("c-gonder").addEventListener("click", setGonder);
$("c-kapat").addEventListener("click", kameraKapat);
$("vid").addEventListener("click", noktaKoy);
for (const b of document.querySelectorAll("#cekim .kipler button")) b.addEventListener("click", () => kipSec(b.dataset.kip));
document.addEventListener("visibilitychange", () => { if (document.hidden && akis) kameraKapat(); });
// Android uygulamasının geri tuşu: açık katmanı kapatır (1 = işlendi)
window.fotoformGeri = () => {
  if ($("cekim").style.display === "block") { kameraKapat(); return 1; }
  if ($("gorunum").style.display === "flex") { $("gorunum").style.display = "none"; return 1; }
  return 0;
};

// --- düğmeler
$("cek").addEventListener("click", async () => {
  if (await kameraAc()) return;
  // Kamera izni yok ya da eski uygulama: telefonun kendi kamerasına düş (her karede onay ister)
  if (/FotoformApp\/1(\D|$)/.test(navigator.userAgent))
    durum("Seri çekim için Fotoform uygulamasının yeni sürümünü kurun (bilgisayardaki programlarım klasöründe).", true);
  $("kamera").click();
});
$("sec").addEventListener("click", () => $("galeri").click());
for (const id of ["kamera", "galeri"]) {
  $(id).addEventListener("change", async (e) => {
    const f = [...(e.target.files || [])];
    e.target.value = "";
    if (!f.length) return;
    await kutuyaKoy(f);
    gonder();
  });
}

window.addEventListener("online", gonder);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { gonder(); takip(); } });
if (new URLSearchParams(location.search).get("paylas")) history.replaceState(null, "", location.pathname);
ciz();
gonder();
takip();
setInterval(takip, 10000);
setInterval(gonder, 60000);
