// © 2026 Serkan A. Tüm hakları saklıdır.
// Lülü Atölyesi arayüzü: seçimler, önizleme, indirme ve paylaşım bağlantısı.
import { SECENEK, AKSESUAR, HAZIR, VARSAYILAN, secimTemizle } from "./model.js?v=10";
import { Sahne } from "./sahne.js?v=10";

const $ = (id) => document.getElementById(id);
const KAYIT = "lulu-atolyesi-v1", SURUM = "10";
const azHareket = matchMedia("(prefers-reduced-motion: reduce)").matches;
const telefon = matchMedia("(max-width: 860px)").matches || navigator.maxTouchPoints > 1;

const el = (etiket, ozellik = {}, ...cocuk) => {
  const e = document.createElement(etiket);
  for (const a in ozellik) if (a === "on") for (const o in ozellik.on) e.addEventListener(o, ozellik.on[o]); else if (a in e && a !== "list") e[a] = ozellik[a]; else e.setAttribute(a, ozellik[a]);
  e.append(...cocuk); return e;
};

// ---------- durum ----------
const BASKI = { yapi: "tek", siki: "soket", boy: 100 };      // tasarımla birlikte saklanan ve paylaşılan baskı seçimleri
const baskiTemizle = (s) => {
  const yapi = ["tek", "soket", "yapistir"].includes(s.yapi) ? s.yapi : "tek", b = Math.round(+s.boy / 5) * 5 || 100;
  return { yapi, siki: ["siki", "soket", "bol"].includes(s.siki) ? s.siki : "soket", boy: Math.max(yapi === "tek" ? 70 : 100, Math.min(180, b)) };
};
const baglantidan = () => {
  // #indir ve #baski gibi sayfa içi bağlantılar tasarım değildir; yalnız bilinen seçenekler okunur
  const p = [...new URLSearchParams(location.hash.slice(1))].filter(([a]) => a in VARSAYILAN || a in BASKI); if (!p.length) return null;
  const s = {}; for (const [a, d] of p) s[a] = d === "1" && AKSESUAR.some(([k]) => k === a) ? true : /^[0-9a-f]{6}$/i.test(d) && a !== "yazi" ? "#" + d : d;
  return s;
};
let kayitli = null; try { kayitli = JSON.parse(localStorage.getItem(KAYIT)); } catch { /* kayıt yoksa sorun değil */ }
const acilis = baglantidan() || kayitli || {};
let secim = secimTemizle(acilis), { yapi, siki: sikilik, boy } = baskiTemizle(acilis);
const gecmis = [];
let bolum = "hazir", no = 0, olcum = null, ustu = 102;

function baglanti() {
  // Kıyafet hep yazılır: boş bağlantı, alıcının kendi eski tasarımını açardı
  const p = new URLSearchParams({ kiyafet: secim.kiyafet }), b = { yapi, siki: sikilik, boy };
  for (const a in secim) if (secim[a] !== VARSAYILAN[a]) p.set(a, secim[a] === true ? "1" : a === "yazi" ? secim[a] : String(secim[a]).replace(/^#/, ""));
  for (const a in b) if (b[a] !== BASKI[a]) p.set(a, b[a]);
  return location.pathname + "#" + p;
}
function sakla() {
  try { localStorage.setItem(KAYIT, JSON.stringify({ ...secim, yapi, siki: sikilik, boy })); } catch { /* gizli pencere */ }
  history.replaceState(null, "", baglanti()); $("paylas").setAttribute("data-share", baglanti());
}
function degistir(yeni, hatirla = true) {
  const once = JSON.stringify(secim), sonra = secimTemizle({ ...secim, ...yeni });
  if (once === JSON.stringify(sonra)) return;
  if (hatirla) { gecmis.push(once); if (gecmis.length > 60) gecmis.shift(); }
  secim = sonra; $("geri").disabled = !gecmis.length;
  sakla(); isaretle(); iste();
}

// ---------- yazı: harfler tuvalde çizilir, kenara uzaklığı hesaplanır ----------
function yaziBiti(metin) {
  metin = metin.trim(); if (!metin) return null;
  const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true }), P = 64, font = `800 ${P}px Inter, "Segoe UI", Arial, sans-serif`;
  x.font = font;
  // Harflerin gerçek mürekkep sınırına göre sığdır: Ğ'nin şapkası da Ç'nin çengeli de kaidede kalır
  const o = x.measureText(metin), sol = o.actualBoundingBoxLeft, en = sol + o.actualBoundingBoxRight, ust = o.actualBoundingBoxAscent, dik = ust + o.actualBoundingBoxDescent;
  const px = Math.min(6.4 / P, (secim.yan === "yok" ? 42 : 58) / en, 5.1 / dik), K = 12;                    // mm/piksel
  const gw = c.width = Math.ceil(en + 2 * K), gh = c.height = Math.ceil(dik + 2 * K);
  x.font = font; x.fillStyle = "#000"; x.textBaseline = "alphabetic"; x.fillText(metin, K + sol, K + ust);
  const v = x.getImageData(0, 0, gw, gh).data, ic = new Float32Array(gw * gh), dis = new Float32Array(gw * gh);
  for (let i = 0; i < gw * gh; i++) { const a = v[4 * i + 3] / 255; ic[i] = a > 0.5 ? 0 : 1e9; dis[i] = a > 0.5 ? 1e9 : 0; }
  uzaklik(ic, gw, gh); uzaklik(dis, gw, gh);
  const g = new Float32Array(gw * gh); for (let i = 0; i < g.length; i++) g[i] = (Math.sqrt(ic[i]) - Math.sqrt(dis[i])) * px - 0.04;
  return { g, gw, gh, px, metin };
}
function uzaklik(f, w, h) {
  const satir = (o, s, n) => {
    const d = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1), q = new Float32Array(n); for (let i = 0; i < n; i++) q[i] = f[o + i * s];
    let k = 0; z[0] = -1e20; z[1] = 1e20;
    for (let i = 1; i < n; i++) { let t; do { t = ((q[i] + i * i) - (q[v[k]] + v[k] * v[k])) / (2 * i - 2 * v[k]); } while (t <= z[k] && --k > -1); v[++k] = i; z[k] = t; z[k + 1] = 1e20; }
    k = 0; for (let i = 0; i < n; i++) { while (z[k + 1] < i) k++; d[i] = (i - v[k]) ** 2 + q[v[k]]; } for (let i = 0; i < n; i++) f[o + i * s] = d[i];
  };
  for (let x = 0; x < w; x++) satir(x, w, h); for (let y = 0; y < h; y++) satir(y * w, 1, w);
}
let yaziOn = { metin: "", bit: null };
const yaziAl = () => { const m = secim.yazi + (secim.yan === "yok"); if (yaziOn.metin !== m) yaziOn = { metin: m, bit: yaziBiti(secim.yazi) }; return yaziOn.bit; };

// ---------- önizleme ----------
let bicim = "stl", sahne = null, isciler = [], adimlar = {}, dosyaIsci = null, ilk = true;
const cozunur = new Map();   // katman kimliği -> { anahtar, h }
function durumYaz(t, hata) { const d = $("durum"); if (t) d.textContent = t; d.classList.toggle("bos", !t); d.classList.toggle("hata", !!hata); }
let bekle = 0;
function iste() { clearTimeout(bekle); no++; olcum = null; parcaIptal(); if (!sahne) return; if (yapi !== "tek") sahne.parcaSil(); bekle = setTimeout(() => { durumYaz("Şekil veriliyor…"); olcumYaz(); adimlar = {}; isciler.forEach((w, dilim) => w.postMessage({ tur: "onizle", no, dilim, secim, yazi: yaziAl(), adimlar: telefon ? [1, 0.55] : [1, 0.42], varOlan: [...cozunur.values()].filter((k) => k.son).map((k) => k.anahtar) })); }, 40); }

function isciKur() {
  let liste = [];
  const mesaj = ({ data: m }) => {
    if (m.tur === "hata") return durumYaz("Model hazırlanamadı: " + m.metin, true);
    if (m.no !== no) return;
    if (m.tur === "liste") { liste = m.l; sahne.liste(liste); for (const id of cozunur.keys()) if (!liste.some((k) => k.id === id)) cozunur.delete(id); }
    else if (m.tur === "ag") {
      const v = cozunur.get(m.id); if (v && v.anahtar === m.anahtar && v.h <= m.h) return;
      sahne.ag(m.id, m.renk, m.p, m.n, m.t); cozunur.set(m.id, { anahtar: m.anahtar, h: m.h, son: m.son });
    } else if (m.tur === "adim") {
      adimlar[m.h] = (adimlar[m.h] || 0) + 1; if (adimlar[m.h] < isciler.length) return;
      if (m.h === 1) { if (!azHareket && !ilk) sahne.sekme(); ilk = false; durumYaz("Ayrıntılar işleniyor…"); } else durumYaz("");
    } else if (m.tur === "olcum") { olcum = m; ustu = m.ust; olcumYaz(); if (yapi !== "tek") parcaIste(); }
  };
  for (let i = 0; i < 2; i++) {
    const w = new Worker(new URL("isci.js?v=" + SURUM, import.meta.url), { type: "module" });
    w.onerror = () => durumYaz("Bu tarayıcı 3D hesaplamayı açamadı. Güncel Chrome, Edge, Firefox veya Safari dene.", true);
    w.onmessage = mesaj; isciler.push(w);
  }
}

// ---------- filament, destek ----------
// Katsayılar PrusaSlicer'da (3 duvar, %15 dolgu, ağaç destek) dilimlenen örneklerden çıkarıldı; destek ve kenar payı dahil.
function gram() {
  const s = boy / ustu, V = olcum.hacim * s ** 3 / 1000, A = olcum.yuzey * s * s / 100, kabuk = Math.min(V * 0.92, A * 0.125);
  return (kabuk + (V - kabuk) * 0.17) * 1.57;
}
function olcumYaz() {
  $("boyYazi").textContent = (boy / 10).toLocaleString("tr") + " cm";
  $("boyNot").textContent = boy < 85 ? "Bu boyda parmaklar ve antenler çok ince olur, kopabilir. 10 cm ve üstü daha rahat basılır." : boy > 150 ? "Yazıcının yüksekliğine sığdığından emin ol." : "Kaideden antenlerin ucuna kadar.";
  if (!olcum) { $("gram").textContent = "…"; return; }
  $("gram").textContent = "yaklaşık " + Math.round(gram()) + " g";
}

// ---------- tak-çıkar sürüm ----------
const NASIL = { ust: "İlk parça bu. Önlük, ceket ya da forma kollarıyla birlikte.", elSag: "Köşeli pimi yene girer.", elSol: "Köşeli pimi yene girer.", ortaSag: "Pimi yandaki yuvaya girer.", ortaSol: "Pimi yandaki yuvaya girer.", alt: "Gövde alttan kıyafetin içine girer.", kanat: "Arkadan iki pime takılır.", kafa: "Boyundaki kalın pim üstten girer.", kulaklik: "Tepeden, kafadaki yuvaya.", sapka: "İçindeki pim kafanın tepesine girer.", antenSag: "Pimi alnındaki yuvaya girer.", antenSol: "Pimi alnındaki yuvaya girer.", esya: "Sapı avucun içinden aşağı kaydır; arkası düzdür, dönmez.", kaide: "En son figürü üstten indir: ayakların ve sırt kabuğunun altı yuvalara girer.", yan: "Kaidedeki kendi yuvasına oturur. Figürden önce tak." };
const PARCA_AD = { kaide: "Kaide", yan: "Yandaki eşya", alt: "Bacaklar ve gövde", ust: "Üst gövde ve kıyafet", ortaSag: "Sağ orta kol", ortaSol: "Sol orta kol", elSag: "Sağ el", elSol: "Sol el", kanat: "Sırt kabuğu", kafa: "Kafa", sapka: "Şapka", kulaklik: "Kulaklık", antenSag: "Sağ anten", antenSol: "Sol anten", esya: "Eldeki eşya" };
const YAPI = {
  tek: "Kaidesiyle birlikte tek seferde basılır.",
  soket: "Her parça pim ve yuvayla takılır, yapıştırıcısız sökülür. Birleşme çizgisi 0,1 mm, pim boşluğunu aşağıda seçebilirsin.",
  yapistir: "Dıştaki çizgi 0,04 mm: neredeyse görünmez. Pim yalnız hizalar (0,12 mm), yuvanın dibinde yapıştırıcı fazlası için 0,8 mm yer var.",
};
let parcaIsci = null, parcaNo = 0, parcaSuruyor = false, parcaHazir = false;
const gecme = () => yapi === "soket" ? sikilik : yapi;
// Eski seçimin hesabı yarıda kesilir: ne sıraya girip bekletir ne de yeni figürün üstüne yazar
function parcaIptal() {
  parcaNo++; parcaHazir = false; $("parcaSayi").textContent = "…"; document.querySelectorAll(".lu-tekindir").forEach((d) => { d.disabled = true; });
  if (parcaSuruyor) { parcaIsci.terminate(); parcaIsci = null; parcaSuruyor = false; durumYaz(""); }
}
function parcaIste() {
  parcaIptal();
  if (!parcaIsci) {
    parcaIsci = new Worker(new URL("isci.js?v=" + SURUM, import.meta.url), { type: "module" });
    parcaIsci.onerror = () => { parcaIptal(); durumYaz("Parçalar hazırlanamadı. Bağlantını denetleyip yeniden seç.", true); };
    parcaIsci.onmessage = ({ data: m }) => {
      parcaSuruyor = false;
      if (m.tur === "hata") return durumYaz("Parçalar hazırlanamadı: " + m.metin, true);
      if (m.no !== parcaNo || yapi === "tek") return;
      parcaHazir = true; sahne.parcalar(m.l); sahne.ayir(+$("ayir").value / 100); durumYaz("");
      $("parcaListe").replaceChildren(...m.l.map((k) => el("li", {}, el("b", {}, PARCA_AD[k.ad] || k.ad), el("button", { type: "button", class: "lu-tekindir", disabled: $("indirDugme").disabled, "data-parca": k.ad, "aria-label": `${PARCA_AD[k.ad] || k.ad}: ayrı indir` }, "İndir"), el("span", {}, k.ad === "alt" && m.l[0].ad === "alt" ? "İlk parça bu; kollar gövdeyle bir." : NASIL[k.ad] || ""))));
      $("parcaSayi").textContent = m.l.length; if (!$("indirDugme").disabled) bicimSec(bicim);
    };
  }
  parcaSuruyor = true; durumYaz("Parçalara ayrılıyor…");
  parcaIsci.postMessage({ tur: "parca", no: parcaNo, secim, yazi: yaziAl(), h: telefon ? 0.55 : 0.42, gecme: gecme(), olcek: boy / ustu });
}
function yapiSec(y) {
  yapi = y; const p = y !== "tek"; $("yapiNot").textContent = YAPI[y]; $("parcaBolum").hidden = $("ayirKutu").hidden = !p; $("sikilikKutu").hidden = y !== "soket"; $("parcaSatir").hidden = !p;
  $("boy").min = p ? 100 : 70; if (p && boy < 100) { boy = 100; $("boy").value = 100; }
  olcumYaz(); bicimSec(bicim); if (p) { if (olcum) parcaIste(); } else { parcaIptal(); sahne?.parcaSil(); }
}
// Ekrandaki düğmeler her zaman koddaki seçimi gösterir (geri tuşunda tarayıcı kendi hatırladığını yazmasın)
function baskiGoster() {
  for (const [ad, d] of [["yapi", yapi], ["gecme", sikilik]]) document.querySelectorAll(`[name="${ad}"]`).forEach((r) => { r.checked = r.value === d; });
  $("boy").min = yapi === "tek" ? 70 : 100; $("boy").value = boy; yapiSec(yapi);
}
document.querySelectorAll('[name="yapi"]').forEach((r) => { r.onchange = () => { yapiSec(r.value); sakla(); }; });
document.querySelectorAll('[name="gecme"]').forEach((r) => { r.onchange = () => { sikilik = r.value; sakla(); if (olcum) parcaIste(); }; });
$("ayir").oninput = (e) => sahne.ayir(+e.target.value / 100);

// ---------- panel ----------
const BOLUM = [["hazir", "Hazır"], ["kiyafet", "Kıyafet"], ["sapka", "Şapka"], ["esya", "Elinde"], ["yan", "Yanında"], ["durus", "Duruş"], ["ifade", "Yüz"], ["renk", "Renk"], ["kaide", "Kaide"]];
const RENK = {
  bocek: ["Lülü", ["#a35a26", "#7a3d1c", "#c98a3c", "#3b2a22", "#5b8c3a", "#3f7fb5", "#b04a6a", "#d8d2c4"]],
  ust: ["Kıyafet", ["#f4f4f0", "#23262e", "#2f5fa8", "#c8202f", "#f07c1e", "#4f7d3a", "#7b2454", "#f0b429"]],
  aksan: ["İkinci renk", ["#8d949c", "#ffffff", "#c62f2b", "#d3a02c", "#33445c", "#1f8a4c", "#e6c25a", "#6d2c91"]],
  taban: ["Kaide", ["#3d6f8e", "#4a5058", "#7a5a3c", "#3b8f4a", "#7a3b34", "#6d2c91", "#dfe8ee", "#23262e"]],
};
const HAZIR_TAM = new Map(HAZIR.map(([id, , o]) => [id, JSON.stringify({ ...VARSAYILAN, ...o })]));
const kart = (alan, deger, ad, secili, tikla) => el("button", { type: "button", className: "lu-kart", "data-alan": alan, "data-deger": deger, "aria-pressed": String(secili), on: { click: tikla } },
  el("img", { src: `kucuk/${alan}-${deger}.webp?v=${SURUM}`, alt: "", width: 200, height: 200, loading: "lazy" }), ad);
const secili = (alan, deger) => alan === "hazir" ? JSON.stringify({ ...secim, yazi: "" }) === HAZIR_TAM.get(deger) : typeof secim[alan] === "boolean" ? secim[alan] : alan === "aks" ? secim[deger] : secim[alan] === deger;

function kartlar(alan) {
  const k = el("div", { className: "lu-kartlar" });
  if (alan === "hazir") HAZIR.forEach(([id, ad, o]) => k.append(kart("hazir", id, ad, secili("hazir", id), () => degistir({ ...VARSAYILAN, ...o, yazi: secim.yazi }))));
  else if (alan === "aks") AKSESUAR.forEach(([id, ad]) => k.append(kart("aks", id, ad, secim[id], () => degistir({ [id]: !secim[id] }))));
  else SECENEK[alan].forEach(([d, ad]) => k.append(kart(alan, d, ad, secili(alan, d), () => degistir({ [alan]: d }))));
  return k;
}
function renkler(alan) {
  const [ad, l] = RENK[alan], k = el("div", { className: "lu-renkler", role: "group", "aria-label": ad + " rengi" });
  l.forEach((r) => { const b = el("button", { type: "button", "data-renk": alan, "data-deger": r, "aria-label": ad + " " + r, "aria-pressed": String(secim[alan] === r), on: { click: () => degistir({ [alan]: r }) } }); b.style.setProperty("--r", r); k.append(b); });
  k.append(el("label", { title: "Başka renk" }, el("input", { type: "color", value: secim[alan], "aria-label": ad + " için başka renk", on: { change: (e) => degistir({ [alan]: e.target.value }) } })));
  return k;
}
function panelCiz() {
  const p = $("icerik"); p.replaceChildren(); p.scrollTop = 0;
  if (bolum === "renk") for (const a in RENK) p.append(el("h3", {}, RENK[a][0]), renkler(a));
  else if (bolum === "ifade") p.append(el("h3", {}, "İfade"), kartlar("ifade"), el("h3", {}, "Takılar"), kartlar("aks"));
  else if (bolum === "kaide") {
    let t = 0;
    p.append(el("h3", {}, "Kaidedeki yazı"), el("input", { className: "lu-metin", type: "text", maxLength: 18, value: secim.yazi, placeholder: "İsim yaz (boş kalabilir)", "aria-label": "Kaidedeki yazı", on: { input: (e) => { clearTimeout(t); const d = e.target.value; t = setTimeout(() => degistir({ yazi: d }), 350); } } }),
      el("p", { className: "lu-not" }, "Kaidenin ön yüzüne kabartma yazılır. Kısa isimler daha okunaklı basılır."), el("h3", {}, "Şekil"), kartlar("kaide"), el("h3", {}, "Renk"), renkler("taban"));
  } else if (secim.kiyafet === "bagli" && (bolum === "esya" || bolum === "durus")) {
    // Bağlı kollar eşya tutamaz: boşa tıklanacak kartlar yerine çıkış yolu gösterilir
    p.append(el("p", { className: "lu-not" }, "Bu gömlekte kollar bağlı, o yüzden el boş kalır ve duruş değişmez."), el("button", { type: "button", className: "btn", on: { click: () => { degistir({ kiyafet: "onluk" }); panelCiz(); } } }, "Kolları çöz, önlük giydir"));
  } else p.append(kartlar(bolum));
}
function isaretle() {
  document.querySelectorAll(".lu-kart").forEach((b) => b.setAttribute("aria-pressed", String(!!secili(b.dataset.alan, b.dataset.deger))));
  document.querySelectorAll("[data-renk]").forEach((b) => b.setAttribute("aria-pressed", String(secim[b.dataset.renk] === b.dataset.deger)));
}
function sekmeSec(b, odak) {
  bolum = b; for (const e of $("sekmeler").children) { const s = e.dataset.b === b; e.setAttribute("aria-selected", String(s)); e.tabIndex = s ? 0 : -1; if (s && odak) { e.focus(); } if (s && odak !== undefined) e.scrollIntoView({ block: "nearest", inline: "center" }); }
  panelCiz();
}
BOLUM.forEach(([b, ad], i) => $("sekmeler").append(el("button", { type: "button", role: "tab", "data-b": b, "aria-controls": "icerik", on: {
  click: () => sekmeSec(b, false), keydown: (e) => { const y = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (y) { e.preventDefault(); sekmeSec(BOLUM[(i + y + BOLUM.length) % BOLUM.length][0], true); } } } }, ad)));

// ---------- düğmeler ----------
const rast = (l) => l[Math.floor(Math.random() * l.length)];
$("sasirt").onclick = () => {
  const s = {}; for (const a in SECENEK) s[a] = rast(SECENEK[a])[0];
  s.gozluk = Math.random() < 0.3; s.biyik = Math.random() < 0.3; s.papyon = Math.random() < 0.25;
  s.bocek = Math.random() < 0.7 ? VARSAYILAN.bocek : rast(RENK.bocek[1]); for (const a of ["ust", "aksan", "taban"]) s[a] = rast(RENK[a][1]);
  if (s.ust === s.aksan) s.aksan = "#d3a02c";
  degistir(s);
};
$("geri").onclick = () => { const o = gecmis.pop(); if (o) { degistir(JSON.parse(o), false); panelCiz(); } $("geri").disabled = !gecmis.length; };
const bas = (d) => { const a = d.getAttribute("aria-pressed") !== "true"; d.setAttribute("aria-pressed", String(a)); return a; };
$("don").onclick = (e) => { sahne.c.autoRotate = bas(e.currentTarget); };
$("tek").onclick = (e) => sahne.tekRenk(bas(e.currentTarget) ? "#b9bfc6" : null);
document.querySelectorAll("[data-bak]").forEach((b) => { b.onclick = () => sahne.bak(b.dataset.bak); });
$("boy").oninput = (e) => { boy = +e.target.value; olcumYaz(); };
$("boy").onchange = sakla;

const ascii = (t) => t.toLowerCase().replace(/[çğıöşü]/g, (h) => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" })[h]).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
function dosyaAdi() {
  const h = HAZIR.find(([id]) => secili("hazir", id)), ad = ascii(secim.yazi) || (h ? h[0] : secim.kiyafet === "yok" ? "ozel" : secim.kiyafet);
  return `lulu_${ad}_${boy / 10}cm`.replace(".", "-");
}
function kaydet(veri, ad, tur) { const u = URL.createObjectURL(veri instanceof Blob ? veri : new Blob([veri], { type: tur })), a = el("a", { href: u, download: ad }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
const BICIM = {
  stl: ["model/stl", "Her dilimleyicide açılır. Tek parça ve renksizdir; tek renk baskı için en kolayı."],
  "3mf": ["model/3mf", "Her renk ayrı parçadır. Çok renkli yazıcılar ve Bambu Studio, PrusaSlicer, OrcaSlicer için."],
  obj: ["model/obj", "Blender gibi 3D programlarda düzenlemek için. Renkler dosyanın içindedir; bazı programlar göstermez."],
  glb: ["model/gltf-binary", "Renkli görüntü dosyası: web sayfası, oyun, sunum ve telefonda 3D bakmak için. Baskı için STL ya da 3MF seç."],
  ply: ["application/octet-stream", "Renkli tek model. MeshLab, Blender ve renkli baskı servisleri için."],
};
let duzen = "ayri";
const ayriMi = () => yapi !== "tek" && bicim !== "glb" && duzen === "ayri";
function bicimSec(b) {
  bicim = b; const B = b.toUpperCase(), parcali = yapi !== "tek", sayi = +$("parcaSayi").textContent;
  $("duzenSec").hidden = !parcali || b === "glb";
  $("indirDugme").textContent = ayriMi() ? `${sayi ? sayi + " p" : "P"}arçayı ayrı ayrı indir` : B + " indir"; $("indirDugme").dataset.sayac = `Lülü ${B} indir`;
  $("dosyaNot").textContent = !parcali ? BICIM[b][1] : b === "glb" ? "Renkli görüntü dosyası, parçalar takılı durur. Baskı için STL ya da 3MF seç."
    : ayriMi() ? `Her parça kendi ${B} dosyasında, bir ZIP içinde sıra numarasıyla gelir. Tek bir parça için aşağıdaki listeden indir.`
    : b === "stl" ? "Bütün parçalar yan yana dizili, tek STL. Hepsini bir seferde aynı renkte basmak için." : "Bütün parçalar yan yana dizili, tek dosyada ama ayrı nesneler hâlinde gelir.";
  document.querySelectorAll(".lu-tekindir").forEach((d) => { d.textContent = b === "glb" ? "STL indir" : B + " indir"; });
}
document.querySelectorAll('[name="duzen"]').forEach((r) => { r.onchange = () => { duzen = r.value; bicimSec(bicim); }; });
function dosyaIste(deneme, tek) {
  if (!dosyaIsci) dosyaIsci = new Worker(new URL("isci.js?v=" + SURUM, import.meta.url), { type: "module" });
  const kilit = (k) => { $("indirDugme").disabled = $("deneme").disabled = k; document.querySelectorAll('[name="bicim"], [name="duzen"], .lu-tekindir').forEach((r) => { r.disabled = k || (r.className === "lu-tekindir" && !parcaHazir); }); $("cubuk").hidden = !k; $("cubuk").firstElementChild.style.width = "4%"; };
  const bitti = (t) => { kilit(false); $("dosyaNot").textContent = t; };
  const cok = () => { dosyaIsci = null; bitti("Dosya hazırlanamadı. Cihazın belleği yetmemiş olabilir; diğer sekmeleri kapatıp yeniden dene."); };
  dosyaIsci.onerror = cok;
  dosyaIsci.onmessage = ({ data: m }) => {
    if (m.tur === "ilerleme") $("cubuk").firstElementChild.style.width = Math.round(m.oran * 100) + "%";
    else if (m.tur === "hata") cok();
    else if (m.tur === "dosya") { kaydet(m.veri, m.ad, m.ad.endsWith(".zip") ? "application/zip" : BICIM[m.bicim][0]); const cokTabla = m.tabla > 1 ? ` Parçalar ${m.tabla} tablaya bölündü ve üst üste görünür; bu boyda \"Her parça ayrı dosya\" seç.` : m.ad.endsWith(".zip") ? ` İçinde ${m.adet} ayrı dosya var.` : ""; bitti(`${m.ad} indirildi (${(m.veri.byteLength / 1048576).toFixed(1).replace(".", ",")} MB).${cokTabla}${m.bicim === "glb" || deneme ? "" : " Baskı ayarları aşağıda."}`); }
  };
  const tur = tek && bicim === "glb" ? "stl" : bicim, kok = dosyaAdi() + (yapi === "tek" ? "" : yapi === "soket" ? "_soketli" : "_yapistirmali"), ayri = !tek && ayriMi();
  kilit(true); $("dosyaNot").textContent = deneme ? "Deneme parçası hazırlanıyor…" : "Lülü örülüyor, birkaç saniye sürer…";
  dosyaIsci.postMessage(deneme ? { tur: "dosya", bicim: "stl", gecme: "soket", deneme: true, ad: "lulu_deneme_parcasi.stl" } : { tur: "dosya", gecme: yapi === "tek" ? "" : gecme(), bicim: tur, secim, yazi: yaziAl(), h: tur === "stl" ? 0.36 : 0.45, olcek: olcum ? boy / ustu : null, boy, tek, ayri, kok, ad: ayri ? `${kok}_${tur}.zip` : `${kok}.${tur}` });
}
$("indirDugme").onclick = () => dosyaIste(false);
$("deneme").onclick = () => dosyaIste(true);
$("parcaListe").onclick = (e) => { const d = e.target.closest("[data-parca]"); if (d) dosyaIste(false, d.dataset.parca); };
document.querySelectorAll('[name="bicim"]').forEach((r) => { r.onchange = () => bicimSec(r.value); if (r.checked) bicimSec(r.value); });
$("resim").onclick = () => sahne.resim(1600, 1600, "#232936").toBlob((b) => kaydet(b, dosyaAdi() + ".png"), "image/png");
addEventListener("hashchange", () => { const s = baglantidan(); if (s) { ({ yapi, siki: sikilik, boy } = baskiTemizle(s)); baskiGoster(); degistir({ ...VARSAYILAN, ...s }); sakla(); panelCiz(); } });

// ---------- başla ----------
try { sahne = new Sahne($("tuval")); } catch { durumYaz("3D görüntü açılamadı. Tarayıcında WebGL kapalı görünüyor.", true); }
sekmeSec("hazir"); baskiGoster();
$("paylas").setAttribute("data-share", baglanti());
if (sahne) { isciKur(); olcumYaz(); (secim.yazi ? document.fonts.load('800 64px Inter', secim.yazi) : Promise.resolve()).finally(iste); }
document.fonts.load("800 64px Inter", "Aığş");
