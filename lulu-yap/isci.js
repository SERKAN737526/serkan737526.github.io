// © 2026 Serkan A. Tüm hakları saklıdır.
// Ağır hesaplar burada: sayfa donmadan katmanları örer, ölçer, STL ve 3MF dosyasını hazırlar.
import { derle, izgaraKur, isle, temizle, agYap, denetle, payanda } from "./sdf.js?v=10";
import { lulu, ALT } from "./model.js?v=10";
import { parcala, renkliAg, yatir, diz, denemeParcasi, dosyaAdi } from "./parca.js?v=10";
import { zip, stlYaz, ucmfYaz, objYaz, plyYaz, glbYaz } from "./dosya.js?v=10";

const onbellek = new Map();          // anahtar -> ağ (son kullanılanlar)
let sonIs = 0;
const RENKLI = { "3mf": ucmfYaz, obj: objYaz, glb: glbYaz, ply: plyYaz };
const nefes = () => new Promise((c) => setTimeout(c, 0));

function katmanlar(m) {
  return lulu(m.secim, m.yazi).map((k) => ({ id: k.id, renk: k.renk, ops: k.ops, anahtar: k.id + JSON.stringify(k.ops, (a, v) => a === "bit" ? v.metin + v.px : v) }));
}
const birlesikKutu = (l) => l.map((k) => k.d.box).reduce((a, b) => a.map((v, i) => i < 3 ? Math.min(v, b[i]) : Math.max(v, b[i])));

async function onizle(m) {
  const hepsi = katmanlar(m), l = hepsi.filter((k) => (k.id === "ten") === (m.dilim === 1));      // en ağır katman ikinci işçide
  if (!m.dilim) postMessage({ tur: "liste", no: m.no, l: hepsi.map((k) => ({ id: k.id, renk: k.renk, anahtar: k.anahtar })) });
  for (const h of m.adimlar) {
    for (const k of l) {
      const a = h + k.anahtar;
      if (m.varOlan.includes(k.anahtar)) continue;
      let ag = onbellek.get(a);
      if (!ag) {
        const d = derle(k.ops);
        ag = agYap(isle(izgaraKur(d.box, h), d), d);
        onbellek.set(a, ag);
        if (onbellek.size > 160) onbellek.delete(onbellek.keys().next().value);
        await nefes();
        if (m.no !== sonIs) return;
      }
      postMessage({ tur: "ag", no: m.no, id: k.id, renk: k.renk, anahtar: k.anahtar, h, son: h === m.adimlar[m.adimlar.length - 1], p: ag.p, n: ag.n, t: ag.t });
    }
    postMessage({ tur: "adim", no: m.no, h });
    await nefes();
    if (m.no !== sonIs) return;
  }
  if (m.dilim) return;
  const g = await butun(hepsi, 0.7, () => m.no !== sonIs);
  if (!g) return;
  payanda(g);
  const r = denetle(g), ust = tepe(g);
  postMessage({ tur: "olcum", no: m.no, hacim: r.hacim, yuzey: r.yuzey, dik: r.dik, ada: r.ada, ust });
}

// En üst dolu noktanın kaide altından yüksekliği, mm
function tepe({ d, o, h, n }) { for (let i = d.length - 1; i >= 0; i--) if (d[i] < 0) return o[2] + Math.floor(i / (n[0] * n[1])) * h - ALT; return 0; }
// Önizleme ölçümü bitmeden indirilirse gerçek boy burada ölçülür; yoksa figür seçilenden kısa çıkar
const olcekBul = async (m) => m.olcek || m.boy / tepe(await butun(katmanlar(m), 0.7, () => false));

async function butun(l, h, dur) {
  for (const k of l) k.d = derle(k.ops);
  const g = izgaraKur(birlesikKutu(l), h);
  for (const k of l) { isle(g, k.d); await nefes(); if (dur()) return null; }
  temizle(g);
  return g;
}

async function dosya(m) {
  m.olcek = await olcekBul(m);
  const l = katmanlar(m), h = m.h / m.olcek, ilerle = (o) => postMessage({ tur: "ilerleme", oran: o });
  if (m.bicim === "stl") {
    for (const k of l) k.d = derle(k.ops);
    const g = izgaraKur(birlesikKutu(l), h);
    for (let i = 0; i < l.length; i++) { isle(g, l[i].d); ilerle((i + 1) / l.length * 0.7); }
    temizle(g); payanda(g); ilerle(0.8);
    const veri = stlYaz(agYap(g), m.olcek, ALT);
    postMessage({ tur: "dosya", bicim: "stl", ad: m.ad, veri }, [veri]);
  } else {
    const parca = [], g = await butun(l, 0.7, () => false), bag = payanda(g);
    if (bag.length) l.push({ id: "payanda", renk: m.secim.bocek, ops: bag });
    for (let i = 0; i < l.length; i++) {
      const d = derle(l[i].ops), ag = agYap(isle(izgaraKur(d.box, h), d), m.bicim === "glb" ? d : undefined);
      if (ag.t.length) parca.push({ ad: l[i].id, renk: l[i].renk, ...ag });
      ilerle((i + 1) / l.length * 0.8);
    }
    const veri = await RENKLI[m.bicim](parca, m.olcek, ALT);
    postMessage({ tur: "dosya", bicim: m.bicim, ad: m.ad, veri }, [veri]);
  }
}

// ---------- tak-çıkar sürüm ----------
function parcaGoster(m) {
  const r = parcala(m.secim, m.yazi, m.h, m.gecme, m.olcek), l = r.parca.map((p) => ({ ad: p.ad, ayir: p.ayir, ...renkliAg(p) }));
  postMessage({ tur: "parca", no: m.no, l });
}
const birlestir = (l) => {
  let nv = 0, nt = 0; for (const k of l) { nv += k.p.length; nt += k.t.length; }
  const p = new Float32Array(nv), t = new Uint32Array(nt); let a = 0, b = 0;
  for (const k of l) { p.set(k.p, a); for (let i = 0; i < k.t.length; i++) t[b + i] = k.t[i] + a / 3; a += k.p.length; b += k.t.length; }
  return { p, t };
};
let sonParca = null;
async function parcaDosya(m) {
  const ilerle = (o) => postMessage({ tur: "ilerleme", oran: o });
  if (!m.deneme) m.olcek = await olcekBul(m);
  // Parçalar bir kez hazırlanır; sırayla indirilen her parça için yeniden hesaplanmaz (yazının metni seçimin içindedir)
  const anahtar = m.deneme ? "" : JSON.stringify([m.secim, m.h, m.gecme, m.olcek]);
  if (m.deneme || !sonParca || sonParca.anahtar !== anahtar) {
    const parca = m.deneme ? denemeParcasi() : parcala(m.secim, m.yazi, m.h / m.olcek, m.gecme, m.olcek, ilerle).parca;
    sonParca = { anahtar, l: parca.map((p) => [p, renkliAg(p)]) };
  }
  const olcek = m.deneme ? 1 : m.olcek, l = sonParca.l.map(([p, a]) => m.bicim === "glb" ? { ...a, ad: p.ad } : yatir(p, a, olcek));
  const isim = (i) => `${String(i + 1).padStart(2, "0")}_${dosyaAdi(l[i].ad)}.${m.bicim}`;
  const yaz = (k) => m.bicim === "stl" ? stlYaz(k) : m.bicim === "3mf" ? ucmfYaz([k], 1, 0, true) : RENKLI[m.bicim]([k]);
  let veri, tabla = 1, ad = m.ad;
  if (m.tek !== undefined) { const i = l.findIndex((k) => k.ad === m.tek); veri = await yaz(l[i]); ad = `${m.kok}_${isim(i)}`; }
  else if (m.ayri) { const d = []; for (let i = 0; i < l.length; i++) d.push([isim(i), await yaz(l[i])]); veri = await zip(d); }
  else if (m.bicim === "glb") veri = glbYaz(l, olcek, ALT);
  else { tabla = diz(l); veri = m.bicim === "stl" ? stlYaz(birlestir(l)) : m.bicim === "3mf" ? await ucmfYaz(l, 1, 0, true) : await RENKLI[m.bicim](l); }
  postMessage({ tur: "dosya", bicim: m.bicim, ad, veri, tabla, adet: l.length }, [veri]);
}

onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.tur === "onizle") { sonIs = m.no; await onizle(m); } else if (m.tur === "parca") parcaGoster(m); else if (m.gecme) await parcaDosya(m); else await dosya(m);
  } catch (hata) { postMessage({ tur: "hata", is: m.tur, metin: String(hata && hata.message || hata) }); }
};
