// © 2026 Serkan A. Tüm hakları saklıdır.
// Tak-çıkar sürüm: figürü ayrı boyanacak parçalara böler, her birleşme yerine pim ve yuva açar.
// Temel işlem "kes": B parçası takılırken geçtiği bütün yol A'dan oyulur; böylece her parça yerine gerçekten girer.
import { derle, izgaraKur, isle, temizle, agYap, birim, carp, topla } from "./sdf.js?v=10";
import { luluParcali, cerceve, ALT } from "./model.js?v=10";

export const PARCA_AD = {
  kaide: "Kaide", yan: "Yandaki eşya", alt: "Bacaklar ve gövde", ust: "Üst gövde ve kıyafet", ortaSag: "Orta kol, sağ", ortaSol: "Orta kol, sol",
  elSag: "El, sağ", elSol: "El, sol", kanat: "Sırt kabuğu", kafa: "Kafa", sapka: "Şapka", kulaklik: "Kulaklık", antenSag: "Anten, sağ", antenSol: "Anten, sol", esya: "Eldeki eşya",
};
const DOSYA = { kaide: "kaide", yan: "yandaki_esya", alt: "bacaklar", ust: "ust_govde", ortaSag: "orta_kol_sag", ortaSol: "orta_kol_sol", elSag: "el_sag", elSol: "el_sol", kanat: "sirt_kabugu", kafa: "kafa", sapka: "sapka", kulaklik: "kulaklik", antenSag: "anten_sag", antenSol: "anten_sol", esya: "eldeki_esya" };
export const dosyaAdi = (ad) => DOSYA[ad];
// Boşluklar mm: pim = pim ile yuva arasında kenar başına, dikis = dıştan görünen birleşme çizgisi, dip = yuvanın dibinde kalan pay
export const GECME = { siki: { pim: 0.14, dikis: 0.08, dip: 0.4 }, soket: { pim: 0.2, dikis: 0.1, dip: 0.4 }, bol: { pim: 0.28, dikis: 0.12, dip: 0.5 }, yapistir: { pim: 0.12, dikis: 0.04, dip: 0.8 } };
const UZAK = 1e3, CEP = 2.4;

function alanOku(g) {
  const { o, h, n: [nx, ny, nz], d } = g, nxy = nx * ny;
  return (x, y, z) => {
    x = (x - o[0]) / h; y = (y - o[1]) / h; z = (z - o[2]) / h;
    if (x < 0 || y < 0 || z < 0 || x >= nx - 1 || y >= ny - 1 || z >= nz - 1) return UZAK;
    const X = x | 0, Y = y | 0, Z = z | 0, a = x - X, b = y - Y, c = z - Z, i = (Z * ny + Y) * nx + X, q = (j) => Math.min(d[j], 3) * (1 - a) + Math.min(d[j + 1], 3) * a;
    return (q(i) * (1 - b) + q(i + nx) * b) * (1 - c) + (q(i + nxy) * (1 - b) + q(i + nxy + nx) * b) * c;
  };
}
const kutu = (g) => [...g.o, ...g.o.map((v, i) => v + (g.n[i] - 1) * g.h)];

// A'dan, B'nin "yon" doğrultusunda çıkarken süpürdüğü hacmi pay kadar boşlukla oyar
export function kes(A, B, yon, pay) {
  const { o, h, n: [nx, ny], d } = A, b = kutu(B), v = birim(yon), oku = alanOku(B), a = kutu(A);
  const bas = [0, 1, 2].map((i) => Math.max(0, Math.floor(((v[i] < -1e-6 ? -1e6 : b[i]) - o[i]) / h) - 1)), son = [0, 1, 2].map((i) => Math.min(A.n[i] - 1, Math.ceil(((v[i] > 1e-6 ? 1e6 : b[i + 3]) - o[i]) / h) + 1));
  const f = typeof pay === "function" ? pay : () => pay, adim = h * 0.8; let say = 0;
  for (let z = bas[2]; z <= son[2]; z++) for (let y = bas[1]; y <= son[1]; y++) for (let x = bas[0], i = (z * ny + y) * nx + x; x <= son[0]; x++, i++) {
    if (d[i] > 1) continue;
    const p = [o[0] + x * h, o[1] + y * h, o[2] + z * h], c = f(p);
    // p - t·v noktası B'nin kutusunda olduğu t aralığı
    let t0 = 0, t1 = 400;
    for (let e = 0; e < 3; e++) {
      if (Math.abs(v[e]) < 1e-6) { if (p[e] < b[e] - 1 || p[e] > b[e + 3] + 1) t1 = -1; continue; }
      const u = (p[e] - b[e]) / v[e], w = (p[e] - b[e + 3]) / v[e]; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w));
    }
    if (t1 < t0) continue;
    let m = UZAK;
    for (let t = t0 > 0 ? Math.ceil(t0 / adim) * adim : 0; t <= t1; t += adim) { const q = oku(p[0] - t * v[0], p[1] - t * v[1], p[2] - t * v[2]); if (q < m) { m = q; if (m < -1.5) break; } }
    if (c - m > d[i]) { if (d[i] < 0 && c - m >= 0) say++; d[i] = c - m; }
  }
  return say * h ** 3;
}

// Yalnız en büyük bağlı bölüm kalır
function enBuyuk(g) {
  const { d, n: [nx, ny] } = g, nxy = nx * ny, N = d.length, goz = new Uint8Array(N), yigin = new Int32Array(N); let en = 0, ilk = -1, no = 0, silinen = 0;
  const yay = (b, isle_) => { let u = 0, s = 0; yigin[u++] = b; goz[b] = 1; while (u) { const i = yigin[--u]; s++; if (isle_) d[i] = 0.05; for (const j of [i - 1, i + 1, i - nx, i + nx, i - nxy, i + nxy]) if (j >= 0 && j < N && !goz[j] && d[j] < 0) { goz[j] = 1; yigin[u++] = j; } } return s; };
  const bas = [];
  for (let i = 0; i < N; i++) if (d[i] < 0 && !goz[i]) { const s = yay(i); bas.push([i, s]); no++; if (s > en) { en = s; ilk = i; } }
  if (no > 1) { goz.fill(0); for (const [i, s] of bas) if (i !== ilk) { yay(i, true); silinen += s; } }
  return silinen * g.h ** 3;
}

// En büyüğün dışında kalan, "az" mm³'ten iri bölümlerin haritası; yoksa null
function kopuklar(g, az) {
  const { d, n: [nx, ny] } = g, nxy = nx * ny, no = new Uint16Array(d.length), yigin = new Int32Array(d.length), say = [0];
  for (let b = 0; b < d.length; b++) if (d[b] < 0 && !no[b]) {
    let u = 0, s = 0; const k = say.length; yigin[u++] = b; no[b] = k;
    while (u) { const i = yigin[--u]; s++; for (const j of [i - 1, i + 1, i - nx, i + nx, i - nxy, i + nxy]) if (d[j] < 0 && !no[j]) { no[j] = k; yigin[u++] = j; } }
    say.push(s);
  }
  const en = say.indexOf(Math.max(...say)), iri = say.map((s, k) => k !== en && s * g.h ** 3 > az);
  return iri.some(Boolean) ? Uint8Array.from(no, (k) => iri[k] ? 1 : 0) : null;
}

function kirp(g, f) { const { o, h, n: [nx, ny, nz], d } = g; let i = 0; for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) if (d[i] < 1) { const q = f(o[0] + x * h, o[1] + y * h, o[2] + z * h, d[i]); if (q > d[i]) d[i] = q; } }

// secim -> parçalar: { ad, g (ızgara), renk (nokta başına), yon (sökülme yönü) }
export function parcala(secim, yazi, h, gecme, olcek = 1, ilerle = () => {}) {
  const { l, pim, tepe, sapYon, giyim } = luluParcali(secim, yazi), S = GECME[gecme], PIM = S.pim / olcek, DIK = S.dikis / olcek, DIP = S.dip / olcek;
  const P = {}, rapor = {};
  for (const k of l) (P[k.parca] ||= { ad: k.parca, l: [], pim: [] }).l.push({ ...k, d: derle(k.ops) });
  for (const p of pim) if (P[p.parca] && P[p.yuva]) { p.kutu = (pay = 0, dip = 0) => derle([{ t: "group", m: p.m, ops: [{ t: "box", c: [0, 0, -dip / 2], h: [p.b[0] / 2 + pay, p.b[1] / 2 + pay, p.b[2] / 2 + dip / 2], r: 0.6 + pay }] }]); P[p.parca].pim.push(p); }
  const adlar = Object.keys(P);
  adlar.forEach((ad, no) => {
    const q = P[ad]; let b = q.l.map((k) => k.d.box).concat(q.pim.map((p) => p.kutu().box)).reduce((a, c) => a.map((v, i) => i < 3 ? Math.min(v, c[i]) : Math.max(v, c[i])));
    if (ad !== "kaide" && b[2] < 12) b = [b[0], b[1], Math.min(b[2], 8 - CEP - 0.5), b[3], b[4], b[5]];
    const g = q.g = izgaraKur(b, h), kim = q.kim = new Uint8Array(g.d.length), eski = new Float32Array(g.d.length);
    q.l.forEach((k, i) => { eski.set(g.d); isle(g, k.d); for (let j = 0; j < kim.length; j++) if (g.d[j] < eski[j]) kim[j] = i; });
    ilerle((no + 1) / adlar.length * 0.5);
  });
  const g = (ad) => P[ad] && P[ad].g, oy = (a, b, yon, pay) => { if (g(a) && g(b)) rapor[a + " < " + b] = +kes(g(a), g(b), yon, pay).toFixed(1); };
  const pimle = (ad) => { for (const p of P[ad]?.pim || []) { isle(P[ad].g, p.kutu()); const y = p.kutu(PIM, DIP); kes(g(p.yuva), isle(izgaraKur(y.box, h), y), p.yon, 0); } };
  const atilan = {};
  // Dizi saran parmaklar bacağın yolunda kalıp koldan kopar: silmek yerine bacağa geçer, figür takılınca yerinde durur
  const parmakVer = (a) => {
    const A = g(a), B = g("alt"); atilan[a] = enBuyuk(A); const once = Float32Array.from(A.d);      // yenin içinde kalan kırıntılar önce gider
    oy(a, "alt", [0, 0, -1], DIK * 3);
    const kop = kopuklar(A, 5); if (!kop) return;
    const yak = Math.ceil((DIK * 3 + 0.5) / h), [nx, ny, nz] = A.n, maske = new Uint8Array(once.length);
    for (let i = 0; i < kop.length; i++) if (kop[i]) {
      const x = i % nx, y = ((i / nx) | 0) % ny, z = (i / (nx * ny)) | 0;
      for (let c = Math.max(0, z - yak); c <= Math.min(nz - 1, z + yak); c++) for (let b = Math.max(0, y - yak); b <= Math.min(ny - 1, y + yak); b++) for (let e = Math.max(0, x - yak); e <= Math.min(nx - 1, x + yak); e++) maske[(c * ny + b) * nx + e] = 1;
    }
    const D = Float32Array.from(once, (v, i) => maske[i] ? v : Math.max(v, 0.6 * h)), oku = alanOku({ ...A, d: D }), no = P.alt.l.length; P.alt.l.push({ id: "parmak-" + a, renk: P[a].l[0].renk, ops: [] });
    const [mx, my, mz] = B.n; let i = 0;
    for (let z = 0; z < mz; z++) for (let y = 0; y < my; y++) for (let x = 0; x < mx; x++, i++) { const q = oku(B.o[0] + x * h, B.o[1] + y * h, B.o[2] + z * h); if (q < B.d[i]) { B.d[i] = q; P.alt.kim[i] = no; } }
    oy(a, "alt", [0, 0, -1], DIK * 3);
    if (giyim) oy("ust", "alt", [0, 0, -1], (p) => p[2] > 27 ? PIM : DIK);
  };
  const Z = [0, 0, 1], ters = (v) => v.map((q) => -q), ana = giyim ? "ust" : "alt", eller = ["elSag", "elSol"], ortalar = ["ortaSag", "ortaSol"];
  // Kanat arkadan takılır, düz sırtı gövdeye yaslanır
  oy("ust", "kanat", [0, 1, 0], DIK); oy("alt", "kanat", [0, 1, 0], DIK); for (const a of [...eller, ...ortalar]) oy("kanat", a, [0, -1, 0], DIK * 3);
  if (giyim) {
    // Gövde kıyafetin içine girer: kumaşın et kalınlığı en az 1,8 mm kalsın diye gövde içeride inceltilir
    const u = alanOku(g("ust"));
    kirp(g("alt"), (x, y, z, d) => { if (z < 25) return -9; const q = u(x, y, z), et = (z < 30 ? 1 : 1.8) + PIM; return Math.max(Math.min(q + et, 0.3 - q), z - 42.2, z > 28 ? Math.max(y - 3.7, Math.abs(x) - (z > 31 ? 5.2 : 7)) : -9); });
    enBuyuk(g("alt"));
    oy("ust", "alt", [0, 0, -1], (p) => p[2] > 27 ? PIM : DIK);
  }
  oy(ana, "kafa", Z, DIK); oy("kanat", "kafa", Z, DIK);
  for (const a of [...eller, ...ortalar]) if (P[a]) { const p = P[a].pim[0]; oy(a, "ust", ters(p.yon), DIK); }
  for (const a of ortalar) if (P[a]) parmakVer(a);
  for (const a of eller) oy(a, "alt", [0, 0, -1], DIK * 2);
  for (const a of eller) for (const b of ortalar) if (P[b]) oy(b, a, ters(P[b].pim[0].yon), DIK * 3);
  if (P.kulaklik) oy("kulaklik", "kafa", ters(tepe), DIK);
  if (P.sapka) oy("sapka", "kafa", ters(tepe), DIK);
  for (const a of ["antenSag", "antenSol"]) { const y = P[a].pim[0].yon; oy(a, "kafa", ters(y), DIK); oy("sapka", a, y, PIM); oy("kulaklik", a, y, PIM); }
  for (const a of adlar) atilan[a] = enBuyuk(g(a));
  for (const a of adlar) if (P[a].pim.length) pimle(a);
  for (const a of ["antenSag", "antenSol"]) for (const p of P[a].pim) for (const b of ["sapka", "kulaklik"]) if (g(b)) { const y = p.kutu(PIM); kes(g(b), isle(izgaraKur(y.box, h), y), p.yon, 0); }
  ilerle(0.65);
  if (P.esya && sapYon) {
    // Sap D kesitlidir: arkası düz, elde dönmez
    const m = P.esya.l[0].ops[0].m; if (m) kirp(P.esya.g, (x, y, z) => { const a = [x - m[9], y - m[10], z - m[11]], Y = m[1] * a[0] + m[4] * a[1] + m[7] * a[2], W = m[2] * a[0] + m[5] * a[1] + m[8] * a[2]; return W < 5 ? Y - 1.15 : -9; });
    atilan.esya += enBuyuk(P.esya.g);
    for (const a of ["elSag", "ust", "alt", "ortaSag", "kanat"]) oy(a, "esya", sapYon, PIM);
  }
  // Yandaki eşya önce kaideye oturur, figür üstten iner
  for (const a of ["elSol", "alt", "ust", "ortaSol", "kanat"]) oy("yan", a, Z, DIK * 3);
  for (const a of ["alt", "kanat", "yan"]) {
    if (!g(a)) continue;
    atilan[a] += enBuyuk(g(a));
    // Taban izi aşağı uzatılır: her ayak kendi biçimindeki yuvaya girer, ters takılamaz
    const q = g(a), nxy = q.n[0] * q.n[1], k = Math.round((8.35 - q.o[2]) / h);
    for (let z = 0; z < k && z < q.n[2]; z++) for (let i = 0; i < nxy; i++) q.d[z * nxy + i] = Math.max(q.d[k * nxy + i], 8 - CEP - (q.o[2] + z * h));
    oy("kaide", a, Z, (p) => p[2] < 8 - CEP + 0.2 ? DIP : PIM);
  }
  ilerle(0.85);
  // Sıra aynı zamanda takma sırasıdır; dağılma yönü ekranda ayırmak için
  const sira = ["ust", ...eller, ...ortalar, "alt", "kanat", "kafa", "kulaklik", "sapka", "antenSag", "antenSol", "esya", "yan", "kaide"].filter((a) => P[a]);
  return { rapor, parca: sira.map((ad) => {
    const q = P[ad]; temizle(q.g, { kopuk: false }); q.silinen = (atilan[ad] || 0) + enBuyuk(q.g);
    const y = { kaide: Z, yan: Z, alt: [0, 0, -1], ust: Z, kanat: [0, 1, 0], kafa: Z, kulaklik: tepe, sapka: tepe, esya: sapYon }[ad] || q.pim[0].yon;
    const kf = [0, 0, 20], ek = (a, b, s) => a.map((v, i) => v + b[i] * s);
    const ayir = { ust: [0, 0, 0], alt: giyim ? [0, 0, -30] : [0, 0, 0], kaide: [0, 0, giyim ? -52 : -26], yan: [16, -6, giyim ? -36 : -12], kanat: [0, 30, 0], kafa: kf, sapka: ek(kf, tepe, 22), kulaklik: ek(kf, tepe, 22), esya: ek(P.elSag ? P.elSag.pim[0].yon.map((v) => v * 16) : [0, 0, 0], sapYon || Z, 26) }[ad]
      || (/^anten/.test(ad) ? ek(kf, y, P.sapka || P.kulaklik ? 40 : 18) : y.map((v) => v * 16));
    return { ad, ayir, g: q.g, kim: q.kim, renkler: q.l.map((k) => k.renk), yon: y, silinen: q.silinen, pim: q.pim };
  }) };
}

// Izgaradan renkli ağ: nokta, kendisine en yakın dolu hücrenin katman rengini alır
export function renkliAg(p) {
  const { p: n, t, n: N } = agYap(p.g), { o, h, n: [nx, ny], d } = p.g, nxy = nx * ny, renk = new Uint8Array(n.length / 3);
  for (let i = 0; i < renk.length; i++) {
    const X = Math.floor((n[3 * i] - o[0]) / h), Y = Math.floor((n[3 * i + 1] - o[1]) / h), Z = Math.floor((n[3 * i + 2] - o[2]) / h); let en = 1e9, k = 0;
    for (const j of [0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1]) { const q = (Z * ny + Y) * nx + X + j; if (d[q] < en) { en = d[q]; k = p.kim[q]; } }
    renk[i] = k;
  }
  for (let i = 0; i < t.length; i += 3) {       // yüzey yönü: komşu üçgenlerin ortalaması
    const a = 3 * t[i], b = 3 * t[i + 1], c = 3 * t[i + 2], u = carp([n[b] - n[a], n[b + 1] - n[a + 1], n[b + 2] - n[a + 2]], [n[c] - n[a], n[c + 1] - n[a + 1], n[c + 2] - n[a + 2]]);
    for (const k of [a, b, c]) for (let e = 0; e < 3; e++) N[k + e] += u[e];
  }
  return { p: n, t, n: N, renk, renkler: p.renkler };
}

// ---------- tablaya yatırma ----------
const DON = { x_90: [1, 0, 0, 0, 0, -1, 0, 1, 0] };   // satır satır: yeni eksenler
function donusTuru(p) {
  if (p.ad === "kanat") return DON.x_90;                      // gövdeye bakan düz yüzü tablaya, kubbesi yukarı
  if (/^(anten|orta|el|esya)/.test(p.ad)) {                    // ince uzunlar yatık basılır: katmanlar boyunca dayanıklı olur
    const v = birim(p.yon), z = birim(carp(v, Math.abs(v[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
    let yuz = carp(z, v); if (yuz[1] > 0) yuz = yuz.map((q) => -q);
    if (/^anten|^orta/.test(p.ad)) { const w = carp(yuz, v); return [...v, ...w, ...yuz]; }
    return [...v, ...carp(yuz, v), ...yuz];
  }
  return [1, 0, 0, 0, 1, 0, 0, 0, 1];
}
export function yatir(p, ag, olcek) {
  const R = donusTuru(p), n = new Float32Array(ag.p.length), a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n.length; i += 3) for (let e = 0; e < 3; e++) { const v = (R[3 * e] * ag.p[i] + R[3 * e + 1] * ag.p[i + 1] + R[3 * e + 2] * ag.p[i + 2]) * olcek; n[i + e] = v; if (v < a[e]) a[e] = v; if (v > b[e]) b[e] = v; }
  for (let i = 0; i < n.length; i += 3) for (let e = 0; e < 3; e++) n[i + e] -= a[e];
  return { ...ag, ad: p.ad, p: n, boy: b.map((v, i) => v - a[i]) };
}
// Raf düzeni; 220 mm'lik tablaya sığmazsa sonraki tablaya geçer
export function diz(l, en = 214, ara = 4) {
  let x = 0, y = 0, satir = 0, tabla = 0, gen = 0;
  for (const q of [...l].sort((a, b) => b.boy[1] - a.boy[1])) {
    if (x && x + q.boy[0] > en) { x = 0; y += satir + ara; satir = 0; }
    if (y && y + q.boy[1] > en) { tabla++; x = y = satir = 0; }
    q.tabla = tabla; const dx = x, dy = y; x += q.boy[0] + ara; satir = Math.max(satir, q.boy[1]); gen = Math.max(gen, x);
    for (let i = 0; i < q.p.length; i += 3) { q.p[i] += dx; q.p[i + 1] += dy; }
  }
  return tabla + 1;
}

// ---------- deneme parçası ----------
// Üstte dik basılan kalın pim (kafa, şapka) ve yatık basılan ince pim (anten) için üçer yuva; arkada aşağı bakan eğik kol yuvaları.
// Sütunlar soldan sağa 1, 2, 3 noktalı: sıkı, normal, bol. Gerçek parçalarla aynı kesit, aynı basım yönü.
export function denemeParcasi() {
  const b = (c, o, op = "add", r = 0.5) => ({ t: "box", c, h: o.map((v) => v / 2), r, op });
  const blok = [b([0, 0.4, 5.75], [28, 20, 11.5], "add", 1)], egik = birim([0, 0.74, -0.67]);
  [GECME.siki, GECME.soket, GECME.bol].forEach((g, i) => {
    const x = -8.8 + 8.8 * i, yuva = (y, k) => b([x, y, 11.5 - 2.9], [k + 2 * g.pim, k + 2 * g.pim, 9.4], "cut", 0.4);
    blok.push(yuva(-4.2, 3.6), yuva(0.8, 2.7));
    const m = cerceve(topla([x, 10.4, 3.6], egik, -2.7), egik, [0, 1, 0]);
    blok.push({ t: "group", op: "cut", m, ops: [b([0, 0, 0], [3.2 + 2 * g.pim, 3.2 + 2 * g.pim, 9.4], "add", 0.4)] });
    for (let k = 0; k <= i; k++) blok.push({ t: "ball", c: [x + (k - i / 2) * 2.3, -7.9, 11.5], r: [0.9, 0.9, 0.8], op: "cut" });
  });
  const dik = [b([0, 0, 2.5], [8, 7, 5], "add", 1), b([0, 0, 8], [3.6, 3.6, 8], "add", 0.6)];
  const yatik = (k) => [b([0, 0, 2], [7, 7, 4], "add", 1), b([6.6, 0, k / 2], [9, k, k], "add", 0.6)];
  return [["blok", blok], ["pim", dik], ["antenPimi", yatik(2.7)], ["kolPimi", yatik(3.2)]].map(([ad, ops]) => { const d = derle(ops), g = izgaraKur(d.box, 0.25); isle(g, d); return { ad, g, yon: [0, 0, 1], kim: new Uint8Array(g.d.length), renkler: ["#8d949c"] }; });
}

// ---------- denetim: son hâlde ve takılırken çakışma ----------
export function carpisma(A, B, yon, uzun = 60) {
  // A, B'ye göre "yon" boyunca çıkarken en derin iç içe geçme (mm; 0 ya da eksi: temas yok)
  const { o, h, n: [nx, ny, nz], d } = A, oku = alanOku(B), v = birim(yon); let en = -9, yer = null, bosluk = 9;
  for (let i = 0; i < d.length; i++) {
    if (d[i] >= 0.02 || d[i] < -1.3) continue;
    const x = o[0] + (i % nx) * h, y = o[1] + (((i / nx) | 0) % ny) * h, z = o[2] + ((i / (nx * ny)) | 0) * h;
    for (let t = 0; t <= uzun; t += t < 4 ? 0.5 : 2) { const q = oku(x + t * v[0], y + t * v[1], z + t * v[2]); if (q > 2.9) { if (t > 8 && q > 900) break; continue; } const s = Math.min(-d[i], -q); if (s > en) { en = s; yer = [x, y, z, t].map((k) => +k.toFixed(1)); } }
  }
  return { en: +en.toFixed(2), yer };
}
export { ALT };
