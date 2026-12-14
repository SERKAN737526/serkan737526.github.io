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
    const w = h.get("w").replace(/\/$/, "");
    history.replaceState(null, "", location.pathname);
    // Fotoğraflar yalnızca Fotoform sunucusuna gider: başka adrese yönlendiren bağlantı reddedilir.
    if (!/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.workers\.dev$/i.test(w)) { alert("Bu eşleme bağlantısı geçersiz."); return; }
    const eski = oku("ff_tel", null);
    // Önceden başka bir sunucuyla eşlenmişse sorulur: bir bağlantı fotoğrafları sessizce başka yere çeviremesin
    if (eski && eski.w && eski.w !== w &&
        !confirm("Bu telefon başka bir bilgisayarla eşlenmiş. Fotoğraflar bundan sonra yeni bilgisayara gitsin mi?\n\n" + w)) return;
    yaz("ff_tel", { k: h.get("k"), w });
  }
})();
const TEL = oku("ff_tel", null);
const UYGULAMA = /FotoformApp\//.test(navigator.userAgent);   // Android uygulamasının içinde mi?
const bagli = !!(TEL && TEL.k && /^https:\/\/[a-z0-9.-]+\.workers\.dev$/i.test(TEL.w || ""));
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
    if (n) durum(`${n} gönderi sunucuya ulaştı; bilgisayar açıkken modele çevrilir.`);
    tekrar = (await kutu.keys()).length > 0;        // gönderim sürerken yeni kare çekildiyse onu da gönder
  } finally {
    gonderiyor = false;
    if (tekrar) setTimeout(gonder, 200);
  }
}

// --- liste ve durum takibi
const METIN = {
  telefon: "Sunucuya ulaştı; bilgisayarda Fotoform açıkken üretilir (tek fotoğraf 1-2 dk, tarama birkaç dakika).",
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

let takipte = false;
async function takip() {
  if (!bagli || takipte) return;
  takipte = true;
  try { await takipEt(); } finally { takipte = false; }
}
async function takipEt() {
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
const TARAMA_EN_COK = 150, TARAMA_EN_AZ = 8;
// Hızlı seri tarama: saniyede ~5 kare, beklemeden. Bulanık kareler sorun değil: bilgisayar her görünüm için
// o açının yakınındaki EN NET kareyi seçer (kare ne kadar sıksa seçenek o kadar çok). Görüntü hiç değişmiyorsa
// (tur durdu) kare alınmaz; set gönderi sınırına (24 MB) yaklaşınca çekim kendiliğinden biter.
const SERI_ARALIK = 200, SERI_EN_UZUN = 1024, SERI_KALITE = 0.8, SERI_BUTCE = 20 * 1048576, AYNI_ESIK = 2.0;
const FG_EN_AZ = 20;           // bilgisayarın fotogrametri (ölçerek birleştirme) için istediği en az kare
const CERCEVE_ORAN = 0.72;    // çok açı ve taramada nesnenin çevresi kırpılır: aynı boyutta daha çok ayrıntı
const EGIM_COK = 45;           // kamera nesneye bundan dik bakıyorsa uyar (model görünümleri yandan bekler)
let akis = null, kip = "tek", kareler = [], nokta = null, taramaZ = null, tekSayi = 0, taramaBasi = 0, taramaNo = 0;
let cerceve = true, egim = null;
// Temiz görünüm: bilgisayar kareleri önce yapay zekâya hizalı, elsiz görünümler olarak çizdirir (yardımcısı açıksa)
let temiz = false;
try { temiz = localStorage.getItem("fotoform-temiz") === "1"; } catch { /* saklama kapalı */ }

function u32(n) { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; }
function setYap(meta, bloblar) {
  const m = new TextEncoder().encode(JSON.stringify(meta));
  const p = [new TextEncoder().encode("FFS1"), u32(m.length), m];
  for (const b of bloblar) p.push(u32(b.size), b);
  return new Blob(p, { type: SET });
}

// Videonun ekranda kapladığı alan (object-fit: contain)
function videoEkran() {
  const v = $("vid"), r = v.getBoundingClientRect();
  const o = Math.min(r.width / v.videoWidth, r.height / v.videoHeight);
  const gw = v.videoWidth * o, gh = v.videoHeight * o;
  return { o, gw, gh, sol: r.left + (r.width - gw) / 2, ust: r.top + (r.height - gh) / 2 };
}

const cerceveAcik = () => cerceve && kip !== "tek";

// Kırpılacak kare (video piksellerinde): dokunulan noktanın, yoksa görüntünün ortasında
// Tarama sürerken kutu sabittir: kareler arasında kayarsa bilgisayar kameranın odağını yanlış hesaplar (fotogrametri)
let kirpSabit = null;
function kirpKutu() {
  const v = $("vid");
  if (!cerceveAcik() || !v.videoWidth) return null;
  if (taramaZ && kirpSabit) return kirpSabit;
  const k = Math.round(Math.min(v.videoWidth, v.videoHeight) * CERCEVE_ORAN);
  const cx = (nokta ? nokta.x : 0.5) * v.videoWidth, cy = (nokta ? nokta.y : 0.5) * v.videoHeight;
  return { x: Math.round(Math.min(v.videoWidth - k, Math.max(0, cx - k / 2))),
           y: Math.round(Math.min(v.videoHeight - k, Math.max(0, cy - k / 2))), k };
}

function cerceveCiz() {
  const c = $("cerceve"), kutu = kirpKutu();
  $("c-cerceve").hidden = kip === "tek";
  $("c-cerceve").textContent = cerceve ? "Çerçeve: açık" : "Çerçeve: kapalı";
  $("c-temiz").hidden = kip === "tek";
  $("c-temiz").textContent = temiz ? "Temiz görünüm: açık" : "Temiz görünüm: kapalı";
  $("c-temiz").classList.toggle("acik", temiz);
  if (!kutu) { c.style.display = "none"; return; }
  const e = videoEkran();
  c.style.left = (e.sol + kutu.x * e.o) + "px"; c.style.top = (e.ust + kutu.y * e.o) + "px";
  c.style.width = c.style.height = (kutu.k * e.o) + "px";
  c.style.display = "block";
}

// Bilgisayara giden nokta: kırpılmış karede kırpıya göre
function noktaMeta() {
  if (!nokta) return null;
  const v = $("vid"), kutu = (kip === "tarama" && kirpSabit && cerceveAcik()) ? kirpSabit : kirpKutu();
  const x = kutu ? (nokta.x * v.videoWidth - kutu.x) / kutu.k : nokta.x;
  const y = kutu ? (nokta.y * v.videoHeight - kutu.y) / kutu.k : nokta.y;
  return [+Math.min(1, Math.max(0, x)).toFixed(4), +Math.min(1, Math.max(0, y)).toFixed(4)];
}

// Videonun o anki karesi: { blob, onizleme }
async function kareAl(enUzun, kalite) {
  const v = $("vid");
  if (!v.videoWidth) return null;
  const kutu = kirpKutu() || { x: 0, y: 0, k: 0 };
  const kw = kutu.k || v.videoWidth, kh = kutu.k || v.videoHeight;
  const o = Math.min(1, enUzun / Math.max(kw, kh));
  const c = document.createElement("canvas");
  c.width = Math.round(kw * o); c.height = Math.round(kh * o);
  c.getContext("2d").drawImage(v, kutu.x, kutu.y, kw, kh, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", kalite));
  if (!blob) return null;
  const k = document.createElement("canvas");
  const ko = 96 / Math.max(c.width, c.height);
  k.width = Math.round(c.width * ko); k.height = Math.round(c.height * ko);
  k.getContext("2d").drawImage(c, 0, 0, k.width, k.height);
  return { blob, onizleme: k.toDataURL("image/jpeg", 0.7) };
}

// Kameranın üstünde birkaç saniyelik bilgi satırı
let kisaZ = null;
function durumKisa(yazi) {
  const e = $("c-bilgi");
  e.textContent = yazi;
  clearTimeout(kisaZ);
  kisaZ = setTimeout(() => { e.textContent = ""; }, 4500);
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
    ipucu = taramaZ ? "Yavaş ve sürekli çevirin; nesnenin tamamı hep çerçevenin içinde kalsın. Altı da çıksın isterseniz tur bitince nesneyi ters çevirip bir tur daha atın. Bitince düğmeye dokunun."
      : (n ? (n < TARAMA_EN_AZ ? `En az ${TARAMA_EN_AZ} kare gerekli; yeniden başlatın.`
                : n < FG_EN_AZ ? `${n} kare az: bilgisayar ölçemez, yapay zekâyla tahmin eder. Daha yavaş bir tur daha iyi olur; yine de Gönder'e dokunabilirsiniz.`
                : "Tamamsa Gönder'e dokunun. Bilgisayar bütün kareleri ölçerek birleştirir (birkaç dakika sürer).")
           : "Nesnenin TAMAMI çerçevenin içinde olsun, kenarlarında biraz masa görünsün (parça parça değil; telefonu 30-50 cm uzak tutun). Düğmeye dokunun ve 15-20 saniyede yavaşça tam bir tur çevirin (ya da çevresinde yürüyün). Yazılı, desenli yüzler en iyi ölçülür; düz tek renk ya da parlak nesnelerde yapay zekâ kullanılır.");
    sayac = n ? `${n} kare` + (taramaZ ? ` · ${Math.round((performance.now() - taramaBasi) / 1000)} sn` : "") : "Tek model";
  }
  $("c-ipucu").textContent = ipucu;
  $("c-sayac").textContent = sayac;
  $("deklansor").classList.toggle("kayit", !!taramaZ);
  $("c-gonder").hidden = taramaZ || !((kip === "acilar" && n >= 2) || (kip === "tarama" && n >= TARAMA_EN_AZ));
  cerceveCiz();
  egimCiz();
}

// --- eğim: telefon nesneye ne kadar yukarıdan bakıyor (0 = tam yandan, 90 = tam tepeden)
function egimOlay(e) {
  if (e.beta == null || e.gamma == null) return;
  const rad = Math.PI / 180;
  const asagi = 90 - Math.acos(Math.max(-1, Math.min(1, Math.cos(e.beta * rad) * Math.cos(e.gamma * rad)))) / rad;
  egim = egim == null ? asagi : egim * 0.8 + asagi * 0.2;
  yonSon = [e.beta, e.gamma];
  egimCiz();
}
function egimCiz() {
  const uyar = kip !== "tek" && egim != null && egim > EGIM_COK;
  const yazi = uyar ? `Çok yukarıdan bakıyorsunuz (${Math.round(egim)}°). Telefonu alçaltıp dikleştirin.` : "";
  if ($("c-egim").textContent !== yazi) $("c-egim").textContent = yazi;
}
// Karenin çekildiği andaki telefon duruşu: [beta, gamma, ekran açısı] (bilgisayar yerçekimi yönünü buradan bulur;
// fotogrametride nesnenin "yukarısı" ilk karelerdeki duruşundan çıkar, ikinci turda ters çevrilse de bozulmaz)
let yonSon = null;
const ekranAcisi = () => ((screen.orientation && screen.orientation.angle) ?? ((window.orientation || 0) + 360) % 360) || 0;
const yonAl = () => yonSon ? [+yonSon[0].toFixed(1), +yonSon[1].toFixed(1), ekranAcisi()] : null;
// iPhone izni yalnızca dokunuşun içinde, başka bir bekleme (kamera izni) olmadan istenebilir: "Fotoğraf çek"
// dokunuşunda ilk iş olarak çağrılır.
let egimIzni = null;
function egimIzinIste() {
  try {
    if (!egimIzni && window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission)
      egimIzni = DeviceOrientationEvent.requestPermission().catch(() => "denied");
  } catch { /* izin yok: uyarısız sürer */ }
}
function egimDinle() {
  egim = null; yonSon = null;
  window.addEventListener("deviceorientation", egimOlay);   // izin yoksa olay gelmez, uyarı da çıkmaz
}
const ortanca = (l) => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null; };

// --- durunca çek: görüntünün küçük gri örnekleri karşılaştırılır
let ornekTuval = null;
function ornekAl() {
  const v = $("vid");
  if (!v.videoWidth) return null;
  ornekTuval = ornekTuval || Object.assign(document.createElement("canvas"), { width: 32, height: 32 });
  const kutu = kirpKutu() || { x: 0, y: 0, k: 0 };
  const g = ornekTuval.getContext("2d", { willReadFrequently: true });
  g.drawImage(v, kutu.x, kutu.y, kutu.k || v.videoWidth, kutu.k || v.videoHeight, 0, 0, 32, 32);
  const d = g.getImageData(0, 0, 32, 32).data, s = new Uint8Array(1024);
  for (let i = 0; i < 1024; i++) s[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
  return s;
}
function ornekFark(a, b) { let t = 0; for (let i = 0; i < 1024; i++) t += Math.abs(a[i] - b[i]); return t / 1024; }

function taramaDur() { if (taramaZ) { clearInterval(taramaZ); taramaZ = null; } }

function kipSec(yeni) {
  if (kareler.length && yeni !== kip && !confirm("Çekilen kareler silinsin mi?")) return;
  taramaDur();
  kirpSabit = null;
  kip = yeni; kareler = [];
  kipCiz();
}

let setGonderiyor = false;
async function setGonder() {
  if (setGonderiyor) return;           // iki kez dokunulursa iki iş oluşmasın
  setGonderiyor = true;
  try { await setGonderIc(); } finally { setGonderiyor = false; }
}
async function setGonderIc() {
  taramaDur();
  await cekiyor;                       // son dokunuşun karesi hâlâ hazırlanıyorsa bekle
  if (kareler.length < 2) return;
  const meta = { tur: kip };
  if (kip === "acilar") meta.acilar = kareler.map((k) => k.aci);
  if (nokta) meta.nokta = noktaMeta();
  const eg = ortanca(kareler.map((k) => k.egim).filter((x) => x != null));
  if (eg != null) meta.egim = Math.round(eg);          // bilgisayar bakış açısını bilir (yandan çekimde ortak ölçek)
  if (cerceveAcik()) meta.kirpik = 1;
  if (temiz) meta.temiz = 1;
  if (kip === "tarama" && kareler.some((k) => k.yon)) meta.yon = kareler.map((k) => k.yon || null);
  const giden = kareler;
  kareler = []; kirpSabit = null;
  $("c-gonder").hidden = true;
  const blob = setYap(meta, giden.map((k) => k.blob));
  const kutu = await caches.open(KUTU);
  await kutu.put(`./bekleyen/${Date.now()}-set`, new Response(blob, { headers: {
    "Content-Type": SET, "X-Adet": String(giden.length), "X-Tur": kip, "X-Onizleme": giden[0].onizleme } }));
  kameraKapat();
  gonder();
}

let cekiyor = Promise.resolve();
function deklansor() { cekiyor = cekiyor.then(kareCek).catch(() => {}); return cekiyor; }

async function kareCek() {
  if (kip === "tarama") {
    if (taramaZ) { taramaDur(); kipCiz(); return; }
    kareler = [];
    let imza = null, aliyor = false, boyut = 0;
    taramaBasi = performance.now();
    const benim = ++taramaNo;
    const v0 = $("vid"), vw = v0.videoWidth, vh = v0.videoHeight;
    const tik = async () => {
      if (aliyor || !taramaZ || benim !== taramaNo) return;
      if (v0.videoWidth !== vw || v0.videoHeight !== vh) {      // telefon döndürüldü: kareler birbirine uymaz
        taramaDur(); kipCiz();
        durumKisa("Telefon döndürüldü; tarama durdu. Telefonu aynı tutuşla tutup yeniden başlatın.");
        return;
      }
      const s = ornekAl();
      if (!s) return;
      if (imza && ornekFark(s, imza) < AYNI_ESIK) return;          // görüntü değişmedi: aynı kare iki kez gitmesin
      aliyor = true;
      const k = await kareAl(SERI_EN_UZUN, SERI_KALITE);
      aliyor = false;
      if (!k || !taramaZ || benim !== taramaNo) return;     // bu sırada tarama durdu ya da yenisi başladı
      kareler.push({ blob: k.blob, onizleme: kareler.length ? null : k.onizleme, egim, yon: yonAl() });
      imza = s; boyut += k.blob.size;
      if (kareler.length >= TARAMA_EN_COK || boyut >= SERI_BUTCE) { taramaDur(); durumKisa("Kare sınırına ulaşıldı; Gönder'e dokunun."); }
      kipCiz();
    };
    kirpSabit = kirpKutu();
    taramaZ = setInterval(tik, SERI_ARALIK);
    tik(); kipCiz();
    return;
  }
  const k = await kareAl(kip === "tek" ? EN_UZUN : 1600, 0.9);
  if (!k) return;
  cakar();
  if (navigator.vibrate) navigator.vibrate(15);
  if (kip === "tek") {
    const kutu = await caches.open(KUTU);
    if (nokta) {            // nesneye dokunulduysa nokta da gider: bilgisayar yalnızca o nesneyi alır
      const blob = setYap({ tur: "tek", nokta: noktaMeta() }, [k.blob]);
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
  kareler.push({ ...k, aci: ACILAR[kareler.length][0], egim });
  if (kareler.length >= 4) { setGonder(); return; }
  kipCiz();
}

// Nesnenin üstüne dokunma: işaret ekranda kalır, sonraki karelerde nesneyi işaretin altında tutun
function noktaKoy(e) {
  const v = $("vid");
  if (!v.videoWidth) return;
  if (taramaZ) { durumKisa("Tarama sürerken nokta değiştirilemez."); return; }
  const g = videoEkran();
  const x = (e.clientX - g.sol) / g.gw, y = (e.clientY - g.ust) / g.gh;
  if (x < 0 || x > 1 || y < 0 || y > 1) return;
  const n = $("nisan");
  if (nokta && Math.hypot(e.clientX - nokta.ex, e.clientY - nokta.ey) < 40) { nokta = null; n.style.display = "none"; kipCiz(); return; }
  nokta = { x, y, ex: e.clientX, ey: e.clientY };
  n.style.left = e.clientX + "px"; n.style.top = e.clientY + "px"; n.style.display = "block";
  kipCiz();
}

async function kameraAc(sifirla = true) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
  try {
    akis = await navigator.mediaDevices.getUserMedia({ audio: false,
      video: { facingMode: { ideal: "environment" }, width: { ideal: 2560 }, height: { ideal: 1440 } } });
  } catch { akis = null; return false; }
  const v = $("vid");
  v.srcObject = akis;
  try { await v.play(); } catch { /* otomatik oynar */ }
  if (sifirla) { tekSayi = 0; kareler = []; nokta = null; kirpSabit = null; $("nisan").style.display = "none"; }
  $("cekim").style.display = "block";
  kipCiz();
  egimDinle();
  return true;
}

function kameraKapat() {
  taramaDur();
  window.removeEventListener("deviceorientation", egimOlay);
  if (akis) { for (const t of akis.getTracks()) t.stop(); akis = null; }
  $("vid").srcObject = null;
  $("cekim").style.display = "none";
  kareler = [];
}

$("deklansor").addEventListener("click", deklansor);
$("c-gonder").addEventListener("click", setGonder);
$("c-kapat").addEventListener("click", kameraKapat);
$("vid").addEventListener("click", noktaKoy);
$("vid").addEventListener("loadedmetadata", cerceveCiz);
window.addEventListener("resize", () => { if (akis) cerceveCiz(); });
$("c-cerceve").addEventListener("click", () => {
  if (taramaZ || (kip === "tarama" && kareler.length)) { durumKisa("Tarama karelerinde çerçeve değiştirilemez."); return; }
  cerceve = !cerceve; kipCiz();
});
$("c-temiz").addEventListener("click", () => {
  temiz = !temiz;
  try { localStorage.setItem("fotoform-temiz", temiz ? "1" : "0"); } catch { /* saklama kapalı */ }
  kipCiz();
  durumKisa(temiz ? "Kareler önce yapay zekâya temiz görünüm olarak çizdirilir (bilgisayarda yardımcı açıksa; 3-4 dk sürer)."
                  : "Kareler doğrudan modele çevrilir.");
});
for (const b of document.querySelectorAll("#cekim .kipler button")) b.addEventListener("click", () => kipSec(b.dataset.kip));
// Arka plana gidince (bildirim perdesi, arama, başka uygulama) kamera durur ama çekilen kareler SİLİNMEZ;
// geri dönünce kamera aynı karelerle yeniden açılır.
let duraklatildi = false;
document.addEventListener("visibilitychange", () => {
  if (document.hidden && akis) {
    const tariyordu = !!taramaZ;
    taramaDur();
    for (const t of akis.getTracks()) t.stop();
    akis = null; $("vid").srcObject = null;
    duraklatildi = true;
    if (tariyordu) setTimeout(() => durumKisa("Tarama durakladı; kareler duruyor. Gönder'e dokunun ya da yeniden başlatın."), 500);
  } else if (!document.hidden && duraklatildi && $("cekim").style.display === "block") {
    duraklatildi = false;
    kameraAc(false).then((ok) => { if (!ok) kameraKapat(); });
  }
});
// Android uygulamasının geri tuşu: açık katmanı kapatır (1 = işlendi)
window.fotoformGeri = () => {
  if ($("cekim").style.display === "block") { kameraKapat(); return 1; }
  if ($("gorunum").style.display === "flex") { $("gorunum").style.display = "none"; return 1; }
  return 0;
};

// --- canlı 3B tarama (uygulama 1.3+: ARCore ile telefonun yeri ve derinlik her karede ölçülür)
const YEREL = window.FotoformYerel;
if (UYGULAMA && YEREL && YEREL.ar) {
  let ar = "hayir";
  try { ar = YEREL.ar(); } catch { /* eski köprü */ }
  if (ar !== "hayir") { $("canli").hidden = false; $("canli-not").hidden = false; }
}
$("canli").addEventListener("click", () => { try { YEREL.tara(); } catch { durum("Canlı tarama açılamadı.", true); } });
window.fotoformCanli = async (s) => {
  if (!s || s.hata) { durum((s && s.hata) || "Canlı tarama yapılamadı.", true); return; }
  try {
    durum("Tarama telefona kaydediliyor…");
    const parcalar = [], PARCA = 512 * 1024;
    for (let bas = 0; bas < s.boyut; bas += PARCA) {
      const b64 = YEREL.parca(bas, PARCA);
      if (!b64) throw new Error("okunamadı");
      const ikili = atob(b64), u8 = new Uint8Array(ikili.length);
      for (let i = 0; i < ikili.length; i++) u8[i] = ikili.charCodeAt(i);
      parcalar.push(u8);
    }
    const blob = new Blob(parcalar, { type: SET });
    if (blob.size !== s.boyut) throw new Error("eksik");
    const kutu = await caches.open(KUTU);
    await kutu.put(`./bekleyen/${Date.now()}-canli`, new Response(blob, { headers: {
      "Content-Type": SET, "X-Adet": String(s.adet), "X-Tur": "canli", "X-Onizleme": s.onizleme || "" } }));
    YEREL.alindi();
    gonder();
  } catch {
    durum("Canlı tarama telefona kaydedilemedi; yeniden tarayın.", true);
  }
};

// --- düğmeler
$("cek").addEventListener("click", async () => {
  egimIzinIste();                       // iPhone: dokunuşun içinde, kamera izninden önce
  if (await kameraAc()) return;
  durum("Kamera açılamadı (izin verilmemiş olabilir). Telefonun kamerası açılmazsa \"Galeriden seç\" ile gönderebilirsiniz.", true);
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
