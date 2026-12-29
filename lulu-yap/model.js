// © 2026 Serkan A. Tüm hakları saklıdır.
// Lülü'nün tarifi: seçimler girer, renk renk katmanlar çıkar. Ölçüler mm, figür 100 mm boy için çizilidir.
// Yönler: x sağa, y arkaya (yüz -y'ye bakar), z yukarı. Kaidenin üstü z = 8.
import { topla, fark, carp, birim, egri, donusum } from "./sdf.js?v=11";

export const ALT = 1.6;   // kaidenin altı (dosyaya yazılırken sıfıra çekilir)

// ---------- seçenekler ----------
export const SECENEK = {
  kiyafet: [["onluk", "Önlük"], ["asci", "Aşçı ceketi"], ["tulum", "Tulum"], ["yelek", "İşçi yeleği"], ["forma", "Forma"], ["takim", "Takım elbise"], ["kapuson", "Kapüşonlu"], ["kaftan", "Kral kaftanı"], ["atlet", "Atlet"], ["hasta", "Hastane önlüğü"], ["bagli", "Kolları bağlı gömlek"], ["yok", "Kıyafetsiz"]],
  sapka: [["yok", "Şapkasız"], ["asci", "Aşçı şapkası"], ["baret", "Baret"], ["kep", "Mezuniyet kepi"], ["kasket", "Kasket"], ["hasir", "Hasır şapka"], ["yilbasi", "Yılbaşı şapkası"], ["tac", "Taç"], ["bere", "Ressam beresi"], ["kaptan", "Kaptan şapkası"]],
  esya: [["yok", "Boş el"], ["firca", "Fırça"], ["kepce", "Kepçe"], ["anahtar", "İngiliz anahtarı"], ["cekic", "Çekiç"], ["mikrofon", "Mikrofon"], ["cicek", "Papatya"], ["kalem", "Dev kalem"], ["kupa", "Kupa"], ["telefon", "Telefon"], ["pano", "Not panosu"], ["dondurma", "Dondurma"], ["tarak", "Tarak"]],
  yan: [["yok", "Boş"], ["dis", "Dev diş"], ["top", "Futbol topu"], ["kitap", "Kitaplar"], ["canta", "Alet çantası"], ["hediye", "Hediye paketi"], ["demlik", "Çaydanlık"], ["kaktus", "Kaktüs"], ["kedi", "Kedi"], ["dumen", "Gemi dümeni"], ["gitar", "Gitar"], ["tablo", "Tablo"], ["bavul", "Bavul"], ["bilgisayar", "Bilgisayar"]],
  durus: [["klasik", "Klasik"], ["selam", "Selam veren"], ["zafer", "Kollar havada"], ["belde", "El belde"], ["dusun", "Düşünceli"], ["dizde", "Eller dizde"]],
  ifade: [["dogal", "Doğal"], ["siritan", "Sırıtan"], ["gulen", "Gülümseyen"], ["saskin", "Şaşkın"], ["kirpan", "Göz kırpan"], ["uykulu", "Uykulu"], ["kizgin", "Kızgın"]],
  kaide: [["koseli", "Köşeli"], ["oval", "Oval"]],
};
export const AKSESUAR = [["gozluk", "Gözlük"], ["biyik", "Pala bıyık"], ["papyon", "Papyon"], ["stetoskop", "Stetoskop"], ["kulaklik", "Kulaklık"]];

export const VARSAYILAN = {
  kiyafet: "onluk", sapka: "yok", esya: "firca", yan: "dis", durus: "klasik", ifade: "dogal", kaide: "koseli",
  gozluk: false, biyik: false, papyon: false, stetoskop: false, kulaklik: false, yazi: "", bocek: "#a35a26", ust: "#f4f4f0", aksan: "#8d949c", taban: "#3d6f8e",
};

export const HAZIR = [
  ["teknisyen", "Diş teknisyeni", {}],
  ["atletli", "Atletli Lülü", { kiyafet: "atlet", esya: "yok", yan: "yok", durus: "dizde", ifade: "kizgin", ust: "#fbfaf5", bocek: "#b8621f", taban: "#e9e6de", kaide: "oval" }],
  ["bagli", "Kolu bağlı Lülü", { kiyafet: "bagli", esya: "yok", yan: "yok", durus: "klasik", ifade: "saskin", ust: "#e9e4d6", aksan: "#b79f78", bocek: "#94501f", taban: "#8fb3a2" }],
  ["asci", "Aşçı", { kiyafet: "asci", sapka: "asci", esya: "kepce", yan: "demlik", biyik: true, ust: "#f7f5ee", aksan: "#c62f2b", taban: "#7a3b34" }],
  ["tamirci", "Tamirci", { kiyafet: "tulum", sapka: "kasket", esya: "anahtar", yan: "canta", ifade: "kirpan", ust: "#2f5fa8", aksan: "#d9d4c7", taban: "#4a5058" }],
  ["insaat", "İnşaat ustası", { kiyafet: "yelek", sapka: "baret", esya: "cekic", yan: "canta", durus: "belde", ust: "#f07c1e", aksan: "#33445c", taban: "#6b6f73" }],
  ["futbolcu", "Futbolcu", { kiyafet: "forma", esya: "kupa", yan: "top", durus: "zafer", ifade: "siritan", ust: "#c8202f", aksan: "#ffffff", taban: "#3b8f4a" }],
  ["ogretmen", "Öğretmen", { kiyafet: "takim", esya: "kalem", yan: "kitap", gozluk: true, ifade: "gulen", ust: "#4b5a49", aksan: "#a8322d", taban: "#6a4a33" }],
  ["mezun", "Mezun", { kiyafet: "takim", sapka: "kep", esya: "cicek", yan: "kitap", durus: "selam", ifade: "siritan", ust: "#23262e", aksan: "#d3a02c", taban: "#33507a" }],
  ["sarkici", "Şarkıcı", { kiyafet: "takim", esya: "mikrofon", yan: "yok", durus: "selam", ifade: "saskin", papyon: true, ust: "#7b2454", aksan: "#1f1f25", taban: "#2a2a33" }],
  ["bahcivan", "Bahçıvan", { kiyafet: "tulum", sapka: "hasir", esya: "cicek", yan: "kaktus", ifade: "gulen", ust: "#4f7d3a", aksan: "#e6c25a", taban: "#7a5a3c" }],
  ["yilbasi", "Yılbaşı", { kiyafet: "yok", sapka: "yilbasi", esya: "yok", yan: "hediye", durus: "selam", ifade: "siritan", papyon: true, ust: "#c62828", aksan: "#1f8a4c", taban: "#dfe8ee" }],
  ["kral", "Kral", { kiyafet: "kaftan", sapka: "tac", esya: "kupa", yan: "yok", durus: "belde", biyik: true, ust: "#a3202c", aksan: "#6d2c91", taban: "#4b2a6b" }],
  ["dusunur", "Düşünür", { kiyafet: "onluk", esya: "kalem", yan: "kitap", durus: "dusun", gozluk: true, ifade: "uykulu", aksan: "#54708f", taban: "#4a4a55" }],
  ["doktor", "Doktor", { esya: "pano", yan: "kitap", stetoskop: true, aksan: "#5f7f9e", taban: "#2f7f86" }],
  ["yazilimci", "Yazılımcı", { kiyafet: "kapuson", esya: "telefon", yan: "bilgisayar", gozluk: true, kulaklik: true, ust: "#2c3440", aksan: "#4fd1c5", taban: "#23262e" }],
  ["ressam", "Ressam", { kiyafet: "tulum", sapka: "bere", esya: "firca", yan: "tablo", biyik: true, ust: "#e9e4d6", aksan: "#2f4f7a", taban: "#7a5a3c" }],
  ["gitarist", "Gitarist", { kiyafet: "atlet", esya: "mikrofon", yan: "gitar", ifade: "kirpan", ust: "#23262e", aksan: "#a8322d", taban: "#4a2f22" }],
  ["kaptan", "Kaptan", { kiyafet: "takim", sapka: "kaptan", esya: "yok", yan: "dumen", durus: "klasik", biyik: true, ust: "#1f2d4d", aksan: "#d3a02c", taban: "#4d6f94" }],
  ["hasta", "Lülü lü lüüğğ", { kiyafet: "hasta", esya: "yok", yan: "yok", durus: "zafer", ifade: "siritan", ust: "#cfe3dc", aksan: "#5d8f86", bocek: "#b5682a", taban: "#7fa39a" }],
  ["berber", "Berber", { kiyafet: "asci", esya: "tarak", yan: "kedi", biyik: true, ust: "#7fc4c0", aksan: "#22343a", taban: "#8a4a3c" }],
];

// Bilinmeyen değerleri eler (paylaşım bağlantısından gelen veri de buradan geçer)
export function secimTemizle(s = {}) {
  const c = { ...VARSAYILAN };
  for (const a in SECENEK) if (SECENEK[a].some(([k]) => k === s[a])) c[a] = s[a];
  for (const [a] of AKSESUAR) if (typeof s[a] === "boolean") c[a] = s[a];
  for (const a of ["bocek", "ust", "aksan", "taban"]) if (/^#[0-9a-f]{6}$/i.test(s[a] || "")) c[a] = s[a];
  if (c.kiyafet === "bagli") { c.esya = "yok"; c.durus = "klasik"; }       // kollar gömleğe bağlı: el boş
  if (typeof s.yazi === "string") c.yazi = s.yazi.replace(/\s+/g, " ").slice(0, 18);
  return c;
}

const UZUN = { onluk: 1, takim: 1, asci: 1, kapuson: 1, kaftan: 1, bagli: 1 };        // uzun yenli kıyafetler
// ---------- tarif kısaltmaları ----------
const kol = (p, d, k = 0, op = "add", ek) => ({ t: "limb", p, d, k, op, ...ek });
const top = (c, d, k = 0, op = "add") => ({ t: "ball", c, r: (Array.isArray(d) ? d : [d, d, d]).map((v) => v / 2), k, op });
const kutu = (c, b, r = 0.5, k = 0, op = "add") => ({ t: "box", c, h: b.map((v) => v / 2), r, k, op });
const levha = (poly, y, r = 0, k = 0, op = "add") => ({ t: "slab", poly, y, r, k, op });
const obek = (ops, k = 0, yer = {}, op = "add") => ({ t: "group", ops: ops.flat(9).filter(Boolean), k, op, ...yer });
const oyuk = (p, d, yan = -1, by = 0.5, s = 0.25) => ({ t: "line", op: "lift", p, d, yan, by: -by, s });
const kabart = (m, by, s = 0.25) => ({ ...m, op: "lift", by, s });
const halka = (c, n, R, w = 0.9, by = -0.45) => ({ t: "ring", op: "lift", c, n, R, w, by, s: 0.25 });
const sis = (by) => ({ t: "all", op: "lift", by, s: 0.2 });
const ayna = (p) => [-p[0], p[1], p[2]];
const cift = (f) => [f(1), f(-1)];
const dortgen = (cx, cz, w, h) => [[cx - w / 2, cz - h / 2], [cx + w / 2, cz - h / 2], [cx + w / 2, cz + h / 2], [cx - w / 2, cz + h / 2]];
const daire = (cx, cz, r, n = 28) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * 2 * Math.PI), cz + r * Math.sin(i / n * 2 * Math.PI)]);
const cevre = (parcalar) => parcalar.flatMap((p) => egri(p, 6).slice(0, -1));   // köşelerde kırılan yumuşak kapalı çizgi

export function cerceve(o, z, on) {
  // z ekseni verilen yönde, -y'si "on" yönüne bakan yerel eksen takımı
  z = birim(z);
  let y = topla([-on[0], -on[1], -on[2]], z, on[0] * z[0] + on[1] * z[1] + on[2] * z[2]);
  y = birim(y);
  const x = carp(y, z);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2], ...o];
}

// ---------- eller ----------
function yumruk(m, r = 1.7) {
  // Yerel eksen: z tutulan sapın yönü, -y parmak uçlarının tarafı
  const R = r + 1.3, ic = [top([0, r + 2.4, 0.2], [8.2, 6, 9.6])];
  for (const [z, b] of [[-3.5, 0.92], [-0.4, 1], [2.7, 0.97]]) {
    ic.push(kol([[R + 0.5, 1.8, z], [R + 0.7, -1.2, z], [1.4, -R - 0.7, z], [-1.5, -R + 0.1, z]], [3.3 * b, 3.2 * b, 3.1 * b, 2.5 * b], 0.3));
    ic.push(top([R + 0.9, -0.9, z], 3.7 * b, 0.25));
  }
  ic.push(kol([[-R - 0.2, 2.2, 1.6], [-R - 0.7, -0.6, 3.6], [-1.2, -R - 0.2, 5.4]], [3.8, 3.3, 2.5], 0.4));
  return obek(ic, 1, { m });
}
function acikEl(m) {
  // z parmak yönü, -y avuç içi (öne bakar)
  const ic = [top([0, 0, 2.2], [8, 4.8, 7.6])];
  for (const [x, a, u, d] of [[-3, -20, 6.6, 2.7], [-1, -6, 8, 2.9], [1.15, 7, 7.8, 2.9], [3.1, 21, 6.4, 2.7]]) {
    const s = Math.sin(a * Math.PI / 180), c = Math.cos(a * Math.PI / 180);
    ic.push(kol([[x * 0.8, 0, 3.6], [x + s * u * 0.55, -0.35, 5 + c * u * 0.55], [x + s * u, -0.9, 5 + c * u]], [3.1, d, d * 0.86], 0.5));
  }
  ic.push(kol([[3.1, 0, 0.9], [5.6, -0.6, 2.4], [7, -1.2, 4.8]], [3.4, 2.9, 2.4], 0.6));
  return obek(ic, 1, { m });
}
const dayaliEl = (dz) => [       // yandaki eşyanın üstünde duran el
  top([22.9, -5, 40.4 + dz], [9.6, 7.6, 5.6], 1.2), top([22.9, -4.4, 38 + dz], [8.4, 5.4, 6], 0.8),
  ...[[19.6, 18.9, 18.2, -8.9, -11], [22.9, 22.85, 22.8, -10, -13.2], [26.2, 26.8, 27.4, -9.1, -11.4]].flatMap(([a, b, c, y1, y2]) => [
    kol([[a, -6, 40.4 + dz], [b, y1, 40 + dz], [c, y2, 36.3 + dz]], [3.5, 3.1, 2.4], 0.4), top([b, y1 + 0.1, 40.1 + dz], 3.7, 0.25)]),
  kol([[19.4, -3, 40.4 + dz], [15.6, -5.6, 37.4 + dz], [15.4, -8, 34 + dz]], [3.4, 2.9, 2.3], 0.5),
];
const YAN_YUKSEKLIK = { dumen: -0.4, dis: 0, top: -0.6, kitap: 0, canta: -0.6, hediye: 0, demlik: -0.4, kaktus: 0, kedi: -2.4, gitar: 0.6, tablo: 0, bavul: -0.4, bilgisayar: 0 };

// ---------- duruşlar ----------
function durus(s) {
  const bos = s.esya === "yok", dolu = s.yan !== "yok";
  const belde = (y) => ({ E: [20.2 * y, 2.6, 40.6], W: [14.4 * y, -4.6, 33.6], tur: "bel" });
  // El dizin üstüne iner, parmaklar dizin önünden sarkar
  const diz = (y) => ({ E: [19.6 * y, 1, 37.4], W: y < 0 ? [-14.8, -5, 27.2] : [14, -4.6, 27.6], K: y < 0 ? [-12.4, -5, 19.4] : [11.8, -4.2, 19.8], tur: "diz" });
  const tut = { E: [-17.8, 1.4, 39.8], W: [-20, -3.8, 45.6], G: [-20, -8.2, 48], tur: "tut" };
  const d = {
    klasik: { bas: [-3, 6, -9], R: tut, L: dolu ? { E: [20.4, -0.6, 46], W: [22.4, -3.2, 42.8 + YAN_YUKSEKLIK[s.yan]], tur: "dayali" } : belde(1) },
    selam: { bas: [-3, -7, 8], R: tut, L: { E: [19.8, 0.4, 42.4], W: [24, -2, 51.5], tur: "acik", yon: [0.24, -0.1, 1] } },
    zafer: { bas: [-6, 0, 0], R: { E: [-20.4, 0.4, 51.5], W: [-24, -2, 60.5], G: [-24.4, -6.2, 63.6], tur: "tut", kisa: true }, L: { E: [20.4, 0.4, 51.5], W: [24.2, -2, 60.5], tur: "acik", yon: [0.3, -0.1, 1] } },
    belde: { bas: [-3, 5, 7], R: tut, L: belde(1) },
    dusun: { bas: [-1, 7, -7], R: tut, L: { E: [17.4, -5, 38.6], W: [11.6, -11.6, 44.6], tur: "cene" } },
    dizde: { bas: [-5, 0, 0], R: tut, L: dolu ? { E: [20.4, -0.6, 46], W: [22.4, -3.2, 42.8 + YAN_YUKSEKLIK[s.yan]], tur: "dayali" } : diz(1) },
  }[s.durus];
  if (s.kiyafet === "bagli") { const kv = (y) => ({ E: [17 * y, -3.4, 38], W: [6 * y, -12, 36], tur: "bagli" }); return { bas: [-4, 5, -6], R: kv(-1), L: kv(1) }; }
  if (bos) d.R = s.durus === "zafer" ? { ...d.R, tur: "yumruk" } : s.durus === "dizde" ? diz(-1) : { ...belde(-1) };
  if (d.R.G) {
    // Sapın alt ucu havada başlamasın diye kıyafete (ya da kol yenine) gömülür
    const alt = d.R.kisa ? topla(d.R.E, [0.4, -1.6, 1.2]) : { onluk: [-12.4, -6.6, 28.6], kaftan: [-12.4, -6.6, 28.6], atlet: [-9.4, -5.6, 28], yok: [-8.6, -4.2, 27.4] }[s.kiyafet] || [-10, -6.6, 28];
    d.R.alt = alt; d.R.eksen = birim(fark(d.R.G, alt)); d.R.boy = Math.hypot(...fark(d.R.G, alt));
    d.R.m = cerceve(d.R.G, d.R.eksen, [0.12, -1, 0]);
  }
  return d;
}
const omuz = (y) => [8 * y, 0, 49.6];
const orta = (y, K) => { const S = omuz(y), a = topla(S, fark(K.E, S), 0.55); return [a[0], a[1], a[2] + 1.6]; };
const ara = (a, b, t) => topla(a, fark(b, a), t);

function elYap(K, y) {
  if (K.tur === "tut") return [yumruk(K.m)];
  if (K.tur === "yumruk") return [yumruk(cerceve(topla(K.W, [0.4 * y, -2.8, 2.4]), [0.15 * y, 0, 1], [0, -1, 0]), 1.1)];
  if (K.tur === "acik") return [acikEl(cerceve(topla(K.W, birim(fark(K.W, K.E)), 1.8), K.yon, [0, -1, 0]))];
  if (K.tur === "bel") return [top(topla(K.W, [-1.2 * y, -0.6, -1.4]), [7.2, 6.4, 6.6], 1),
    ...[[2.4, 0], [0.2, -2.1], [-2, -4.2]].map(([z, q]) => kol([topla(K.W, [0.4 * y, -3, z - 0.6]), topla(K.W, [-3 * y, -4, z - 1.6]), topla(K.W, [-5.4 * y, -2.6, z - 2.6])], [3.2, 3, 2.4], 0.3))];
  if (K.tur === "diz") { const [x, k, z] = K.K; return [top([x + 0.8 * y, k - 0.6, z + 5], [8.4, 8, 5.4], 1.2), ...[-2.7, 0, 2.7].map((q) => kol([[x + 0.5 * y + q, k - 2.4, z + 5], [x + 0.2 * y + q * 1.1, k - 5, z + 3], [x + q * 1.15, k - 5.6, z - 0.6]], [3.2, 3, 2.4], 0.3)),
    kol([[x - 2.4 * y, k - 0.6, z + 5], [x - 5 * y, k - 2.2, z + 3], [x - 5.2 * y, k - 3.2, z + 0.4]], [3.2, 2.8, 2.3], 0.4)]; }
  if (K.tur === "cene") return [yumruk(cerceve([7.6, -14, 47.4], [-0.75, 0.1, 0.62], [-0.1, -1, 0.1]), 0.9)];
  return dayaliEl(K.W[2] - 42.8);
}

// ---------- gövde ----------
const GOVDE = [[0, 9, 14.5], [0, 6, 19.5], [0, 2.6, 27], [0, 0.8, 42]];
const diken = (a, b) => kol([a, b], [1.9, 0.95], 0.3);

// bol verilirse ten renkli ops parçalara dağıtılır (parca.js); verilmezse hepsi tek katmandır
function ten(s, D, bol) {
  const paca = { tulum: 1, takim: 1, asci: 1, yelek: 1, kapuson: 1 }[s.kiyafet], sort = s.kiyafet === "forma";
  const boyun = kol([[0, 1.6, 42], [0, 1.2, 58]], [9, 10]);
  const o = bol ? [] : [boyun, kafa(s, D)];
  o.push(kol(GOVDE, [[8, 7, 6], [17, 14, 8], [21, 17, 9], [16, 12.5, 7]], 1.5));
  if (!paca && !sort) for (const z of [18, 21.8, 25.6, 29.4, ...(s.kiyafet === "yok" ? [33.2, 37, 40.8] : [])])
    o.push({ t: "line", op: "lift", p: [[-14, z + 1.5], [0, z], [14, z + 1.5]], d: 1.2, yan: -1, by: -0.9, s: 0.45 });
  // Bacaklar
  for (const [y, dz, K, A, P1, P2] of [[-1, 0, [-12, -4.5, 19], [-10.4, 0.5], [-13, -12, 8.6], [-8.2, -10.6, 8.4]], [1, 0, [10.4, -2, 19], [8.6, 3], [9.6, -8.8, 8.6], [5.4, -8, 8.4]]]) {
    const o1 = [(6.5 * y + K[0]) / 2 + 0.6 * y, (1.5 + K[1]) / 2 - 0.5, 22.9], bal = [ara(K, [...A, 10], 0.5)[0], K[1] + 2.5, 14.5];
    o.push(kol([[6.5 * y, 1.5, 26], o1, K], [8.2, 7.4, 5], 1), top(K, 6, 0.5));
    o.push(kol([K, bal, [...A, 10]], [4.4, 5, 3.8], 0.5), top([...A, 9.6], 4.9, 0.5));
    const orta1 = ara([...A, 8.8], P1, 0.5);
    o.push(kol([[...A, 8.8], P1], [4.6, 3.4], 1), kol([orta1, P2], [3.8, 2.9], 0.6));
    for (const P of [P1, P2]) { const u = birim(fark(P, [...A, 8.6])); o.push(kol([P, topla(P, u, 1.6)], [2.8, 1.3], 0.3)); }
    if (!paca) {
      if (!sort) o.push(diken([K[0] + y, K[1] + 1.4, 17], [K[0] + 4.1 * y, K[1] + 2.4, 20.3]));
      o.push(diken([bal[0] + y, bal[1] + 0.5, 14.2], [bal[0] + 4.1 * y, bal[1] + 1.5, 17.5]), diken([A[0] + 1.6 * y, A[1] - 0.5, 11.4], [A[0] + 4.7 * y, A[1] + 0.5, 14.6]));
      o.push(halka([bal[0], bal[1] - 0.7, 17.4], [0.2 * y, 0.4, -1], 4), halka([...A, 11.9], [0.1 * y, 0.4, -1], 4));
    }
  }
  const giyim = s.kiyafet !== "yok", uzun = UZUN[s.kiyafet];
  if (bol) { bol.kafa = [kafa(s, D, true)]; bol[giyim ? "ust" : "alt"] = giyim ? [boyun, ...(s.kiyafet === "atlet" ? [[-1, D.R], [1, D.L]].map(([y, K]) => kol([omuz(y), orta(y, K), ara(orta(y, K), K.E, 0.5)], [7.4, 7, 6.8], 1.5)) : [])] : (o.push(boyun), o); bol.alt = o; }
  // Orta kollar: dirsek arkada, el dizin üstünde
  const dizde = s.durus === "dizde", ortak = o, M = dizde ? [20.6, 4.6, 32] : [18.4, 3.4, 31.5], U = dizde ? [20.8, 4.6, bol ? 12.4 : 11.8] : topla([13.6, -4, 22], paca || sort ? [0.6, -1.6, 1.8] : [0, 0, 0]);
  for (const y of [1, -1]) {
    const o = bol && giyim ? (bol[y > 0 ? "ortaSol" : "ortaSag"] = []) : ortak;
    const m = (p) => y > 0 ? p : ayna(p), d = dizde ? [0, 0, 0] : y > 0 ? [-1.4, 2.4, 0.4] : [0, 0, 0], u = topla(U, d);
    o.push(kol([m([9, 4, 40]), m(M)], [5.2, 4], 1), top(m(M), 4.9, 0.4), kol([m(M), m(u)], [3.8, 3.4], 0.6));
    for (const t of [0.3, 0.68]) o.push(diken(m(ara(topla(M, [0, -0.8, 0]), u, t)), m(topla(ara(M, u, t), [1.6, -2.9, 2.6]))));
    for (const t of [0.12, 0.46, 0.8]) { const p = ara(M, u, t); o.push(diken(m(p), m(topla(p, [2.6, 1.9, 2.9])))); }
    o.push(kol([m(topla(U, [0.4, 0.6, 0.6], 1).map((v, i) => v + d[i])), m(topla(u, [1.7, -3, -0.4])), m(topla(u, [0.8, -2.3, -3.6]))], [3, 2.5, 2], 0.3));
    o.push(kol([m(topla(u, [0.4, 0.6, 0.6])), m(topla(u, [-1.6, -3, -0.4])), m(topla(u, [-2.2, -2.3, -3.6]))], [3, 2.5, 2], 0.3));
  }
  // Üst kollar ve eller
  for (const [y, K] of [[-1, D.R], [1, D.L]]) {
    if (K.tur === "bagli") continue;
    // Uzun yende bele ve çeneye dayanan el giysiden çıkarılamaz, üst gövdede kalır; ötekiler ayrı parçadır
    const o = !bol || !giyim ? ortak : uzun && (K.tur === "bel" || K.tur === "cene") ? bol.ust : (bol[y > 0 ? "elSol" : "elSag"] = []);
    o.push(bol && giyim ? kol([ara(orta(y, K), K.E, 0.45), K.E], [6.6, 5.8]) : kol([omuz(y), orta(y, K), K.E], [7, 6.6, 5.8], 1.5), top(K.E, 6.4, 0.6), kol([K.E, K.W], [5.4, 5.4], 0.8), bol && giyim ? null : koltuk(K, y, 5.4, 4));
    o.push(elYap(K, y));
    // Fotoğraflardaki gibi dikenli ön kol; yukarı eğik olduğu için destek istemez
    if (!uzun && K.tur !== "dayali") for (const t of [0.26, 0.6]) { const p = ara(K.E, K.W, t); o.push(diken(p, topla(p, [4.5 * y, 1.4, 3])), diken(p, topla(p, [2 * y, 3.6, 2.8]))); }
    o.push(halka(ara(K.E, K.W, 0.45), fark(K.W, K.E), 4));
  }
  if (bol) for (const a in bol) bol[a] = bol[a].flat(9).filter(Boolean);
  return { ops: o.flat(9).filter(Boolean) };
}
// Dirsekten gövdeye inen perde: dirsek havada başlamaz, desteksiz basılır
const koltuk = (K, y, d1, d2) => kol([topla(K.E, [-0.6 * y, 0.6, -0.6]), [Math.max(Math.abs(K.E[0]) - 11, 7.5) * y, 1.8, K.E[2] - 13]], [d1, d2], 1.5);

const KAFA = (D) => ({ at: [0, 0, 52.6], turn: D.bas });
// Ağız açıklıkları (x, z). Hepsi öne taşan üst dudağın altında durur.
const GULUS = cevre([[[-7, 13.4], [-4.6, 11.9], [0, 11.5], [4.6, 11.9], [7, 13.4]], [[7, 13.4], [5.4, 9.4], [2.6, 7.4], [0, 6.9], [-2.6, 7.4], [-5.4, 9.4], [-7, 13.4]]]);
const AGIZ = {
  dogal: cevre([[[-4.3, 11.6], [-2.4, 12.4], [0, 12.6], [2.4, 12.4], [4.3, 11.6]], [[4.3, 11.6], [3.7, 9.4], [2.2, 8.5], [0, 8.7], [-2.2, 8.5], [-3.7, 9.4], [-4.3, 11.6]]]),
  siritan: GULUS, kirpan: GULUS,
  saskin: daire(0, 9, 1).map(([x, z]) => [x * 3.5, 9 + (z - 9) * 3.9]),
  uykulu: cevre([[[-3.4, 11.2], [0, 11.9], [3.4, 11.2]], [[3.4, 11.2], [1.8, 9.6], [-1.6, 9.4], [-3.4, 11.2]]]),
  kizgin: cevre([[[-4.6, 9.4], [-2.4, 11.4], [0, 11.8], [2.4, 11.4], [4.6, 9.4]], [[4.6, 9.4], [2.4, 9.7], [0, 9.9], [-2.4, 9.7], [-4.6, 9.4]]]),
};
const GOZ = [8.9, -6.5, 20.6], GOZ_R = 4.9;       // göz küresinin merkezi (sol göz; sağ göz aynası)
const ANTEN = [[4.1, -5.4, 26], [5.2, -5, 29.8], [7.8, -3.8, 35], [12, -2, 40.2], [19.4, 0, 45]];
function antenKol(y) {
  const ps = [], ds = [];
  egri(ANTEN, 8).slice(0, 33).forEach((p, i) => { ps.push([p[0] * y, p[1], p[2]]); ds.push(3.05 - i * 0.022 + (i % 2 ? 0.32 : -0.3)); });
  return kol(ps, ds, 0.4, "add", { duz: true });
}

function kafa(s, D, ayri) {
  const f = s.ifade, uykulu = f === "uykulu", kizgin = f === "kizgin";
  const kapak = (y) => {
    const kapali = f === "kirpan" && y > 0, R = GOZ_R;
    const p = [top([0, 1.2, 0], [11, 10.4, 11.2])];
    if (kapali) p.push(top([0, 0.3, 0], [10.6, 11, 10.4], 0.5), oyuk([[-4.4, 0.6], [-2, -1.4], [0, -1.9], [2, -1.4], [4.4, 0.6]], [0.6, 1.1, 1.2, 1.1, 0.6], -1, 0.8), oyuk([[-3.4, 3.4], [0, 4.2], [3.4, 3.4]], [0.5, 0.8, 0.5], -1, 0.4));
    else p.push(levha(dortgen(0, 0, 20, 20), [-12, 0.2], 0, 0, "cut"));
    // İnce göz kapağı kenarı, altında iki kat torba
    p.push(kol([...Array(13)].map((_, i) => { const q = i * Math.PI / 6; return [(R + 0.2) * Math.cos(q), 0.2, (R + 0.3) * Math.sin(q)]; }), 1.3));
    p.push(kol([[-4.6, -0.5, 2.4], [-3.1, -0.9, 4.3], [0, -1.1, 5.4], [3.1, -0.9, 4.3], [4.6, -0.5, 2.4]], [1, 1.6, 1.8, 1.6, 1], 0.5));
    p.push(kol([[-4.9, -0.4, -2.6], [-2.8, -1.6, -5], [0.4, -2, -5.9], [3.4, -1.4, -4.8], [5, -0.2, -2.4]], [0.9, 1.9, 2.2, 1.9, 0.9], 0.5));
    if (uykulu) p.push(obek([top([0, 0.6, 0], [10.6, 10.8, 10.6]), { t: "half", n: [0, 0.2, -1], o: -0.2, op: "keep", k: 0.4 }], 0.3));
    if (kizgin) p.push(obek([top([0, 0.6, 0], [10.8, 11, 10.8]), { t: "half", n: [0.5 * y, 0.15, -0.86], o: -1.1, op: "keep", k: 0.4 }], 0.3), kol([[-4.6 * y, -3.4, 0.9], [-1.4 * y, -4.7, 2.7], [2 * y, -3.6, 4.4], [4 * y, -0.6, 4.6]], [2.6, 2.6, 2.2, 1.4], 1));
    return obek(p, 1, { at: [GOZ[0] * y, GOZ[1] - 0.4, GOZ[2]], turn: [0, 0, 26 * y] });
  };
  const gul = f === "gulen" || f === "siritan" || f === "kirpan";
  const o = [
    // Kafatası: gözlerde en geniş, çeneye doğru daralır
    top([0, 1.4, 18.6], [22.4, 21, 19]),
    kol([[0, 0.4, 19], [0, -0.6, 12.4], [0, -1, 6], [0, -0.2, -1.2]], [[21.6, 19, 10], [19.6, 17.6, 9], [15.2, 14.8, 8], [10, 9, 4.6]], 3),
    // Alından üst dudağa inen burun sırtı; dudak ağzın üstünde saçak gibi durur
    kol([[0, -6.6, 24], [0, -9.4, 18.6], [0, -11.2, 15.2]], [[6.4, 5, 5], [8, 6.4, 6], [10.4, 6.2, 4.4]], 1.6),
    kol([[-4.4, -10.2, 13.4], [-2, -11.9, 13.5], [0, -12.4, 13.6], [2, -11.9, 13.5], [4.4, -10.2, 13.4]], [2.2, 2.9, 3.1, 2.9, 2.2], 0.7),
    // Çene: üst üste binen boğumlar
    kol([[-4, -8, 7], [0, -9.7, 6.4], [4, -8, 7]], [3.4, 4.2, 3.4], 1),
    kol([[-3.6, -7, 3.6], [0, -8.6, 3], [3.6, -7, 3.6]], [3.2, 3.8, 3.2], 0.6),
    // Yandaki çene kolları: gözün altından ağzın kenarına iner
    ...cift((y) => kol([[8.4 * y, -6.8, 14], [8.2 * y, -7.8, 10.6], [6.6 * y, -8.7, 7], [4.4 * y, -8.4, 3.8]], [2.4, 3.2, 3, 2], 1.2)),
    ...cift((y) => kol([[9.8 * y, -3.6, 13], [9.4 * y, -5, 8.6], [7.4 * y, -6.2, 4.4], [5 * y, -6.2, 1.2]], [2.2, 3, 2.8, 1.8], 1.2)),
    ...(gul ? cift((y) => top([7.9 * y, -7.6, 14.2], [4.8, 4.4, 4.2], 1.4)) : []),
    ...cift(kapak),
    // Alındaki iki boğum ve üç küçük nokta göz
    ...cift((y) => top([1.75 * y, -8.5, 24.4], 2.5, 0.35)), ...cift((y) => top([1.2 * y, -5.8, 27], 1.5, 0.3)),
    // Dudak çizgisi, burun delikleri, gözenekler, alın kırışıkları
    oyuk([[-4.6, 15.6], [-2.4, 16.2], [0, 16.4], [2.4, 16.2], [4.6, 15.6]], [0.5, 0.9, 1, 0.9, 0.5], -1, 0.45),
    ...cift((y) => oyuk([[1.5 * y, 17.7], [2 * y, 17.4]], 0.9, -1, 0.55)),
    ...[[-3.2, 20.2], [2.9, 19.4], [0.6, 20.8], [-1.4, 19]].map(([x, z]) => oyuk([[x, z], [x + 0.01, z]], 0.75, -1, 0.35)),
    ...cift((y) => oyuk([[3.4 * y, 24.6], [4 * y, 21.4], [4.1 * y, 18.2], [5.2 * y, 15.4]], [0.5, 0.9, 0.9, 0.5], -1, 0.5)),
    ...cift((y) => oyuk([[5.4 * y, 13.8], [7 * y, 12.2], [6.4 * y, 8.8], [4.6 * y, 5.4]], [0.5, 0.9, 0.9, 0.5], -1, 0.45)),
    oyuk([[0, 5.4], [0, 0.4]], [0.5, 1.1], -1, 0.55),
    kizgin ? [oyuk([[-1.1, 22.8], [-0.7, 20.6]], 0.9, -1, 0.6), oyuk([[1.1, 22.8], [0.7, 20.6]], 0.9, -1, 0.6)] : null,
  ];
  if (AGIZ[f]) o.push(obek([levha(AGIZ[f], [-30, -5.4])], 0.35, {}, "cut"));
  if (gul) o.push(...cift((y) => oyuk([[6.6 * y, 14.9], [8 * y, 13.6], [8.1 * y, 11.6]], [0.6, 1.1, 0.6], -1, 0.6)));
  if (f === "gulen") o.push(oyuk([[-7.4, 13], [-5, 10], [-2.5, 8.9], [0, 8.6], [2.5, 8.9], [5, 10], [7.4, 13]], [0.9, 1.5, 1.7, 1.7, 1.7, 1.5, 0.9], -1, 2.2, 0.35));
  o.push(...cift((y) => kol([[3.8 * y, -5.5, 24.2], [4.3 * y, -5.3, 26.8]], ayri ? [5.6, 5] : [4.6, 3.8], 0.7)), ...(ayri ? [] : cift(antenKol)));
  return obek(o.flat(9).filter(Boolean), 4, KAFA(D));
}
// Burun sırtı, dudak ve çene ortası fotoğraflardaki gibi daha açık renkli
const YUZ_ACIK = cevre([[[-2, 23], [0, 23.8], [2, 23]], [[2, 23], [3.5, 20], [3.9, 17], [5.8, 14.4], [6.6, 11], [5.4, 7], [3, 3.4], [0, 2]], [[0, 2], [-3, 3.4], [-5.4, 7], [-6.6, 11], [-5.8, 14.4], [-3.9, 17], [-3.5, 20], [-2, 23]]]);
const karis = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");

// Sırt: enseden kaideye inen tek, kubbeli, yumurta biçimli kabuk. Üstte küçük bir çentik, omuz hizasında
// göğüs plakasının basamağı, ortadan aşağıda seyrek pürüzler var. Önü düzdür: gövdeye yaslanır, ayrı basılınca tablaya oturur.
const KABUK = { c: [0, 5, 35.5], r: [23.2, 22, 33.4] };      // en arka nokta y = 27: yandan bakınca dolgun kambur
const PURUZ = [[2.6, 46.5], [-3.4, 46], [6.8, 45], [-8.2, 43.6], [11, 42.4], [-12.4, 40.4], [4.8, 40.6], [-5, 39.4], [13.6, 37], [-9.4, 36.2], [9, 35.4], [0.9, 35], [-14.6, 33.4], [-3.6, 32.6], [5.6, 30.4], [12.4, 29.4], [-7.4, 28.8], [-12.2, 26.4], [1.8, 26], [8.4, 24], [-4.2, 22.2], [4.6, 18.6], [-8, 18.4], [-1.4, 15]];
function kanat(D, bol) {
  const yan = [[0, 63.8], [3.2, 65.4], [9, 63.8], [14.4, 59.4], [18, 53.6], [18.4, 51.8]], alt = [[17.5, 50.6], [20, 44.4], [21.3, 35.5], [20.4, 25.6], [16.8, 16.2], [12, 10], [9.4, 6.4]];
  const sag = [...egri(yan, 10), ...egri(alt, 14)], cizgi = [...sag, ...sag.slice(1).reverse().map(([x, z]) => [-x, z])];
  const { c, r } = KABUK, ust = (x, z) => c[1] + r[1] * Math.sqrt(Math.max(0, 1 - ((x - c[0]) / r[0]) ** 2 - ((z - c[2]) / r[2]) ** 2));
  const tum = [
    { t: "ball", c, r, k: 0, op: "add" }, levha(cizgi, [7.3, 40], 0, 1.8, "keep"),
    ...PURUZ.map(([x, z]) => top([x * 1.25, ust(x * 1.25, z) - 0.25, z], 1.8, 0.4)),
  ];
  if (bol) bol.kanat = tum;
  return { ops: tum };
}

function yuz(s, D) {
  const f = s.ifade, gozler = f === "kirpan" ? [-1] : [1, -1], K = KAFA(D), c = [], [gx, gy, gz] = GOZ, R = GOZ_R;
  const ekle = (id, renk, ...o) => c.push({ id, renk, ops: [obek(o, 0, K)] });
  // Bakış: iki göz de hafifçe içe ve öne bakar
  const bx = (y) => (gx - 1) * y, bz = gz - 0.2;
  const yuzK = kafa(s, { ...D, bas: [0, 0, 0] }, true); yuzK.at = [0, 0, 0]; yuzK.turn = [0, 0, 0];
  ekle("yuz", karis(s.bocek, "#f0b877", 0.42), obek([yuzK, sis(0.14), levha(YUZ_ACIK, [-30, -3], 0, 0, "keep")]));
  const agizdisi = (p, ek) => p.map(([x, z]) => [x * ek, 10 + (z - 10) * ek]);
  ekle("goz", "#f8f1ea", gozler.map((y) => obek([top([gx * y, gy, gz], 2 * R), levha(daire(bx(y), bz, 1.55), [-15.4, gy - R + 0.9], 0, 0.1, "cut")])));
  ekle("iris", "#6d3a16", gozler.map((y) => obek([top([gx * y, gy, gz], 2 * R + 0.5), levha(daire(bx(y), bz, 2.15), [-15.7, -6.7], 0, 0, "keep"), levha(daire(bx(y), bz, 1), [-15.7, gy - R + 0.6], 0, 0, "cut")])));
  ekle("bebek", "#120d0b", gozler.map((y) => obek([top([gx * y, gy, gz], 2 * R - 0.5), levha(daire(bx(y), bz, 1.4), [-15.7, -6.7], 0, 0, "keep")])));
  if (f !== "uykulu") ekle("isilti", "#ffffff", gozler.map((y) => top([bx(y) + 0.6, gy - R - 0.05, bz + 0.75], [0.75, 0.8, 0.75])));
  if (!AGIZ[f]) return c;
  ekle("agiz", "#5c1018", levha(agizdisi(AGIZ[f], 1.1), [-7, -3.5]));
  if (f !== "kizgin") ekle("dil", "#c4515a", obek([top([0, -7, f === "siritan" || f === "kirpan" ? 7.8 : f === "saskin" ? 6.4 : 8.6], [f === "siritan" || f === "kirpan" ? 6.4 : 4, 4, 2.4]), levha(agizdisi(AGIZ[f], 1.05), [-30, 0], 0, 0, "keep")]));
  // Dişler küçük, yuvarlak ve biraz düzensiz
  const dis = (x, z, w, h, y) => kutu([x, y, z], [w, 1.7, h], 0.55), D2 = { siritan: 1, kirpan: 1 }[f];
  ekle("sirit", "#fff6df", D2 ? [[-5.1, 11.4, 1.6, 1.8, -7.6], [-3.2, 11.1, 2, 2.6, -9], [-1.05, 10.8, 2.1, 2.9, -9.3], [1.15, 10.8, 2.1, 2.9, -9.3], [3.3, 11.1, 2, 2.5, -9], [5.1, 11.4, 1.6, 1.8, -7.6]].map((d) => dis(...d))
    : f === "kizgin" ? [-2.7, -0.9, 0.9, 2.7].map((x) => dis(x, 10.9 - Math.abs(x) * 0.16, 1.7, 2.6, -9)) : f === "saskin" ? [dis(-0.95, 12, 1.8, 2.4, -9.2), dis(0.95, 12, 1.8, 2.2, -9.2)]
      : f === "uykulu" ? [dis(-1, 11.2, 1.7, 1.8, -9.2)] : [dis(-2.6, 11.4, 1.6, 2.2, -8.9), dis(-0.9, 11.9, 1.7, 2, -9.2), dis(0.9, 11.9, 1.7, 2, -9.2), dis(2.6, 11.4, 1.6, 2.2, -8.9), dis(-1.6, 8.9, 1.5, 1.4, -8.8), dis(1.5, 8.9, 1.5, 1.4, -8.8)]);
  return c;
}

// ---------- kıyafetler ----------
const T = (ek = 0, alt = 25) => kol([[0, 1.3, alt], [0, 0.9, 38], [0, 0.4, 50.4]], [[26 + ek, 20 + ek, 8], [24 + ek, 17.4 + ek, 14], [21.4 + ek, 14.4 + ek, 8]]);
const on = (p, by, s) => kabart(levha(p, [-30, -2]), by, s);
const dugme = (x, z, by = 1.1) => kabart(levha(daire(x, z, 1.05, 16), [-30, -2]), by, 0.45);

function kolluk(D, d, uzun, k = 2) {
  // uzun: tam kol; değilse dirseğin üstünde biten kısa kol
  return [[-1, D.R], [1, D.L]].flatMap(([y, K]) => {
    const S = omuz(y), M = orta(y, K);
    if (!uzun) return [kol([S, M, ara(M, K.E, 0.45)], [d, d, d * 0.98], k)];
    const uc = ara(K.E, K.W, K.tur === "cene" ? 0.5 : 0.62), n = fark(K.W, K.E);
    return [kol([S, M, K.E], [d, d, d * 0.93], k), kol([K.E, uc], [d * 0.92, d * 0.96], 1.5), koltuk(K, y, d * 0.85, d * 0.7),
      kol([ara(K.E, K.W, 0.5), uc], [d + 0.4, d + 0.5], 0.4), halka(ara(K.E, K.W, 0.4), n, d * 0.8, 0.8)];
  });
}
const pantolon = (kisa) => {
  const o = [kol([[0, 4.8, 20.4], [0, 2.2, 27], [0, 1.2, 32]], [[19, 16, 8], [24.4, 19.6, 9], [24.4, 18.6, 8]])];
  for (const [y, K, A] of [[-1, [-12, -4.5, 19], [-10.4, 0.5]], [1, [10.4, -2, 19], [8.6, 3]]]) {
    const uc = kisa ? ara(K, [...A, 10], 0.12) : [...A, 11.4];
    o.push(kol([[6.5 * y, 1.5, 26], [(6.5 * y + K[0]) / 2 + 0.6 * y, (1.5 + K[1]) / 2 - 0.5, 22.9], K], [10, 9.4, 8.4], 1.2));
    if (!kisa) o.push(kol([K, uc], [8.2, 7.4], 1), kol([topla(uc, [0, 0, 0.5]), topla(uc, [0, 0, -0.4])], [8, 8.1], 0.2), halka([K[0], K[1] + 0.6, 17.4], [0.2 * y, 0.5, -1], 6, 1, -0.5));
  }
  return o;
};
const gomlekYaka = [
  ...cift((y) => obek([levha([[0.6 * y, 53], [6.6 * y, 56.5], [6.2 * y, 49.6], [3.6 * y, 47.8]], [-1.2, 1.2], 0.4)], 0.2, { at: [0, -6.4, 0], turn: [0, 0, 12 * y] })),
  ...cift((y) => top([4.6 * y, -3.8, 52], 3.4, 0.3)),
  kol([[-5.4, -3.4, 55], [0, -6.6, 51.8], [5.4, -3.4, 55]], [3.4, 2.6, 3.4], 0.4)];

function kiyafet(s, D) {
  const u = s.ust, a = s.aksan, c = [];
  const ekle = (id, renk, ...ops) => c.push({ id, renk, parca: /^(pantolon|sort)/.test(id) ? "alt" : "ust", ops: ops.flat(9).filter(Boolean) });
  const ceket = (vPoly, yaka, dugmeler) => [
    kol([[0, 1.5, 25], [0, 1, 38], [0, 0.5, 51]], [[34, 21, 8], [27, 18.5, 14], [23.5, 15, 8]]), kolluk(D, 9.6, true),
    levha(vPoly, [-20, -2.6], 0, 0.6, "cut"), s.kiyafet === "onluk" ? levha([[-7.4, 12], [7.4, 12], [5.6, 26.5], [-5.6, 26.5]], [-20, 5], 0, 0.6, "cut") : null, cift((y) => on(yaka.map(([x, z]) => [x * y, z]), 1.1, 0.3)),
    kol([[-6.6, -4.6, 52.4], [-6.8, 1, 55], [0, 6.6, 56], [6.8, 1, 55], [6.6, -4.6, 52.4]], [3, 3.6, 3.8, 3.6, 3], 0.6), dugmeler];
  if (s.kiyafet === "onluk") {
    ekle("gomlek", a, kol([[0, 0.6, 30], [0, 0.2, 40], [0, 0, 50]], [[21, 17, 5], [18.5, 16, 9], [15.5, 13.5, 6]]),
      cift((y) => oyuk([[2.1 * y, 52], [2.1 * y, 28]], 0.5, -1, 0.35)),
      on(dortgen(0, 40, 3.4, 40), 0.7), [48.6, 42.6, 36.6].map((z) => dugme(0, z, 1)), gomlekYaka);
    // Ekose: enine ve boyuna koyu şeritler
    ekle("ekose", koyult(a, 0.5), obek([kol([[0, 0.6, 30], [0, 0.2, 40], [0, 0, 50]], [[21, 17, 5], [18.5, 16, 9], [15.5, 13.5, 6]]), sis(0.16), obek([...[29.5, 33.4, 37.3, 41.2, 45.1, 49].map((z) => levha(dortgen(0, z, 30, 1.15), [-30, -2])), ...[-7.6, -4.6, 4.6, 7.6].map((x) => levha(dortgen(x, 40, 1.15, 30), [-30, -2]))], 0, {}, "keep")]));
    ekle("onluk", u, ceket([[-6.4, 62], [6.4, 62], [6, 50], [5.4, 40], [6.6, 32], [9.6, 16], [-9.6, 16], [-6.6, 32], [-5.4, 40], [-6, 50]], [[5, 56], [12, 53.6], [10.8, 50.4], [9.4, 50.6], [11, 47.4], [5, 38.5]], [
      cift((y) => on(dortgen(12.2 * y, 27.4, 8.2, 8), 0.7)), cift((y) => on(dortgen(12.2 * y, 31.6, 9, 2.2), 1.2)), cift((y) => dugme(7.3 * y, 38.4)),
      cift((y) => oyuk([[6.9 * y, 36.5], [7.8 * y, 31], [9.5 * y, 23.2]], 0.8)),
      obek([kutu([0, 0, 0], [6, 2.8, 6.6], 0.6), kutu([0, 0, 4], [2.2, 3.2, 2.4], 0.4), oyuk([[-1.5, 0.6], [-1.5, -1.6]], 1.7, 0, 0.45), oyuk([[0.7, 0.7], [2, 0.7]], 0.7, 0, 0.45), oyuk([[0.7, -1.3], [2, -1.3]], 0.7, 0, 0.45)], 0.2, { at: [10, -6.4, 40.6], turn: [0, 0, 30] })]));
  } else if (s.kiyafet === "asci") {
    ekle("pantolon", "#3a3f47", pantolon(false), [-6, -2, 2, 6].map((x) => oyuk([[x * 1.3, 33], [x, 18]], 0.7, -1, 0.35)));
    ekle("ceket", u, T(3), kolluk(D, 9.4, true),
      on([[-7.6, 60], [4.6, 60], [6.4, 47], [5.4, 20], [-7.6, 20]], 0.9), oyuk([[5.3, 47], [4.4, 22]], 0.7),
      kol([[-6, -4.4, 52.6], [-6.4, 1, 54.6], [0, 6, 55.6], [6.4, 1, 54.6], [6, -4.4, 52.6]], [3.2, 3.6, 3.6, 3.6, 3.2], 0.5),
      on(dortgen(9.4, 41.6, 5, 4.4), 0.6), oyuk([[7.2, 42.9], [11.6, 42.9]], 0.6));
    ekle("dugme", a, [T(3)], cift((y) => [46, 40.6, 35.2, 29.8].map((z) => top([-1.2 + 4 * y, 1 - (z > 44 ? 9.1 : z > 38 ? 10.3 : 10.9), z], [2.5, 2.4, 2.5], 0.1))).flat().map((o) => o));
    c[c.length - 1].ops.shift();
    ekle("fular", a, kol([[-6.4, -4.6, 51.6], [-3, -7.6, 50.4], [0, -8.4, 50], [3, -7.6, 50.4], [6.4, -4.6, 51.6]], [2.8, 3.4, 3.6, 3.4, 2.8]),
      kol([[0, -8.8, 49.6], [-1.6, -9.6, 47.4], [-2.8, -9.7, 45]], [2.6, 3, 1.6], 0.5), kol([[0, -8.8, 49.6], [1.8, -9.6, 47.8], [3.6, -9.6, 45.8]], [2.6, 3, 1.6], 0.5), top([0, -9.2, 49.8], [3.6, 3, 3], 0.3));
  } else if (s.kiyafet === "tulum") {
    ekle("tisort", a, T(0), kolluk(D, 8.8, false), kol([[-5.4, -4.6, 52], [0, -7, 50.6], [5.4, -4.6, 52]], [2, 2.2, 2], 0.3), [30, 33.4, 36.8, 40.2, 43.6, 47].map((z) => ({ ...oyuk([[-14, z], [14, z]], 0.8, 0, 0.3) })));
    ekle("pantolon", u, pantolon(false), oyuk([[0, 32], [0, 19]], 0.7));
    ekle("tulum", u, obek([T(1.8), levha([[-7.6, 24], [7.6, 24], [6.8, 44.6], [-6.8, 44.6]], [-30, 0], 0.6, 0.2, "keep")], 0.6),
      cift((y) => obek([T(1.8), levha([[4 * y, 42], [7 * y, 42], [9.6 * y, 60], [6 * y, 60]], [-30, 30], 0.3, 0.2, "keep")])),
      on(dortgen(0, 38, 8, 6), 0.7), oyuk([[-4.1, 39.6], [4.1, 39.6]], 0.6), oyuk([[0, 39.4], [0, 35]], 0.6),
      oyuk([[-6, 28], [-5.6, 43.6], [5.6, 43.6], [6, 28]], 0.6, -1, 0.35), oyuk([[0, 32], [0, 19]], 0.7), on(dortgen(0, 31.4, 26, 2), 0.6),
      cift((y) => oyuk([[4.2 * y, 29.4], [6 * y, 26.4], [10 * y, 25.6]], 0.7)));
    ekle("toka", "#d9b13b", cift((y) => top([5.6 * y, -8.7, 43.2], [2.9, 2.6, 2.9])));
  } else if (s.kiyafet === "yelek") {
    ekle("pantolon", "#3f5475", pantolon(false), on(dortgen(0, 31.6, 26, 2.4), 0.6), oyuk([[0, 30], [0, 19]], 0.7));
    ekle("tisort", a, T(0), kolluk(D, 8.8, false), kol([[-5.4, -4.6, 52], [0, -7, 50.6], [5.4, -4.6, 52]], [2, 2.2, 2], 0.3));
    const ac = levha([[-2.4, 62], [2.4, 62], [1.6, 44], [1.6, 16], [-1.6, 16], [-1.6, 44]], [-30, -2], 0, 0.3, "cut");
    const govde = (e) => [T(2.6 + e, 27), cift((y) => kol([[7 * y, 0, 50], [11.6 * y, 0.2, 49.4]], [9.4 + e, 10 + e], 1.5))].flat();
    ekle("yelek", u, govde(0), ac, cift((y) => oyuk([[3.6 * y, 62], [2.9 * y, 44], [2.9 * y, 20]], 0.6, -1, 0.35)), on(dortgen(-8, 35, 6, 5), 0.6));
    ekle("serit", "#e9eef0", obek([govde(1.1), ac, levha([[-20, 30], [20, 30], [20, 32.6], [-20, 32.6]], [-30, 30], 0, 0, "keep")].flat()), obek([govde(1.1), ac, levha([[-20, 39], [20, 39], [20, 41.4], [-20, 41.4]], [-30, 30], 0, 0, "keep")].flat()),
      cift((y) => obek([govde(1.1), levha([[6.2 * y, 40], [8.8 * y, 40], [9.8 * y, 56], [7 * y, 56]], [-30, 0], 0, 0, "keep")].flat())));
  } else if (s.kiyafet === "forma") {
    ekle("sort", a, pantolon(true), cift((y) => oyuk([[11.4 * y, 30], [11.6 * y, 18]], 0.8)), oyuk([[0, 29], [0, 19]], 0.7));
    ekle("forma", u, T(1, 27), kolluk(D, 9, false), cift((y) => oyuk([[9 * y, 50], [9.8 * y, 28]], 0.8, 0, 0.35)));
    const on10 = [obek([T(2.4, 27), levha([[-4.6, 44.8], [-3, 46.2], [-1.4, 46.2], [-1.4, 36], [-3.6, 36], [-3.6, 42.8], [-4.6, 42.2]], [-30, 0], 0, 0, "keep")]),
      obek([T(2.4, 27), levha(daire(0, 0, 1).map(([x, z]) => [2.4 + x * 2.9, 41.1 + z * 5.1]), [-30, 0], 0, 0, "keep"), levha(daire(0, 0, 1).map(([x, z]) => [2.4 + x * 1, 41.1 + z * 3.1]), [-30, 0], 0, 0, "cut")])];
    const kolBant = [[-1, D.R], [1, D.L]].map(([y, K]) => { const M = orta(y, K), uc = ara(M, K.E, 0.45), n = birim(fark(K.E, M)); return kol([topla(uc, n, 0.6), topla(uc, n, 1.4)], [9.4, 9.2]); });
    ekle("numara", a, on10, kol([[-5.6, -4.4, 52.4], [-3, -6.6, 50.8], [0, -7.5, 50], [3, -6.6, 50.8], [5.6, -4.4, 52.4]], [2, 2.3, 2.4, 2.3, 2]), kolBant);
  } else if (s.kiyafet === "takim") {
    ekle("gomlek", "#f3f1ea", kol([[0, 0.6, 30], [0, 0.2, 40], [0, 0, 50]], [[21, 17, 5], [18.5, 16, 9], [15.5, 13.5, 6]]), gomlekYaka);
    ekle("pantolon", u, pantolon(false), oyuk([[0, 26], [0, 19]], 0.7));
    ekle("takim", u, ceket([[-6.4, 62], [6.4, 62], [5.6, 50], [0.5, 36], [-0.5, 36], [-5.6, 50]], [[5, 56], [12, 53], [10.6, 49.4], [9, 49.6], [9.8, 46], [1.4, 34.6], [2.4, 42]], [
      oyuk([[0.3, 35], [0.6, 28], [3, 21]], 0.8), dugme(-1.6, 33, 1.2), dugme(-1.8, 28.6, 1.2), cift((y) => on(dortgen(11.6 * y, 29.6, 8, 2), 0.8)), oyuk([[7.4, 43.6], [11.6, 44.2]], 0.8),
      on([[8, 44], [11, 44.4], [10.4, 47], [9.4, 45.8], [8.6, 46.8]], 1.2)]));
    if (!s.papyon) ekle("kravat", a, kol([[0, -8.2, 50.2], [0, -8.7, 48.4]], [4.2, 3.2]), obek([kol([[0, 0.2, 30], [0, -0.3, 40], [0, -0.5, 50]], [[22, 19, 5], [19.5, 18, 9], [16.5, 15.5, 6]]), levha([[-1.2, 49], [1.2, 49], [2.7, 36], [0, 33], [-2.7, 36]], [-30, 0], 0.3, 0.3, "keep"), [38, 41.4, 44.8].map((z) => oyuk([[-3, z - 1.2], [3, z + 1.2]], 0.7))].flat(), 0.2));
  }
  else if (s.kiyafet === "kapuson") {
    ekle("pantolon", "#3f5475", pantolon(false), oyuk([[0, 30], [0, 19]], 0.7), cift((y) => oyuk([[7 * y, 28], [9.4 * y, 24.6], [12 * y, 24]], 0.7)));
    ekle("kapuson", u, T(2.4, 26), kol([[0, 1.3, 23.6], [0, 1.3, 22.6]], [[26.4, 20.6, 4], [25.6, 20, 4]], 0.6), kolluk(D, 9.8, true),
      kol([[-6.6, -5, 51.6], [-9, 0.4, 53.6], [-6, 6.6, 55], [0, 8.6, 55], [6, 6.6, 55], [9, 0.4, 53.6], [6.6, -5, 51.6], [0, -8, 49.4]], [4, 5.4, 6.4, 6.6, 6.4, 5.4, 4, 3], 0.8),
      on([[-8.6, 26], [8.6, 26], [8.6, 29.4], [5.6, 34.4], [-5.6, 34.4], [-8.6, 29.4]], 1), cift((y) => oyuk([[8.4 * y, 29.8], [5.8 * y, 34]], 0.9, -1, 0.7)), [...Array(13)].map((_, i) => oyuk([[-12 + i * 2, 24.4], [-12 + i * 2, 20]], 0.6, 0, 0.3)));
    ekle("ip", a, cift((y) => kol([[2.6 * y, -8.3, 49.4], [2.9 * y, -8.6, 47.4], [3 * y, -8.9, 45]], [1.5, 1.4, 1.9], 0.2)));
    ekle("isaret", a, obek([T(3.6, 26), obek([...cift((y) => ({ t: "line", duz: true, yan: -1, y: 0, d: 1.3, p: [[3.8 * y, 41.4], [6.4 * y, 39], [3.8 * y, 36.6]] })), { t: "line", duz: true, yan: -1, y: 0, d: 1.3, p: [[1.3, 42.2], [-1.3, 36.2]] }], 0, {}, "keep")]));
  } else if (s.kiyafet === "kaftan") {
    ekle("gomlek", "#f3efe2", kol([[0, 0.6, 27], [0, 0.2, 38], [0, 0, 50]], [[22, 18, 6], [19, 16.4, 12], [15.5, 13.5, 6]]), oyuk([[0, 50], [0, 24]], 0.7), [45.5, 41, 36.5, 32].map((z) => oyuk([[-6, z + 1], [0, z], [6, z + 1]], 0.7, -1, 0.35)));
    ekle("dugme", "#e8b92e", [46, 41, 36, 31].map((z) => top([0, z > 44 ? -7.6 : z > 38 ? -8.3 : z > 33 ? -8.5 : -8.7, z], [2.2, 2, 2.2])));
    const acik = [[-5.6, 62], [5.6, 62], [5, 48], [4.4, 38], [5.6, 30], [8.8, 14], [-8.8, 14], [-5.6, 30], [-4.4, 38], [-5, 48]], kap = kol([[0, 1.5, 24], [0, 1, 38], [0, 0.5, 51]], [[35, 22, 9], [27.6, 19, 14], [24, 15.4, 8]]);
    ekle("kaftan", u, kap, kolluk(D, 10, true), levha(acik, [-20, -2.6], 0, 0.6, "cut"), levha([[-7.4, 12], [7.4, 12], [5.6, 26.5], [-5.6, 26.5]], [-20, 5], 0, 0.6, "cut"), cift((y) => [oyuk([[9 * y, 33], [11 * y, 21]], 0.8, -1, 0.5), oyuk([[12.4 * y, 32], [14.6 * y, 22]], 0.8, -1, 0.5)]));
    const yenler = [[-1, D.R], [1, D.L]].map(([y, K]) => { const uc = ara(K.E, K.W, K.tur === "cene" ? 0.5 : 0.62), n = birim(fark(K.W, K.E)); if (K.tur === "diz") return kol([topla(uc, n, -3.4), topla(uc, n, -0.4)], [11.4, 10.6]); const g = K.tur === "dayali" ? 3.2 : 0; return kol([topla(uc, n, -0.8 - g), topla(uc, n, 0.8 - g)], g ? [11, 11] : [11.6, 11.8]); });
    const kenar = (y) => [[5 * y, 48], [4.4 * y, 38], [5.6 * y, 30], [8.6 * y, 16]];
    ekle("kurk", "#fbf8ef", kol([[-5.4, -6.2, 48.4], [-8.6, -2.4, 52], [-7.6, 4, 54.6], [0, 7.4, 55.6], [7.6, 4, 54.6], [8.6, -2.4, 52], [5.4, -6.2, 48.4]], [4.6, 5.8, 6, 6, 6, 5.8, 4.6], 0.6),
      cift((y) => obek([kap, sis(1.1), { t: "line", op: "keep", p: kenar(y), d: 3.2, yan: -1, y: 0 }])), yenler);
    ekle("benek", "#1d1a18", [[-8.9, -4.6, 51.4], [-10.4, 0, 53.8], [8.9, -4.6, 51.4], [10.4, 0, 53.8]].map((p) => top(p, [1.6, 1.8, 2.2])), cift((y) => obek([kap, sis(1.5), obek([[4.6, 43], [4.7, 36], [6.2, 28]].map(([x, z]) => levha(daire(x * y, z, 0.85, 12), [-30, 0])), 0, {}, "keep")])));
  } else if (s.kiyafet === "atlet") {
    ekle("atlet", u, kol([[0, 0.9, 27], [0, 0.5, 39], [0, 0.4, 47]], [[25.4, 21.6, 11], [21.6, 17, 13], [17, 13.4, 7]]), cift((y) => kol([[5.6 * y, -4.6, 48], [6.4 * y, 0, 53], [5.6 * y, 4.6, 49]], [[4.6, 3, 3], [4.6, 3, 2.6], [4.6, 3, 3]], 0.8)),
      levha(cevre([[[-4.4, 58], [-3.8, 49.6], [0, 47], [3.8, 49.6], [4.4, 58]], [[4.4, 58], [-4.4, 58]]]), [-30, -3], 0, 0.4, "cut"), oyuk([[-4.9, 53], [-4.4, 49.2], [0, 46.1], [4.4, 49.2], [4.9, 53]], 0.6, -1, 0.35),
      // Göbekte toplanan kumaş kırışıkları
      [[-10, 33.6, -3, 32.2], [10, 35, 3.4, 33.8], [-9, 28.6, -2, 27.4], [9.4, 29.6, 2, 28.2], [-9.4, 39.4, -5, 37.4], [9.4, 40.4, 5.4, 38.2]].map(([x, z, u1, w1]) => oyuk([[x, z], [(x + u1) / 2, (z + w1) / 2 - 0.8], [u1, w1]], [0.6, 1.2, 0.6], -1, 0.6, 0.5)));
  } else if (s.kiyafet === "hasta") {
    const on1 = [T(2.2, 27), kol([[0, 1.3, 28], [0, 1.4, 20.4]], [[28, 21.6, 8], [31, 23, 6]], 1)];
    const yirtik = [[-9, 17.4, 2.6], [-3.4, 16.8, 1.9], [2.4, 17.2, 2.8], [8.6, 17, 2.2]].map(([x, z, h]) => levha([[x - 2, z - 2], [x + 2, z - 2], [x + 0.3, z + h + 1.6]], [-30, 30], 0, 0.2, "cut"));
    ekle("hasta", u, on1, kolluk(D, 9.8, false), yirtik, kol([[-5.4, -4.6, 52], [0, -7.4, 50.4], [5.4, -4.6, 52]], [2, 2.2, 2], 0.3), oyuk([[-10, 30], [-8.4, 23]], [0.6, 1.4], -1, 0.7, 0.5), oyuk([[9.6, 32], [10.4, 23]], [0.6, 1.4], -1, 0.7, 0.5));
    const d = []; for (let i = 0; i < 8; i++) for (let j = -2; j <= 2; j++) { const x = j * 4.6 + (i % 2 ? 2.3 : 0), z = 22.4 + i * 3.6; if (Math.abs(x) < 11) d.push(levha([[x - 0.95, z], [x, z - 1.15], [x + 0.95, z], [x, z + 1.15]], [-30, -2])); }
    ekle("desen", a, obek([...on1, sis(0.2), obek(d, 0, {}, "keep")]));
  }
  else if (s.kiyafet === "bagli") {
    const pay = [[0, 1.4, 25], [0, 1, 38], [0, 0.4, 50.6]], gv = (e) => kol(pay, [[31 + e, 23 + e, 8], [28 + e, 20 + e, 14], [23.6 + e, 16 + e, 8]]);
    // Sağ kol altta, sol kol onun üstünden geçer; uçları karşı yana dolanıp kabuğun altında bağlanır
    const alttaki = [[-9, 0, 49], [-16.6, -1.6, 41.4], [-14, -9.6, 34.2], [-3, -14, 32.8], [8, -12.2, 34.4], [15, -5.6, 36.4], [15.4, 2.6, 37]];
    const ustteki = [[9, 0, 49], [16.8, -1.8, 43], [14, -10.6, 37.4], [4, -16, 36.4], [-6.4, -14.4, 38.4], [-14.6, -7.4, 40], [-15.6, 2, 40.4]];
    ekle("bagli", u, gv(0), kol(alttaki, [10.2, 10.4, 9.4, 9, 8.4, 6.8, 5], 0.9), kol(ustteki, [10.2, 10.4, 9.4, 9, 8.4, 6.8, 5], 0.7),
      kol([[-6.4, -4.8, 52.6], [-6.8, 1, 55], [0, 6.4, 56], [6.8, 1, 55], [6.4, -4.8, 52.6], [0, -8, 51]], [3.4, 3.8, 3.8, 3.8, 3.4, 3], 0.8),
      oyuk([[-15, 24.2], [15, 24.2]], 0.8, 0, 0.4), [[-5, 41, 1], [5.4, 41.6, -1]].map(([x, z, q]) => oyuk([[x, z + 6], [x + 1.4 * q, z + 3.4], [x + 1 * q, z + 1]], [0.6, 1.2, 0.6], -1, 0.5, 0.5)),
      // Dirsek kırışıkları
      [[-15.4, 39.5], [-15.6, 36.6], [15.6, 41], [15.6, 38]].map(([x, z]) => oyuk([[x - 2.6, z + 0.6], [x, z], [x + 2.6, z + 0.8]], [0.5, 1.1, 0.5], -1, 0.5, 0.5)));
    const bant = (z, h, e) => obek([gv(e), levha([[-24, z], [24, z], [24, z + h], [-24, z + h]], [-30, 30], 0, 0, "keep")]);
    ekle("kayis", a, bant(45, 3.2, 1.5), bant(26.6, 3, 1.5), cift((y) => [obek([gv(1.5), levha(dortgen(7.4 * y, 26, 2.8, 8), [-30, 0], 0, 0, "keep")])]));
    const toka = (x, z, y) => obek([kutu([0, 0, 0], [6.4, 2, 5], 0.7), kutu([0, -0.4, 0], [3.8, 4, 2.4], 0.3, 0, "cut"), kutu([0.6, 0, 0], [4.4, 1.5, 0.9], 0.3)], 0, { at: [x, y, z] });
    ekle("toka", "#c4ccd2", toka(0, 46.6, -9.7), toka(0, 28.1, -11.8));
  }
  if (s.stetoskop) {
    const y = { onluk: -9.6, takim: -9.6, asci: -11, tulum: -10, yelek: -10.6, forma: -10, yok: -4.4, kaftan: -9.6, atlet: -9 }[s.kiyafet] ?? -11;
    ekle("hortum", "#22252b", kol([[6.4, -3.6, 53.4], [6.4, y + 1.2, 49.4], [4, y, 44], [0, y - 0.8, 40.6]], 1.9), kol([[-6.4, -3.6, 53.4], [-6.4, y + 1.2, 49.4], [-4, y, 44], [0, y - 0.8, 40.6]], 1.9), kol([[0, y - 0.8, 40.8], [0.4, y - 1.4, 37], [2.4, y - 1.4, 34]], 2));
    ekle("uc", "#c4ccd2", kol([[2.6, y - 0.4, 32.6], [2.6, y - 2, 32.6]], [4.8, 4.8]), top([0, y - 0.8, 40.8], 2.8));
  }
  if (s.papyon) {
    const y0 = { onluk: -9, takim: -9, asci: -10.6, tulum: -9, yelek: -9.4, forma: -9.6, yok: -7.4, atlet: -7.6, kaftan: -9 }[s.kiyafet] ?? -10.4;
    ekle("papyon", a, cift((y) => obek([levha([[0, 1.1], [6.4 * y, 3.6], [7 * y, 0], [6.4 * y, -3.6], [0, -1.1]], [-1.4, 1.4], 0.9), oyuk([[1.4 * y, 0.3], [4.4 * y, 1.2]], 0.7, 0), oyuk([[1.4 * y, -0.4], [4.2 * y, -1.3]], 0.7, 0)], 0.2, { at: [0, y0, 48.4], turn: [0, 0, 14 * y] })), top([0, y0 - 0.6, 48.4], [3.4, 3.6, 3.8], 0.2),
      kol([[-6, -4, 51.4], [0, y0 + 1.4, 48.6], [6, -4, 51.4]], [2.4, 2.4, 2.4], 0.3));
  }
  return c;
}

// ---------- şapkalar ve yüz aksesuarları (kafa ekseninde) ----------
function sapka(s, D) {
  const K = KAFA(D), c = [], ekle = (id, renk, ...o) => c.push({ id, renk, ops: [obek(o, 0, K)] });
  const E = [0, 2.6, 0];
  if (s.sapka === "asci") {
    ekle("sapka", "#fbfaf5", { t: "lathe", c: E, poly: [[0, 22.5], [8.7, 22.5], [8.9, 32.4], [0, 32.4]], r: 0.4 },
      [...Array(8)].map((_, i) => top([6.4 * Math.cos(i * Math.PI / 4 + 0.4), 2.6 + 6.4 * Math.sin(i * Math.PI / 4 + 0.4), 36.6], [9, 9, 10.4], 0.9)), top([0, 2.6, 39.4], [14, 14, 8.6], 1.5),
      [...Array(16)].map((_, i) => { const q = i * Math.PI / 8; return kol([[9.4 * Math.cos(q), 2.6 + 9.4 * Math.sin(q), 24], [9.4 * Math.cos(q), 2.6 + 9.4 * Math.sin(q), 31.6]], 0.7, 0.3, "cut"); }));
  } else if (s.sapka === "baret") {
    ekle("sapka", "#f5c21b", top([0, 2, 23.6], [25.4, 25, 21]), { t: "half", n: [0, -0.12, -1], o: -25.2, op: "keep", k: 0.4 },
      kol([[0, -9.6, 27.6], [0, -5, 33], [0, 2, 34.7], [0, 9, 33], [0, 13.6, 27.6]], [1.6, 3.2, 3.6, 3.2, 1.6], 0.6), cift((y) => kol([[5.4 * y, -7.4, 29.4], [5.6 * y, 2, 32.6], [5.4 * y, 11, 29.6]], [1.2, 2.2, 1.2], 0.6)),
      obek([top([0, 0.4, 26], [28.4, 31.6, 3.4])], 0.5));
  } else if (s.sapka === "kep") {
    ekle("sapka", s.kiyafet === "takim" ? s.ust : "#23262e", { t: "lathe", c: E, poly: [[0, 22.5], [8.8, 22.5], [8.4, 30], [0, 30]], r: 0.4 },
      obek([{ t: "taper", c: [0, 0], h0: 5.4, h1: 11, z0: 27.5, z1: 33.6 }, kutu([0, 0, 34.2], [23, 23, 1.8], 0.4)], 0.2, { at: [0, 2.6, 0], turn: [0, 0, 45] }));
    ekle("puskul", s.aksan, top([0, 2.6, 35.3], [2.8, 2.8, 1.8]), kol([[0, 2.6, 35.2], [-7, 4, 35.4], [-14.4, 3.4, 34.9]], 1.5, 0.3), kol([[-14.4, 3.4, 34.9], [-15.9, 3, 31.4], [-15.9, 2.8, 27], [-15.2, 2.6, 23]], [1.8, 2, 2.6, 3.2], 0.3));
  } else if (s.sapka === "kasket") {
    ekle("sapka", "#6b6257", top([0, 2.6, 27.4], [24, 24, 11.6]), top([0, 0.4, 30], [17, 17, 7], 2.5), { t: "half", n: [0, -0.1, -1], o: -25, op: "keep", k: 0.5 },
      kol([[0, 0, 25.4], [0, -7, 25.8], [0, -13.6, 27.2]], [[19, 10, 3], [19, 9, 2.8], [13, 5, 2.4]], 0.8), top([0, 1.6, 33.6], [2.6, 2.6, 1.8], 0.2), oyuk([[0, 40], [0, 27.5]], 0.8, 0, 0.4),
      cift((y) => oyuk([[1.5 * y, 34], [7 * y, 31], [11 * y, 27]], 0.8, 0, 0.35)));
  } else if (s.sapka === "hasir") {
    ekle("sapka", "#e3bd67", { t: "lathe", c: E, poly: [[0, 23], [8.6, 23], [8.4, 31], [6.4, 34], [0, 34.6]], r: 0.6 }, { t: "rev", c: E, p: [[7, 25], [12, 27], [16.4, 30.6]], r: 0.95, k: 1 },
      [28.8, 30.6, 32.4].map((z) => ({ t: "ring", op: "lift", c: [0, 2.6, z], n: [0, 0, 1], R: 10, w: 0.8, by: -0.35, s: 0.2 })), { t: "rev", c: E, p: [[16.4, 30.6], [16.5, 30.7]], r: 1.2, k: 0.2 });
    ekle("kurdele", "#b3362b", { t: "rev", c: E, p: [[8.6, 26.7], [8.5, 28.3]], r: 0.9 });
  } else if (s.sapka === "yilbasi") {
    ekle("sapka", "#c62828", kol([[0, 2.4, 25], [0, 3, 31], [-1.6, 5, 37.6], [-6, 7.6, 43]], [17.4, 14.4, 8.6, 3.6]), [oyuk([[-6, 33], [2, 35.4], [7, 34]], [0.5, 1.2, 0.5], 0, 0.5, 0.5), oyuk([[-6, 37], [0, 38.8], [4, 38]], [0.5, 1.1, 0.5], 0, 0.5, 0.5)]);
    ekle("s-kurk", "#ffffff", { t: "rev", c: [0, 2.4, 0], p: [[8.3, 25.6], [8.3, 27]], r: 2.1 }, top([-6.6, 7.9, 44.4], 5.6),
      [...Array(14)].map((_, i) => { const q = i * Math.PI / 7; return top([10 * Math.cos(q), 2.4 + 10 * Math.sin(q), 26.2 + (i % 2)], 2.3, 0.5); }));
  } else if (s.sapka === "tac") {
    const n = 8, q = (i) => i * 2 * Math.PI / n + Math.PI / 8;
    ekle("sapka", "#e8b92e", { t: "rev", c: E, p: [[8.4, 24.6], [8.7, 30]], r: 1 }, { t: "rev", c: E, p: [[8.6, 26.2], [8.6, 26.3]], r: 1.5, k: 0.2 },
      [...Array(n)].map((_, i) => kol([[8.7 * Math.cos(q(i)), 2.6 + 8.7 * Math.sin(q(i)), 29.6], [9.6 * Math.cos(q(i)), 2.6 + 9.6 * Math.sin(q(i)), 34.6]], [4.4, 1.6], 0.4)), [...Array(n)].map((_, i) => top([9.7 * Math.cos(q(i)), 2.6 + 9.7 * Math.sin(q(i)), 35.2], 2.4, 0.2)));
    ekle("tas", "#c21f3a", [...Array(n)].map((_, i) => top([9.4 * Math.cos(q(i) + Math.PI / n), 2.6 + 9.4 * Math.sin(q(i) + Math.PI / n), 28.7], [2.4, 2.4, 2.6])));
  }
  if (s.sapka === "bere") ekle("sapka", "#9e2b33", top([2.4, 3, 28.4], [28, 25, 9.4]), top([0, 2.6, 25.6], [18.6, 18.6, 5], 1.5), { t: "half", n: [0, 0, -1], o: -24, op: "keep", k: 0.4 }, kol([[2.6, 3, 32.4], [3, 3, 35.4]], [2.2, 1.7], 0.6),
    oyuk([[-9, 29], [0, 30.6], [12, 29.4]], [0.5, 1, 0.5], 0, 0.4, 0.5));
  else if (s.sapka === "kaptan") {
    ekle("sapka", "#fbfaf5", { t: "lathe", c: E, poly: [[0, 27], [9, 27], [12.6, 32], [12, 34], [0, 35]], r: 0.6 });
    ekle("bant", "#1f2d4d", { t: "lathe", c: E, poly: [[0, 23.4], [9, 23.4], [9.2, 28.4], [0, 28.4]], r: 0.4 }, kol([[0, 1, 24.6], [0, -5, 25], [0, -11.4, 26.6]], [[18.6, 10, 2.6], [18.6, 9, 2.4], [13, 5, 2]], 0.4));
    ekle("arma", "#e8b92e", kol([[-7, -5.2, 26.4], [0, -7.6, 26.2], [7, -5.2, 26.4]], 1.5), top([0, -8.4, 30], [4, 2.8, 4.6]), cift((y) => kol([[1 * y, -8.2, 29], [4.4 * y, -7.6, 31]], [1.8, 1.1], 0.3)));
  }
  if (s.kulaklik) {
    const g = [...Array(13)].map((_, i) => { const q = Math.PI * (0.03 + 0.94 * i / 12); return [13.2 * Math.cos(q), 4.4, 16.6 + 14 * Math.sin(q)]; });
    ekle("kulaklik", "#25282e", kol(g, 3), cift((y) => kol([[11 * y, 4, 16], [14.4 * y, 4, 16]], [9, 8.4])));
    ekle("kulaklik2", s.aksan, cift((y) => kol([[14.2 * y, 4, 16], [15.4 * y, 4, 16]], [6.2, 5.6])));
  }
  if (s.gozluk) ekle("gozluk", "#1d1f24", cift((y) => kol([...Array(25)].map((_, i) => [8.4 * y + 5.7 * Math.cos(i * Math.PI / 12), -10.7 + 0.5 * Math.abs(Math.cos(i * Math.PI / 12)), 20 + 5.7 * Math.sin(i * Math.PI / 12)]), 1.7)),
    kol([[-3, -11, 20.8], [0, -11.4, 21.6], [3, -11, 20.8]], 1.7), cift((y) => kol([[13.8 * y, -9.8, 20.6], [13.6 * y, -4, 20.4], [11.6 * y, 3, 19.6]], [1.8, 1.7, 1.6])));
  if (s.biyik) ekle("biyik", "#241710", cift((y) => kol([[0.6 * y, -13, 14], [3.6 * y, -12.6, 13.1], [7 * y, -10.6, 12.9], [9.7 * y, -9.2, 14.6], [9.5 * y, -9.6, 16.4]], [2.8, 3.8, 3, 1.9, 1.3], 0.3)),
    cift((y) => [oyuk([[1 * y, 14.8], [4.4 * y, 13.8], [8 * y, 13.9]], 0.55, -1, 0.35), oyuk([[1.4 * y, 13.3], [4.6 * y, 12.3], [7.6 * y, 12.6]], 0.55, -1, 0.35)]));
  return c;
}

// ---------- eldeki eşya (yerel eksen: z sap boyunca, 0 avucun içi) ----------
function esya(s, D) {
  const K = D.R;
  if (s.esya === "yok" || !K.m) return [];
  const c = [], a = -K.boy, ekle = (id, renk, ...o) => c.push({ id: "e-" + id, renk, ops: [obek(o, 0, { m: K.m })] });
  const sap = (d = 3.4, ust = 8) => kol([[0, 0, a], [0, 0, a / 2], [0, 0, ust]], [d * 0.92, d, d * 1.02]);
  if (s.esya === "firca") {
    ekle("sap", "#b3261e", kol([[0, 0, a], [0, 0, a * 0.5], [0, 0, 1], [0, 0, 6]], [3, 3.2, 3.9, 3.3]), [0.62, 0.55].map((t) => halka([0, 0, a * t], [0, 0, 1], 3, 0.8, -0.4)));
    ekle("bilezik", "#c4ccd2", kol([[0, 0, 5.6], [0, 0, 12.2]], [3.8, 4.8]), [6.4, 8, 9.6, 12].map((z) => halka([0, 0, z], [0, 0, 1], 4, 0.8, 0.45)));
    ekle("kil", "#7a4a24", kol([[0, 0, 12], [0, 0, 15], [0, -0.2, 18.4], [0, -0.5, 22], [0, -0.7, 24.6]], [4.7, 5.8, 4.9, 3, 1.6]), [...Array(8)].map((_, i) => { const q = i * Math.PI / 4, x = Math.cos(q), y = Math.sin(q); return kol([[2.6 * x, 2.6 * y, 12.6], [3.1 * x, 3.1 * y, 15.4], [2.4 * x, 2.4 * y - 0.2, 19], [1.3 * x, 1.3 * y - 0.4, 22]], [0.8, 0.85, 0.8, 0.5], 0.1, "cut"); }));
    ekle("porselen", "#fffaf0", kol([[0, -0.5, 22.2], [0, -0.7, 24.8]], [3.3, 1.8]));
  } else if (s.esya === "kepce") {
    ekle("kepce", "#c4ccd2", sap(3.2, 12), kol([[0, 0, 10], [0, 1.4, 14], [0, 0.6, 18]], [3, 3.4, 4]), obek([top([0, -1.4, 21], 13.4), top([0, -4.6, 22], 12, 0.3, "cut")], 0.6), halka([0, 0, 9], [0, 0, 1], 4, 1.4, 0.4));
    ekle("corba", "#d8642a", obek([top([0, -1.4, 21], 12.4), { t: "half", n: [0, -1, 0.15], o: 5.6, op: "keep", k: 0.2 }]));
  } else if (s.esya === "anahtar") {
    ekle("anahtar", "#aeb7be", obek([levha([[-1.9, a], [1.9, a], [1.5, a * 0.5], [1.7, 12], [-1.7, 12], [-1.5, a * 0.5]], [-1.5, 1.5], 0.6), levha(daire(0, 15.4, 5.6), [-2, 2], 0.6, 1.5),
      levha([[-1.9, 15.2], [0, 13.8], [1.9, 15.2], [3.2, 24], [-1.2, 24]], [-6, 6], 0, 0.2, "cut")], 0), levha([[-0.8, a + 6], [0.8, a + 6], [0.8, 8], [-0.8, 8]], [-3, -1.1], 0, 0.2, "cut"));
  } else if (s.esya === "cekic") {
    ekle("sap", "#b07a3e", kol([[0, 0, a], [0, 0, a * 0.55], [0, 0, 3], [0, 0, 15]], [[3.6, 4.2, 3.6], [3.2, 3.8, 3], [3.4, 3.8, 3], [3, 3.6, 3]]));
    ekle("bas", "#8b949b", kutu([0, 0, 15.4], [6, 5.6, 5.8], 0.9), kol([[2, 0, 15.4], [5.4, 0, 15.4]], [4.2, 4], 0.6), kol([[5.8, 0, 15.4], [7, 0, 15.4]], [5.6, 5.6], 0.3), levha([[-2.6, 18], [-8.4, 15.6], [-8.4, 14.7], [-2.6, 12.8]], [-2.4, 2.4], 0.4, 0.5));
  } else if (s.esya === "mikrofon") {
    ekle("sap", "#2a2d33", kol([[0, 0, a], [0, 0, -4], [0, 0, 8]], [2.8, 3.6, 5.2]), kabart(levha(dortgen(0, 5.6, 1.4, 2.6), [-9, -1]), 0.5));
    ekle("halka", "#d9b13b", { t: "rev", p: [[2.6, 9], [2.8, 9.8]], r: 1 });
    const g = []; for (let i = -4; i <= 4; i++) { g.push({ t: "ring", op: "lift", c: [0, 0, 14.4 + i * 1.7], n: [0, 0, 1], R: 7, w: 0.7, by: -0.35, s: 0.2 }); g.push(oyuk([[i * 1.7, 8], [i * 1.7, 22]], 0.7, 0, 0.35, 0.2)); }
    ekle("kure", "#c9cfd4", top([0, 0, 14.4], [10.8, 10.8, 11.4]), g);
  } else if (s.esya === "cicek") {
    ekle("sap", "#3f8f3a", kol([[0, 0, a], [0, 0, 0], [0, -0.4, 13]], [3, 3, 3]), cift((y) => obek([kol([[0, 0, 0], [3, 0, 2.6], [6.4, 0, 6.8]], [[2, 2, 2], [4.4, 1.9, 4], [1.4, 1.3, 1.4]]), oyuk([[0, 0], [6, 6.4]], 0.6, 0, 0.3)], 0.4, { at: [0, 0, 7.2], turn: [0, 0, y > 0 ? -20 : 200] })));
    const m = cerceve([0, -0.6, 16], [0, -0.82, 0.57], [0, -0.57, -0.82]);
    ekle("yaprak", "#ffffff", obek([[...Array(10)].map((_, i) => { const q = i * Math.PI / 5, x = Math.cos(q), y = Math.sin(q); return obek([top([4.3, 0, 0], [6.4, 3.3, 2.3]), oyuk([[2, 0], [6.4, 0.01]], 0.5, 0, 0.0)], 0, { turn: [0, 0, i * 36] }); }), top([0, 0, -0.4], [6, 6, 2.6], 0.5)].flat(), 0, { m }));
    ekle("gobek", "#f2b51d", obek([top([0, 0, 0.6], [5.4, 5.4, 3.8])], 0, { m }));
  } else if (s.esya === "kalem") {
    const alti = (r) => [...Array(6)].map((_, i) => ({ t: "half", n: [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3), 0], o: r, op: "keep", k: 0.2 }));
    ekle("govde", "#f0b429", { t: "lathe", poly: [[0, a], [3, a], [3, 16], [0, 16]] }, alti(2.1));
    ekle("odun", "#e8c893", { t: "lathe", poly: [[0, 15.6], [2.35, 15.6], [1, 21], [0, 21]] });
    ekle("uc", "#26282d", { t: "lathe", poly: [[0, 20.4], [1.15, 20.4], [0.35, 23.4], [0, 23.4]], r: 0.2 });
    ekle("silgi", "#e58b93", { t: "lathe", poly: [[0, a - 0.4], [2.3, a - 0.4], [2.3, a + 4], [0, a + 4]], r: 0.2 });
  } else if (s.esya === "telefon") {
    ekle("telefon", "#1c1e23", kutu([0, 0, 4], [8, 2.6, 17], 0.9), kol([[0, 0, a], [0, 0, -3]], [3, 3.4], 0.6));
    ekle("ekran", "#4fb3e8", kutu([0, -1.1, 4.6], [6.4, 1.2, 14], 0.4), kabart(levha([[-1.6, 9.2], [0, 7.6], [1.6, 9.2], [0.9, 10.2], [0, 9.6], [-0.9, 10.2]], [-9, 0]), 0.5, 0.2));
  } else if (s.esya === "pano") {
    ekle("pano", "#8a5a30", kol([[0, 0, a], [0, 0, 4], [0, 0.2, 8.4]], [3, 3.6, 3.4]), kutu([0, 0.2, 14.6], [14, 2, 18], 0.7, 0.4));
    ekle("kagit", "#fbfaf5", kutu([0, -0.9, 13.8], [11.8, 1, 14.8], 0.2)); ekle("mandal", "#c4ccd2", kutu([0, -1.3, 22.4], [6, 1.8, 2.6], 0.5), top([0, -0.8, 24], [3, 2, 2.4], 0.4));
    ekle("yazi", "#3a6ea5", [18.6, 16.4, 14.2].map((z, i) => kol([[-4.4, -1.5, z], [[4.4, 3, 4][i], -1.5, z]], 0.9)), kol([[-4.4, -1.5, 9.8], [-2.6, -1.5, 9.8], [-1.6, -1.5, 12], [-0.2, -1.5, 7.8], [0.8, -1.5, 9.8], [4.4, -1.5, 9.8]], 0.95, 0, "add", { duz: true }));
  } else if (s.esya === "dondurma") {
    ekle("kulah", "#d9a35a", kol([[0, 0, a], [0, 0, a * 0.4]], [2.6, 2.8]), { t: "lathe", poly: [[0, a * 0.5], [1.4, a * 0.5], [2.2, 2], [4.8, 11], [0, 11]], r: 0.3, k: 0.6 }, { t: "rev", p: [[4.7, 10.6], [4.8, 11.2]], r: 0.7, k: 0.2 },
      [-1, 1].flatMap((y) => [...Array(5)].map((_, i) => oyuk([[-6, 1 + i * 2.6 - 4 * y], [6, 1 + i * 2.6 + 4 * y]], 0.6, 0, 0.3, 0.2))));
    ekle("top1", "#f3a5b8", top([0, 0, 14], 10.4), [...Array(7)].map((_, i) => { const q = i * 2 * Math.PI / 7; return top([4 * Math.cos(q), 4 * Math.sin(q), 11.8], 3.2, 0.6); }));
    ekle("top2", "#f7ecc9", top([0, 0, 20], 8.6)); ekle("top3", "#6b3d24", top([0, 0, 25], 6.6)); ekle("kiraz", "#c21f3a", top([0, 0, 28.8], 3));
  } else if (s.esya === "tarak") {
    ekle("tarak", "#e0a63a", kol([[0, 0, a], [0, 0, -2], [0.6, 0, 4]], [3, 3.6, 3.4]), kutu([1.4, 0, 12], [3.2, 2.6, 19], 0.8, 0.6), [...Array(7)].map((_, i) => kol([[1, 0, 4.6 + i * 2.45], [-4.6, 0, 6 + i * 2.45]], [1.8, 1.5])));
  } else if (s.esya === "kupa") {
    ekle("kupa", "#e8b92e", sap(3.4, 9), { t: "lathe", poly: [[0, 7], [2.2, 7.4], [3.6, 10], [5.8, 13], [6.6, 17], [6.9, 21], [5.6, 21], [4.6, 17], [0, 15.4]], r: 0.3, k: 1 }, { t: "rev", p: [[6.6, 21], [6.7, 21.1]], r: 0.9, k: 0.3 },
      cift((y) => kol([[5.2 * y, 0, 12.4], [8.6 * y, 0, 15], [9 * y, 0, 18.4], [6.4 * y, 0, 19.6]], 1.9, 0.4)),
      kabart(levha([...Array(10)].map((_, i) => { const q = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 1.1 : 2.5; return [r * Math.cos(q), 16.4 + r * Math.sin(q)]; }), [-12, -1]), 0.9, 0.2));
  }
  return c;
}

// ---------- yandaki eşya ----------
function yan(s) {
  const c = [], Y = { at: [23.5, -10, 0], turn: [0, 0, 8] }, ekle = (id, renk, ...o) => c.push({ id: "y-" + id, renk, ops: [obek(o, 0, Y)] });
  if (s.yan === "dis") {
    const o = [top([0, 0, 28.6], [18.4, 15.4, 13]), kol([[0, 0, 27], [0, 0, 20.5]], [[16.8, 14, 9], [14, 11.4, 6]], 3)];
    for (const x of [1, -1]) for (const y of [1, -1]) o.push(top([4.5 * x, 3.4 * y, 33.4], [8.6, 7.4, 7.4], 1.8));
    o.push(kol([[-7.4, 0, 36], [0, -0.4, 34.6], [7.4, 0, 36]], 2.2, 0.8, "cut"), kol([[-0.3, -7.6, 36], [0, 0, 34.6], [0.3, 7.6, 36]], 2.2, 0.8, "cut"), oyuk([[0, 34], [0, 28]], [1.8, 0.8], -1, 0.8, 0.8));
    for (const x of [1, -1]) for (const y of [1, -1]) o.push(kol([[4.4 * x, 1 * y, 37.4], [4.7 * x, 3.4 * y, 37.3], [5.6 * x, 6 * y, 35.8]], [0.9, 1.1, 0.7], 0.2, "cut"));
    ekle("dis", "#fff8dc", o);
    ekle("kok", "#e6cf9c", kol([[0, 0, 20.6], [0, 0, 18.4]], [[14, 11.4, 5], [13, 10.4, 5]]), cift((y) => kol([[3.6 * y, 0, 18.5], [5.4 * y, 0, 13], [5 * y, 0.4, 7.6]], [[7, 9, 6], [6.4, 6.4, 6.4], [4.8, 4.8, 4.8]], 1.6)), top([0, 0, 18.4], [12, 10, 5], 2), cift((y) => oyuk([[3.6 * y, 18], [5 * y, 14], [5 * y, 10]], [0.5, 1.6, 0.6], -1, 0.6, 0.6)));
  } else if (s.yan === "top") {
    const F = (1 + Math.sqrt(5)) / 2, V = []; for (const i of [1, -1]) for (const j of [F, -F]) V.push([0, i, j], [i, j, 0], [j, 0, i]);
    const m = donme(V.map(birim)), M = [0, 0, 21.4], R = 13.4, bes = [], dikis = [];
    m.forEach((v, i) => {
      const k = m.filter((w) => w !== v && v[0] * w[0] + v[1] * w[1] + v[2] * w[2] > 0.4);
      // Beşgen: komşulara 1/3 uzaklıktaki köşelerden geçen düzlemler
      const e = birim(carp(v, Math.abs(v[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0])), f = carp(v, e), ac = (w) => Math.atan2(w[0] * f[0] + w[1] * f[1] + w[2] * f[2], w[0] * e[0] + w[1] * e[1] + w[2] * e[2]);
      const ks = k.map((w) => birim(ara(v, w, 1 / 3))).sort((a, b) => ac(a) - ac(b));
      const duz = ks.map((a, j) => { const n = birim(carp(ks[(j + 1) % 5], a)); return { t: "half", n, o: 0, op: "keep", k: 0.2 }; });
      bes.push(obek([top([0, 0, 0], 2 * R + 0.5), ...duz, top([0, 0, 0], 2 * R - 5, 0, "cut")]));
      for (const w of k) if (m.indexOf(w) > i) { const a = birim(ara(v, w, 1 / 3)), b = birim(ara(v, w, 2 / 3)), or = birim(ara(a, b, 0.5)); dikis.push(kol([a, or, b].map((p) => p.map((q) => q * (R + 0.15))), 1, 0.15, "cut")); }
    });
    ekle("top", "#f7f7f4", obek([top([0, 0, 0], 2 * R), ...dikis], 0, { at: M }));
    ekle("besgen", "#1d1f24", obek(bes, 0, { at: M }));
    ekle("cim", "#4fa352", { t: "lathe", poly: [[0, 7.5], [9.4, 7.5], [8, 10.6], [0, 10.6]], r: 0.3 }, [...Array(14)].map((_, i) => { const q = i * Math.PI / 7; return kol([[8.6 * Math.cos(q), 8.6 * Math.sin(q), 8.4], [9.8 * Math.cos(q + 0.1), 9.8 * Math.sin(q + 0.1), 11.6]], [2.6, 1.2], 0.4); }));
  } else if (s.yan === "kitap") {
    [["#b23a32", 0, 19.4, 15.6, 7], ["#2f6d8f", 9, 18.4, 15, 6.4], ["#d9a02f", -7, 18.8, 14.4, 7.2], ["#4a8a55", 4, 16.8, 13.4, 6.6]].reduce((z, [renk, a, w, d, h], i) => {
      const G = { at: [0, 0, z], turn: [0, 0, a] };
      ekle("kapak" + i, renk, obek([kutu([0, 0, h / 2], [w, d, h], 0.5), kutu([1.2, -0.9, h / 2], [w + 0.6, d + 0.1, h - 2.6], 0.1, 0, "cut"), oyuk([[-w / 2 + 2, h], [-w / 2 + 2, 0]], 0.6, 0, 0.3)], 0, G),
        obek([kutu([-w / 2 + 0.5, 0, h / 2], [1.6, d, h], 0.7)], 0, G));
      ekle("sayfa" + i, "#f4ecd8", obek([kutu([0.3, 0.2, h / 2], [w - 1.4, d - 1.8, h - 1.6], 0.1), ...[0.3, 0.5, 0.7].map((t) => ({ t: "ring", op: "lift", c: [0, 0, h * t], n: [0, 0, 1], R: 30, w: 0.5, by: -0.3, s: 0.15 }))], 0, G));
      return z + h - 0.15;
    }, 7.9);
  } else if (s.yan === "canta") {
    ekle("canta", "#c8302a", kutu([0, 0, 15], [20.6, 13.6, 15.2], 1), levha([[-10.6, 22], [10.6, 22], [10.6, 24.6], [6.4, 29], [-6.4, 29], [-10.6, 24.6]], [-7.1, 7.1], 0.8, 0.2), oyuk([[-12, 22], [12, 22]], 0.9, 0, 0.6), on(dortgen(0, 14, 12, 6.6), 0.6), oyuk([[-4.6, 15.4], [4.6, 15.4]], 0.6), oyuk([[-4.6, 12.8], [4.6, 12.8]], 0.6));
    ekle("sap", "#2a2d33", kol([[-5.6, 0, 27.6], [-5.2, 0, 32], [-2.6, 0, 34.8], [2.6, 0, 34.8], [5.2, 0, 32], [5.6, 0, 27.6]], [3.6, 3.2, 3.4, 3.4, 3.2, 3.6]));
    ekle("kilit", "#d9b13b", cift((y) => kutu([6.4 * y, -7, 21.6], [3, 1.8, 4.2], 0.5)));
  } else if (s.yan === "hediye") {
    ekle("kutu", s.ust, kutu([0, 0, 17], [17, 15, 19], 0.6), kutu([0, 0, 27.4], [18.6, 16.6, 4.6], 0.7, 0.4));
    ekle("kurdele", s.aksan, kutu([0, 0, 17], [3.8, 15.9, 19], 0.3), kutu([0, 0, 17], [17.9, 3.8, 19], 0.3), kutu([0, 0, 27.5], [3.8, 17.6, 5.2], 0.4), kutu([0, 0, 27.5], [19.6, 3.8, 5.2], 0.4),
      cift((y) => obek([kol([[0, 0, 30], [3.6 * y, -0.4, 33.4], [7.4 * y, 0, 34.8], [7.6 * y, 0.2, 31.4], [3 * y, 0, 30.2]], [[2.4, 4, 2], [2.4, 5, 2.2], [2.4, 5.4, 2.4], [2.4, 5, 2.2], [2.4, 4, 2]])], 0.4)), top([0, 0, 31.6], [5, 5.4, 4.6], 0.4));
  } else if (s.yan === "demlik") {
    const celik = "#c9d0d5";
    const demlik = (z, r, h) => [{ t: "lathe", c: [0, 0, z], poly: egri([[0, 0], [r * 0.72, 0], [r, h * 0.36], [r * 0.86, h * 0.74], [r * 0.56, h], [0, h]], 5).filter((p) => p[0] >= 0), r: 0.3 },
      kol([[-r * 0.7, -r * 0.35, z + h * 0.24], [-r * 1.2, -r * 0.6, z + h * 0.6], [-r * 1.5, -r * 0.74, z + h * 0.98]], [r * 0.5, r * 0.36, r * 0.26], 1), halka([0, 0, z + h * 0.86], [0, 0, 1], r * 1.2, 0.8, 0.35)];
    ekle("demlik", celik, demlik(7.8, 9.2, 14), demlik(21.4, 6.6, 9.6), { t: "lathe", poly: [[0, 30.6], [4.2, 30.6], [3, 33], [0, 33.6]], r: 0.4 });
    ekle("kulp", "#2a2d33", kol([[8, 2.4, 11], [12, 3.6, 13.4], [12.2, 3.7, 18], [7.6, 2.2, 20.2]], [2.2, 2.8, 2.8, 2.2]), kol([[5.8, 1.7, 23.4], [9.2, 2.8, 25.2], [9.2, 2.8, 28.6], [5, 1.5, 30]], [2, 2.5, 2.5, 2]), top([0, 0, 35], [4.6, 4.6, 4.2]));
  } else if (s.yan === "kaktus") {
    ekle("saksi", "#c2673a", { t: "lathe", poly: [[0, 7.8], [6.4, 7.8], [8.2, 17], [0, 17]], r: 0.4 }, { t: "rev", p: [[8, 17.4], [8.1, 19]], r: 1.1, k: 0.3 }, { t: "lathe", poly: [[0, 15], [7.6, 15], [7.6, 18.2], [0, 18.2]] });
    const dilim = (x, y, r, n) => [...Array(n)].map((_, i) => { const q = i * 2 * Math.PI / n; return kol([[x + r * Math.cos(q), y + r * Math.sin(q), 17], [x + r * Math.cos(q), y + r * Math.sin(q), 33]], [1, 1], 0.4, "cut"); });
    ekle("kaktus", "#4f9a4b", obek([kol([[0, 0, 17], [0, 0, 27], [0, 0, 32]], [10.4, 12, 10]), dilim(0, 0, 6.2, 10)].flat()), kol([[4, -0.4, 21.6], [9, -1, 23.6], [9.6, -1, 28.4]], [4, 4.6, 4], 0.6), kol([[-4, 0, 19.6], [-8.8, 0.4, 22], [-9.2, 0.4, 25.4]], [3.8, 4.2, 3.6], 0.6));
    ekle("cicek", "#e2568c", [...Array(6)].map((_, i) => { const q = i * Math.PI / 3; return top([9.6 + 1.7 * Math.cos(q), -1 + 1.7 * Math.sin(q), 31], [2.5, 2.5, 2.4]); }), top([9.6, -1, 31.6], 2.4));
  }
  else if (s.yan === "dumen") {
    const O = [0, 0, 23], q = (i, r) => [r * Math.cos(i * Math.PI / 4), O[2] + r * Math.sin(i * Math.PI / 4)];
    ekle("dumen", "#8a4f24", kol([...Array(33)].map((_, i) => { const v = i * Math.PI / 16; return [8.6 * Math.cos(v), 0, O[2] + 8.6 * Math.sin(v)]; }), 3), [...Array(8)].map((_, i) => { const [x, z] = q(i, 3), [u1, w1] = q(i, 10), [x2, z2] = q(i, 11), [x3, z3] = q(i, 14); return i === 6 ? null : [kol([[x, 0, z], [u1, 0, w1]], 2.1, 0.3), kol([[u1, 0, w1], [x2, 0, z2], [x3, 0, z3]], [1.7, 2.7, 2], 0.3)]; }));
    ekle("gobek", "#e8b92e", kol([[0, -2.2, O[2]], [0, 2.2, O[2]]], [6.4, 6.4]), top([0, -2.6, O[2]], [3, 2.6, 3], 0.4), [...Array(16)].map((_, i) => { const v = i * Math.PI / 8; return top([8.6 * Math.cos(v), -1.5, O[2] + 8.6 * Math.sin(v)], 1.2); }));
    ekle("ayak", "#5f3516", kol([[0, 2.4, 23], [0, 2.4, 12]], [[5, 4, 5], [6, 4.6, 5]]), { t: "lathe", c: [0, 1, 0], poly: [[0, 7.6], [8.2, 7.6], [7.4, 10], [4, 11.2], [0, 11.4]], r: 0.4, k: 1 });
  } else if (s.yan === "kedi") {
    const kedi = "#e08a3c";
    ekle("kedi", kedi, kol([[0, 2, 9.6], [0, 1.4, 14], [0, 0, 20]], [[14.4, 15, 6], [13.6, 13.4, 8], [9.4, 9, 6]]), top([0, -1.4, 26.4], [14, 12.6, 11.8], 1.6), top([0, -6.4, 25], [6.4, 4.4, 4.4], 1.2),
      cift((y) => obek([kol([[4.2 * y, -0.6, 30.4], [5.3 * y, -0.6, 35.4]], [[6, 4, 5], [1.3, 1.3, 1.6]]), levha([[3 * y, 30], [6.6 * y, 30.6], [5.3 * y, 34]], [-6, -1.6], 0.2, 0.2, "cut")], 0.5)),
      cift((y) => kol([[3.2 * y, -4, 19], [3.2 * y, -5.6, 13], [3.2 * y, -7, 9]], [5, 4.2, 4.4], 1)), cift((y) => top([5 * y, 0.6, 11], [6.4, 11, 8], 1.2)), kol([[4, 7, 9.6], [9, 6, 9.8], [10.6, 0, 9.8], [9.4, -5, 9.8]], [4.4, 4.2, 4, 3.2], 0.6),
      [16, 19, 22].map((z) => oyuk([[-7, z + 1.4], [0, z], [7, z + 1.4]], 0.9, 1, 0.45)), oyuk([[-1.6, 23.2], [0, 24], [1.6, 23.2]], 0.6, -1, 0.5));
    ekle("kedi2", "#1d1f24", cift((y) => top([3 * y, -7, 27.8], [2.4, 1.8, 3.2])), top([0, -8.6, 25.6], [2, 1.4, 1.4]));
    ekle("tasma", "#2f6d8f", { t: "rev", c: [0, -0.4, 0], p: [[4.7, 20.8], [4.8, 21]], r: 1 }); ekle("cingirak", "#e8b92e", top([0, -5.8, 19.8], 3));
  } else if (s.yan === "gitar") {
    ekle("govde", "#c46a24", kol([[0, 0, 13.4], [0, 0, 15.2]], [[17, 5.6, 13], [15, 5.4, 11]]), top([0, 0, 22.6], [12.6, 5.4, 10], 1.6), levha(daire(0, 18.8, 2.3), [-9, -1.6], 0, 0.2, "cut"), kutu([0, 0, 8.6], [8, 5, 2.4], 0.8, 1.5));
    ekle("kenar", "#4a2713", kol([[0, -0.3, 24], [0, -0.3, 34]], [[3.6, 4, 3.6], [3.2, 3.6, 3.2]]), kutu([0, -0.3, 35], [4.6, 3.2, 5], 0.8), kutu([0, -2.6, 12.4], [6, 1.4, 1.8], 0.4), top([0, -0.8, 18.8], [4.4, 2, 4.4]));
    ekle("tel", "#e9e3d2", cift((y) => kol([[0.8 * y, -3.4, 12.6], [0.7 * y, -3, 19], [0.6 * y, -2.5, 34]], 0.8)), cift((y) => [33.8, 35.8].map((z) => top([2.7 * y, -0.4, z], 1.7))));
  } else if (s.yan === "tablo") {
    ekle("sehpa", "#a87442", cift((y) => kol([[8 * y, -3, 8], [5 * y, 0.4, 24], [2.4 * y, 2.4, 35]], [3.6, 3.2, 3])), kol([[0, 8.4, 8], [0, 3, 33]], [3.4, 3]), kutu([0, -3.2, 13], [19, 4.4, 2.4], 0.6), kol([[0, 2.4, 34], [0, 2.4, 36]], 5));
    ekle("tuval", "#f4eee0", obek([kutu([0, 0, 0], [19, 2.6, 18.6], 0.5)], 0, { at: [0, -2, 23.4], turn: [-11, 0, 0] }));
    ekle("resim", "#4aa3df", obek([kutu([0, -1.3, 0], [16.4, 1, 16], 0.2)], 0, { at: [0, -2, 23.4], turn: [-11, 0, 0] }));
    ekle("tepe", "#4f9a4b", obek([levha([[-8, -7.8], [8, -7.8], [8, -3], [4.6, -0.6], [1, -3.6], [-3.4, 0.8], [-8, -3.4]], [-2.4, -1], 0.2)], 0, { at: [0, -2, 23.4], turn: [-11, 0, 0] }));
    ekle("gunes", "#f2b51d", obek([levha(daire(4, 4.4, 2.3), [-2.5, -1], 0.2)], 0, { at: [0, -2, 23.4], turn: [-11, 0, 0] }));
  } else if (s.yan === "bavul") {
    ekle("bavul", "#8a5230", kutu([0, 0, 19], [19.6, 10.6, 22.4], 2), oyuk([[-12, 19], [12, 19]], 0.8, 0, 0.5));
    ekle("kayis", "#d9a35a", cift((y) => kutu([5.8 * y, 0, 19], [2.6, 11.6, 23.2], 0.8)), cift((y) => cift((z) => top([9 * y, -4.6, 19 + 9.4 * z], 4))));
    ekle("sap", "#3a2417", kol([[-4.6, 0, 29.4], [-4, 0, 33], [-1.8, 0, 34.8], [1.8, 0, 34.8], [4, 0, 33], [4.6, 0, 29.4]], 3)); ekle("etiket", "#e2504a", levha(daire(0, 24.4, 2.6), [-6, -4], 0.2)); ekle("etiket2", "#4aa3df", levha([[-2.8, 12], [2.8, 12], [2.8, 15.4], [-2.8, 15.4]], [-6, -4], 0.2));
  } else if (s.yan === "bilgisayar") {
    ekle("masa", "#b98a55", kutu([0, 0, 12.4], [19.4, 14.6, 9.8], 0.7), [10.8, 14].map((z) => oyuk([[-12, z], [12, z]], 0.7, 0, 0.45)));
    ekle("kasa", "#c3c9cf", kutu([0, -1.2, 18], [18.6, 11.6, 1.8], 0.5), obek([kutu([0, 0, 9], [18.6, 2, 18], 0.7)], 0, { at: [0, 3.6, 18], turn: [-10, 0, 0] }));
    ekle("ekran", "#1c2a3a", obek([kutu([0, -0.8, 9.6], [16.4, 1, 14.4], 0.2)], 0, { at: [0, 3.6, 18], turn: [-10, 0, 0] }), kutu([0, -1.6, 18.8], [15.4, 6, 1], 0.2));
    ekle("kod", "#4fd1c5", obek([[14, -6.4, 1], [11.6, -5, 4.6], [9.2, -5, 2], [6.8, -6.4, -1.6]].map(([z, x0, x1]) => kol([[x0, -1.4, z], [x1, -1.4, z]], 1.3)), 0, { at: [0, 3.6, 18], turn: [-10, 0, 0] }));
  }
  return c;
}
// Futbol topunun beşgenlerinden biri öne-yukarı baksın
function donme(V) {
  const m = cerceve([0, 0, 0], V[0], V[1]), h = birim([-0.2, -0.86, 0.46]), n = cerceve([0, 0, 0], h, [0, -0.4, -0.9]);
  return V.map((v) => { const l = [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]]; return [n[0] * l[0] + n[1] * l[1] + n[2] * l[2], n[3] * l[0] + n[4] * l[1] + n[5] * l[2], n[6] * l[0] + n[7] * l[1] + n[8] * l[2]]; });
}

// ---------- imza: her Lülü'nün arkasında yazan numara ----------
// Harf tuvaline bağlı değil, çizgilerden kurulur; bu yüzden önizlemede de dosyada da hep aynıdır.
const IMZA = "737526";
const yay = (cx, cz, rx, rz, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cz + rz * Math.sin(a)]; });
const RAKAM = {          // merkez çizgisi, 0..1 genişlik ve yükseklik
  2: [[...yay(0.5, 0.7, 0.5, 0.3, 165, -25), [0, 0], [1, 0]]],
  3: [[...yay(0.46, 0.76, 0.46, 0.24, 160, -90), ...yay(0.46, 0.26, 0.54, 0.26, 90, -160)]],
  5: [[[0.94, 1], [0.12, 1], [0.05, 0.56], ...yay(0.46, 0.32, 0.54, 0.32, 115, -155)]],
  6: [[[0.8, 1], [0.35, 0.76], ...yay(0.5, 0.31, 0.5, 0.31, 165, 525, 20)]],
  7: [[[0, 1], [1, 1], [0.36, 0]]],
};
function imza(mx) {      // arkadan bakınca soldan sağa okunsun diye x ters
  const en = 3.3, boy = 4.0, adim = 5.4, z = 2.65, d = 1.1;
  return [...IMZA].flatMap((r, i) => RAKAM[r].map((p) => ({ t: "line", duz: true, d, yan: 1, y: 12, p: p.map(([u, v]) => [mx - ((i - (IMZA.length - 1) / 2) * adim + (u - 0.5) * en), z + v * boy]) })));
}

// ---------- kaide ----------
function kaide(s, yaziBiti) {
  const dar = s.yan === "yok", en = dar ? 28 : 37, mx = dar ? -1.5 : 0;     // yanında eşya yoksa kaide küçülür
  // Kubbe arkaya ağırlık verdiği için kaide arkada 6 mm uzundur, figür devrilmez
  const taban = (pay, z0, z1, pah, altPah) => ({ t: "plaka", c: [mx, 1.5], h: s.kaide === "oval" ? [en + 2 + pay, 28.5 + pay] : [en + pay, 26.5 + pay], r: 9 + pay, oval: s.kaide === "oval", z0, z1, pah, altPah });
  const c = [{ id: "kaide", renk: s.taban, ops: [taban(0, ALT, 8, 1.1, 0.4)] }];
  const renk = parlaklik(s.taban) > 0.6 ? "#23262e" : "#ffffff";
  c.push({ id: "imza", renk, ops: [obek([taban(0.9, ALT + 0.2, 7.6, 0, 0), { ...obek(imza(mx)), op: "keep" }])] });
  if (yaziBiti) c.push({ id: "yazi", renk, ops: [obek([taban(0.9, ALT + 0.2, 7.4, 0, 0), { t: "text", c: [mx, 0, 4.4], y: -12, bit: yaziBiti, op: "keep" }])] });
  return c;
}

export function lulu(s, yaziBiti = null) {
  const D = durus(s), w = {}; kanat(D, w);
  return [
    ...kaide(s, yaziBiti), { id: "ten", renk: s.bocek, ...ten(s, D) }, { id: "kanat", koyu: s.bocek, renk: kabukRengi(s.bocek), ops: w.kanat },
    ...yuz(s, D), ...kiyafet(s, D), ...sapka(s, D), ...esya(s, D), ...yan(s),
  ];
}

// Tak-çıkar sürüm: aynı katmanlar hangi parçaya ait olduklarıyla, artı birleşme yerlerinin eksenleri
export function luluParcali(s, yaziBiti = null) {
  const D = durus(s), t = {}, w = {}, l = [], K = KAFA(D), koyu = kabukRengi(s.bocek), M = donusum(K.at, K.turn);
  const ekle = (parca, k) => l.push({ ...k, parca });
  const yon = (v) => [0, 1, 2].map((i) => M[3 * i] * v[0] + M[3 * i + 1] * v[1] + M[3 * i + 2] * v[2]), nokta = (p) => yon(p).map((v, i) => v + M[9 + i]);
  kaide(s, yaziBiti).forEach((k) => ekle("kaide", k));
  ten(s, D, t); kanat(D, w);
  for (const a in t) ekle(a, { id: "ten-" + a, renk: s.bocek, ops: t[a] });
  for (const y of [-1, 1]) ekle(y < 0 ? "antenSag" : "antenSol", { id: "anten" + y, renk: s.bocek, ops: [obek([antenKol(y)], 0, K)] });
  ekle("kanat", { id: "kanat", renk: koyu, ops: w.kanat });
  yuz(s, D).forEach((k) => ekle("kafa", k));
  const giyim = s.kiyafet !== "yok";
  kiyafet(s, D).forEach((k) => ekle(giyim ? k.parca : "alt", k));
  sapka(s, D).forEach((k) => ekle(/^(gozluk|biyik)/.test(k.id) ? "kafa" : /^kulaklik/.test(k.id) ? (s.sapka === "yok" ? "kulaklik" : "kafa") : "sapka", k));
  if (s.sapka === "tac") ekle("sapka", { id: "tacDolgu", renk: "#9e2b33", ops: [obek([{ t: "lathe", c: [0, 2.6, 0], poly: [[0, 27], [8.4, 27], [8, 30.4], [0, 31.2]], r: 0.4 }], 0, K)] });
  esya(s, D).forEach((k) => ekle("esya", k)); yan(s).forEach((k) => ekle("yan", k));
  // Pimler: m = yerel eksen (z pimin takıldığı parçadan çıkış yönü), b = en, derinlik, boy
  const pim = [], tepe = birim(yon([0, 0, 1])), govde = giyim ? "ust" : "alt";
  pim.push({ parca: "kafa", yuva: govde, yon: [0, 0, 1], m: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0.9, 50.3], b: [7, 6.4, 11.4] });
  for (const x of [-7.6, 7.6]) pim.push({ parca: govde, yuva: "kanat", yon: [0, -1, 0], m: cerceve([x, 7.8, 32.5], [0, -1, 0], [0, 0, 1]), b: [3.8, 3.8, 7.6] });
  for (const y of [-1, 1]) {
    const a = nokta([ANTEN[0][0] * y, ANTEN[0][1], ANTEN[0][2]]), r = birim(fark(nokta([ANTEN[1][0] * y, ANTEN[1][1], ANTEN[1][2]]), a));
    pim.push({ parca: y < 0 ? "antenSag" : "antenSol", yuva: "kafa", yon: r, m: cerceve(topla(a, r, -0.7), r, yon([0, -1, 0])), b: [2.7, 2.7, 11.4] });
  }
  if (l.some((k) => k.parca === "sapka")) pim.push({ parca: "sapka", yuva: "kafa", yon: tepe, m: cerceve(nokta([0, 3, 25.6]), tepe, yon([0, -1, 0])), b: [5.4, 4.6, 8] });
  else if (l.some((k) => k.parca === "kulaklik")) pim.push({ parca: "kulaklik", yuva: "kafa", yon: tepe, m: cerceve(nokta([0, 4.4, 26.6]), tepe, yon([0, -1, 0])), b: [4.4, 3, 7.6] });
  const uzun = UZUN[s.kiyafet];
  if (giyim) for (const [y, Q, ad] of [[-1, D.R, "elSag"], [1, D.L, "elSol"]]) {
    if (t[ad]) {
      const a = uzun ? Q.E : orta(y, Q), b = uzun ? Q.W : Q.E, f = birim(fark(b, a)), on = Math.abs(f[1]) > 0.9 ? [0, 0, 1] : [0, -1, 0];
      // Pimin dış ucu parçanın içinde, iç ucu yenin içinde kalır
      // Kaftanın sağ yeninde kürk manşet eli içeriden oyar: pim ele tutunsun diye dışa doğru uzar
      const ek = s.kiyafet === "kaftan" && y < 0 && Q.tur !== "diz" ? 2.2 : 0, dis = topla(b, f, (Q.tur === "diz" && uzun ? 0.4 : uzun ? 2.8 : 2.2) + ek), boy = 10.6 + ek;
      pim.push({ parca: ad, yuva: "ust", yon: f, m: cerceve(topla(dis, f, -boy / 2), f, on), b: [3.6, 3.6, boy] });
    }
    const S = [9 * y, 4, 40], E = s.durus === "dizde" ? [20.6 * y, 4.6, 32] : [18.4 * y, 3.4, 31.5], f = birim(fark(E, S));
    // İnce üstlerde yuva için kısa bir alt yen: pimin çevresinde yeterli et kalır
    if (!uzun) l.find((k) => k.id === (s.kiyafet === "tulum" ? "tisort" : s.kiyafet === "atlet" ? "ten-ust" : s.kiyafet)).ops.push(kol([S, topla(S, f, 6.4)], [8, 7.6], 1));
    pim.push({ parca: y < 0 ? "ortaSag" : "ortaSol", yuva: "ust", yon: f, m: cerceve(topla(S, f, 4.6), f, [0, -1, 0]), b: [3.2, 3.2, 12.4] });
  }
  return { l, pim, tepe, sapYon: D.R.eksen, giyim };
}
const kabukRengi = (r) => koyult(r, 0.92);
export function koyult(r, k = 0.66) {
  return "#" + [1, 3, 5].map((i) => Math.round(parseInt(r.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
}
const parlaklik = (r) => (0.3 * parseInt(r.slice(1, 3), 16) + 0.59 * parseInt(r.slice(3, 5), 16) + 0.11 * parseInt(r.slice(5, 7), 16)) / 255;
