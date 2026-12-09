// Fotoform Telefon: fotoğrafı eşlenmiş anahtarla gönderir, bilgisayarda üretilen modeli gösterir.
// Anahtar QR adresinin # kısmında gelir (sunucuya gitmez) ve yalnızca bu telefonda saklanır.
// İnternet yoksa fotoğraflar telefonda bekler, bağlantı gelince kendiliğinden gönderilir.
const KUTU = "fotoform-paylasilan";
const $ = (id) => document.getElementById(id);
const KOD = /^[0-9A-HJKMNP-TV-Z]{8}$/;
const EN_UZUN = 2048;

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
  try {
    const kutu = await caches.open(KUTU);
    const anahtarlar = await kutu.keys();
    let n = 0;
    for (const istek of anahtarlar) {
      const yanit = await kutu.match(istek);
      if (!yanit) continue;
      const dosya = new File([await yanit.blob()], "foto", { type: yanit.headers.get("Content-Type") || "image/jpeg" });
      durum(`Gönderiliyor… (${anahtarlar.length - n} fotoğraf)`);
      let h;
      try { h = await hazirla(dosya); } catch { await kutu.delete(istek); durum("Bu dosya okunamadı.", true); continue; }
      let r;
      try {
        r = await fetch(`${TEL.w}/telefon/istek`, { method: "POST", body: h.blob,
          headers: { "Content-Type": "image/jpeg", Authorization: "Bearer " + TEL.k } });
      } catch {
        durum("İnternet yok: fotoğraflar telefonda bekliyor, bağlantı gelince kendiliğinden gönderilecek.", true);
        return;
      }
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) { durum(j.hata || "Eşleşme geçersiz; programda QR kodu yeniden okutun.", true); return; }
      if (!r.ok || !KOD.test(j.kod || "")) { durum(j.hata || "Gönderilemedi; biraz sonra yeniden denenecek.", true); return; }
      await kutu.delete(istek);
      kayitYaz([{ kod: j.kod, zaman: Date.now(), onizleme: h.onizleme, durum: "telefon" }, ...kayitlar()]);
      n++;
      ciz();
    }
    if (n) durum(`${n} fotoğraf bilgisayara gönderildi.`);
  } finally { gonderiyor = false; }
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
    const b = document.createElement("b"); b.textContent = saat(k.zaman);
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

// --- düğmeler
$("cek").addEventListener("click", () => $("kamera").click());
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
