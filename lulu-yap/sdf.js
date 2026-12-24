// © 2026 Serkan A. Tüm hakları saklıdır.
// Küçük bir "heykel" motoru: şekiller mesafe alanı (SDF) olarak tarif edilir, yumuşakça birleştirilir,
// sonra kapalı (su sızdırmaz) bir üçgen ağına çevrilir. Tarayıcıda da Node'da da çalışır.
//
// Tarifler düz veridir (JSON), böylece hem işçiye gönderilebilir hem de önbellek anahtarı olur:
//   { t: "ball", c, r }                      elipsoit
//   { t: "limb", p, d }                      noktalardan geçen, kalınlığı değişen kol
//   { t: "box", c, h, r }                    köşesi yuvarlatılmış kutu (h: yarım ölçüler)
//   { t: "slab", poly, y, r }                xz düzleminde çizilip y boyunca uzatılan çokgen
//   { t: "rev", p, r }                       z çevresinde döndürülen çizgi (r: et kalınlığının yarısı)
//   { t: "lathe", poly }                     z çevresinde döndürülen dolu kesit [[yarıçap, z], ...]
//   { t: "taper", c, h0, h1, z0, z1 }        kare kesitli, yukarı doğru genişleyen gövde
//   { t: "half", n, o }                      yarım uzay (n yönü dışarısı)
//   { t: "text", ... }                       yazı bitinden üretilen damga
//   { t: "group", ops, at, turn, m }         kendi içinde birleşen, taşınıp döndürülebilen öbek
// Ortak alanlar: op ("add" | "cut" | "keep" | "lift"), k (yumuşaklık, mm); lift için by ve s (kenar yumuşaklığı).

const UZAK = 1e3;
const INF = [-1e6, -1e6, -1e6, 1e6, 1e6, 1e6];

// ---------- küçük matematik ----------
export const topla = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const fark = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const carp = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const nokta = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const boy = (a) => Math.hypot(a[0], a[1], a[2]);
export const birim = (a) => { const l = boy(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Dönüş (derece, sırayla x, y, z) ve taşıma: [satır satır 3x3, öteleme]
export function donusum(at = [0, 0, 0], turn = [0, 0, 0]) {
  const [a, b, c] = turn.map((g) => g * Math.PI / 180);
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [
    cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa,
    sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa,
    -sb, cb * sa, cb * ca,
    at[0], at[1], at[2],
  ];
}
export const uygula = (m, p) => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[9],
  m[3] * p[0] + m[4] * p[1] + m[5] * p[2] + m[10],
  m[6] * p[0] + m[7] * p[1] + m[8] * p[2] + m[11],
];

// ---------- kutular ----------
function noktaKutusu(ps, pay) {
  const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  ps.forEach((p, i) => {
    const e = Array.isArray(pay) ? pay[i] : pay;
    for (let j = 0; j < 3; j++) {
      const g = Array.isArray(e) ? e[j] : e;
      b[j] = Math.min(b[j], p[j] - g); b[j + 3] = Math.max(b[j + 3], p[j] + g);
    }
  });
  return b;
}
const birlesik = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3]), Math.max(a[4], b[4]), Math.max(a[5], b[5])];
const kesisim = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2]), Math.min(a[3], b[3]), Math.min(a[4], b[4]), Math.min(a[5], b[5])];
function kutuUzakligi(a, b) {
  const x = Math.max(a[0] - b[3], b[0] - a[3], 0), y = Math.max(a[1] - b[4], b[1] - a[4], 0), z = Math.max(a[2] - b[5], b[2] - a[5], 0);
  return Math.sqrt(x * x + y * y + z * z);
}
function kutuTasi(b, m, ters) {
  // Eksene paralel kutunun dönüşmüş halini saran kutu
  const c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], h = [(b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2];
  let o, r;
  if (!ters) { o = uygula(m, c); r = (i) => Math.abs(m[i * 3]) * h[0] + Math.abs(m[i * 3 + 1]) * h[1] + Math.abs(m[i * 3 + 2]) * h[2]; }
  else {
    const q = [c[0] - m[9], c[1] - m[10], c[2] - m[11]];
    o = [m[0] * q[0] + m[3] * q[1] + m[6] * q[2], m[1] * q[0] + m[4] * q[1] + m[7] * q[2], m[2] * q[0] + m[5] * q[1] + m[8] * q[2]];
    r = (i) => Math.abs(m[i]) * h[0] + Math.abs(m[i + 3]) * h[1] + Math.abs(m[i + 6]) * h[2];
  }
  const e = [r(0), r(1), r(2)];
  return [o[0] - e[0], o[1] - e[1], o[2] - e[2], o[0] + e[0], o[1] + e[1], o[2] + e[2]];
}

// ---------- temel şekiller ----------
function elipsoit(c, r) {
  const [cx, cy, cz] = c, [a, b, d] = r;
  if (a === b && b === d) return (x, y, z) => Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) - a;
  const enk = Math.min(a, b, d);
  return (x, y, z) => {
    x -= cx; y -= cy; z -= cz;
    const k0 = Math.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / d) ** 2);
    const k1 = Math.sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2 + (z / (d * d)) ** 2);
    return k1 < 1e-6 ? -enk : k0 * (k0 - 1) / k1;
  };
}

function yuvarlakKoni(a, b, r1, r2) {
  const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az;
  const l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr;
  if (l2 < 1e-9 || a2 <= 0) return r1 >= r2 ? elipsoit(a, [r1, r1, r1]) : elipsoit(b, [r2, r2, r2]);
  const il2 = 1 / l2;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az;
    const yy = px * bx + py * by + pz * bz, zz = yy - l2;
    const qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy;
    const x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
}

// Kesiti elips olan kol: noktaya en yakın eksen yeri bulunur, oradaki yarıçaplarla ölçülür
function elipsZincir(p, r) {
  const n = p.length - 1, S = [];
  for (let i = 0; i < n; i++) {
    const b = [p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1], p[i + 1][2] - p[i][2]];
    S.push(...p[i], ...b, 1 / (b[0] * b[0] + b[1] * b[1] + b[2] * b[2]), ...r[i], r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1], r[i + 1][2] - r[i][2]);
  }
  return (x, y, z) => {
    let en = 1e18, e = 0, T = 0, qx = 0, qy = 0, qz = 0, U = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 13, px = x - S[o], py = y - S[o + 1], pz = z - S[o + 2], bx = S[o + 3], by = S[o + 4], bz = S[o + 5];
      const u = (px * bx + py * by + pz * bz) * S[o + 6], t = u < 0 ? 0 : u > 1 ? 1 : u;
      const ax = px - bx * t, ay = py - by * t, az = pz - bz * t, d = ax * ax + ay * ay + az * az;
      if (d < en) { en = d; e = i; T = t; U = u; qx = ax; qy = ay; qz = az; }
    }
    const o = e * 13;
    if ((U < 0 && e > 0) || (U > 1 && e < n - 1)) { const w = U - T; qx -= S[o + 3] * w; qy -= S[o + 4] * w; qz -= S[o + 5] * w; }
    const rx = S[o + 7] + S[o + 10] * T, ry = S[o + 8] + S[o + 11] * T, rz = S[o + 9] + S[o + 12] * T;
    const ux = qx / rx, uy = qy / ry, uz = qz / rz, k0 = Math.sqrt(ux * ux + uy * uy + uz * uz);
    const k1 = Math.sqrt((ux / rx) ** 2 + (uy / ry) ** 2 + (uz / rz) ** 2);
    return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  };
}

// Üç ve daha çok noktalı kollar Catmull-Rom eğrisiyle yumuşatılır
export function egri(ps, n = 5) {
  if (ps.length < 3) return ps;
  const cikti = [];
  for (let i = 0; i < ps.length - 1; i++) {
    const p0 = ps[Math.max(i - 1, 0)], p1 = ps[i], p2 = ps[i + 1], p3 = ps[Math.min(i + 2, ps.length - 1)];
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      cikti.push(p1.map((_, a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  cikti.push(ps[ps.length - 1]);
  return cikti;
}

function kolParcalari(o) {
  const uc = Array.isArray(o.d) && o.d.some(Array.isArray);
  const ds = o.p.map((_, i) => {
    const d = Array.isArray(o.d) ? o.d[Math.min(i, o.d.length - 1)] : o.d;
    return uc ? (Array.isArray(d) ? d.map((v) => v / 2) : [d / 2, d / 2, d / 2]) : [d / 2];
  });
  const duz = o.duz || o.p.length > 12;     // sık noktalı kollar zaten eğri
  const hep = o.p.map((p, i) => [...p, ...ds[i]]);
  const s = duz ? hep : egri(hep, o.n || 5);
  if (uc) { const P = s.map((q) => q.slice(0, 3)), Q = s.map((q) => q.slice(3)); return [{ f: elipsZincir(P, Q), box: noktaKutusu(P, Q) }]; }
  const parca = [];
  for (let i = 0; i < s.length - 1; i++) {
    const a = s[i].slice(0, 3), b = s[i + 1].slice(0, 3), ra = s[i].slice(3), rb = s[i + 1].slice(3);
    parca.push({ f: yuvarlakKoni(a, b, ra[0], rb[0]), box: noktaKutusu([a, b], [ra[0], rb[0]]) });
  }
  return parca;
}

function kutu(c, h, r = 0) {
  const [cx, cy, cz] = c, a = h[0] - r, b = h[1] - r, d = h[2] - r;
  return (x, y, z) => {
    x = Math.abs(x - cx) - a; y = Math.abs(y - cy) - b; z = Math.abs(z - cz) - d;
    const i = Math.min(Math.max(x, y, z), 0);
    x = x > 0 ? x : 0; y = y > 0 ? y : 0; z = z > 0 ? z : 0;
    return i + Math.sqrt(x * x + y * y + z * z) - r;
  };
}

function cokgen(p) {
  const n = p.length, X = p.map((q) => q[0]), Y = p.map((q) => q[1]);
  return (x, y) => {
    let d = Infinity, ic = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ex = X[j] - X[i], ey = Y[j] - Y[i], wx = x - X[i], wy = y - Y[i];
      let t = (wx * ex + wy * ey) / (ex * ex + ey * ey || 1);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const bx = wx - ex * t, by = wy - ey * t, dd = bx * bx + by * by;
      if (dd < d) d = dd;
      if ((Y[i] > y) !== (Y[j] > y) && x < ex * (y - Y[i]) / ey + X[i]) ic = !ic;
    }
    return ic ? -Math.sqrt(d) : Math.sqrt(d);
  };
}

function cizgi2(ps, w) {
  // xz izdüşümünde kalınlığı değişen çizgi
  const n = ps.length;
  return (x, z) => {
    let d = 1e9;
    for (let i = 0; i < n - 1; i++) {
      const a = ps[i], b = ps[i + 1], ex = b[0] - a[0], ez = b[1] - a[1];
      let t = ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const q = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) - (w[i] + (w[i + 1] - w[i]) * t) / 2;
      if (q < d) d = q;
    }
    return d;
  };
}

function yaziAlani(o) {
  const { g, gw, gh, px } = o.bit;           // g: işaretli mesafe (mm), px: mm/piksel
  const w = gw * px, h = gh * px, x0 = o.c[0] - w / 2, z1 = o.c[2] + h / 2;
  return (x, y, z) => {
    let u = (x - x0) / px - 0.5, v = (z1 - z) / px - 0.5, dis = 0;
    if (u < 0) { dis = Math.max(dis, -u); u = 0; } else if (u > gw - 1.001) { dis = Math.max(dis, u - gw + 1.001); u = gw - 1.001; }
    if (v < 0) { dis = Math.max(dis, -v); v = 0; } else if (v > gh - 1.001) { dis = Math.max(dis, v - gh + 1.001); v = gh - 1.001; }
    const i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = j * gw + i;
    const d = (g[k] * (1 - fu) + g[k + 1] * fu) * (1 - fv) + (g[k + gw] * (1 - fu) + g[k + gw + 1] * fu) * fv + dis * px;
    return Math.max(d, y - o.y);
  };
}

const TEMEL = {
  ball: (o) => ({ f: elipsoit(o.c, o.r), box: noktaKutusu([o.c], [o.r]) }),
  box: (o) => ({ f: kutu(o.c, o.h, o.r), box: noktaKutusu([o.c], [o.h]) }),
  slab(o) {
    const c = cokgen(o.poly), r = o.r || 0, [y0, y1] = o.y, ym = (y0 + y1) / 2, yh = (y1 - y0) / 2 - r;
    const xs = o.poly.map((p) => p[0]), zs = o.poly.map((p) => p[1]);
    return {
      f: (x, y, z) => {
        const a = c(x, z) + r, b = Math.abs(y - ym) - yh;
        return (a > 0 && b > 0 ? Math.sqrt(a * a + b * b) : Math.max(a, b)) - r;
      },
      box: [Math.min(...xs), y0, Math.min(...zs), Math.max(...xs), y1, Math.max(...zs)],
    };
  },
  rev(o) {
    const parca = [];
    for (let i = 0; i < o.p.length - 1; i++) parca.push([o.p[i], o.p[i + 1]]);
    const [cx, cy, cz] = o.c || [0, 0, 0], R = Math.max(...o.p.map((p) => p[0])) + o.r, zs = o.p.map((p) => p[1]);
    const cz2 = cizgi2(o.p, o.p.map(() => 2 * o.r));
    return { f: (x, y, z) => cz2(Math.hypot(x - cx, y - cy), z - cz), box: [cx - R, cy - R, cz + Math.min(...zs) - o.r, cx + R, cy + R, cz + Math.max(...zs) + o.r] };
  },
  lathe(o) {
    const [cx, cy, cz] = o.c || [0, 0, 0], R = Math.max(...o.poly.map((p) => p[0])), zs = o.poly.map((p) => p[1]), r = o.r || 0;
    // Eksene göre aynalanmış kesit: eksen üzerinde sahte kenar kalmaz
    const c = cokgen([...o.poly, ...o.poly.slice().reverse().map((p) => [-p[0], p[1]])]);
    return { f: (x, y, z) => c(Math.hypot(x - cx, y - cy), z - cz) - r, box: [cx - R - r, cy - R - r, cz + Math.min(...zs) - r, cx + R + r, cy + R + r, cz + Math.max(...zs) + r] };
  },
  taper(o) {
    const [cx, cy] = o.c, e = (o.h1 - o.h0) / (o.z1 - o.z0), n = 1 / Math.sqrt(1 + e * e), R = Math.max(o.h0, o.h1);
    return {
      f: (x, y, z) => Math.max((Math.max(Math.abs(x - cx), Math.abs(y - cy)) - o.h0 - e * (z - o.z0)) * n, o.z0 - z, z - o.z1),
      box: [cx - R, cy - R, o.z0, cx + R, cy + R, o.z1],
    };
  },
  // Kaide: köşesi yuvarlak dikdörtgen ya da oval, üst kenarı pahlı
  plaka(o) {
    const [cx, cy] = o.c, [a, b] = o.h, r = o.r, oval = o.oval ? elipsoit([0, 0, 0], [a, b, 1e4]) : null;
    return {
      f(x, y, z) {
        x -= cx; y -= cy;
        let d;
        if (oval) d = oval(x, y, 0);
        else { const u = Math.abs(x) - a + r, v = Math.abs(y) - b + r; d = Math.min(Math.max(u, v), 0) + Math.hypot(Math.max(u, 0), Math.max(v, 0)) - r; }
        return Math.max(d, z - o.z1, o.z0 - z, (d + z - o.z1 + o.pah) * Math.SQRT1_2, (d - z + o.z0 + (o.altPah || 0)) * Math.SQRT1_2);
      },
      box: [cx - a, cy - b, o.z0, cx + a, cy + b, o.z1],
    };
  },
  half(o) {
    const box = INF.slice();       // eksene dikse kutuyu da daraltır
    for (let i = 0; i < 3; i++) if (Math.abs(o.n[i]) === 1 && !o.n[(i + 1) % 3] && !o.n[(i + 2) % 3]) { if (o.n[i] > 0) box[i + 3] = o.o; else box[i] = -o.o; }
    return { f: (x, y, z) => x * o.n[0] + y * o.n[1] + z * o.n[2] - o.o, box };
  },
  all: () => ({ f: () => -UZAK, box: INF }),
  // Yalnız "lift" maskesi: xz izdüşümünde çizgi; yan = -1 ön yüz, 1 arka yüz, 0 ikisi
  line(o) {
    const s = o.duz ? o.p.map((p, i) => [...p, Array.isArray(o.d) ? o.d[i] : o.d]) : egri(o.p.map((p, i) => [...p, Array.isArray(o.d) ? o.d[i] : o.d]), 4);
    const c = cizgi2(s, s.map((p) => p[2])), yan = o.yan || 0, y0 = o.y || 0;
    const m = Math.max(...s.map((p) => p[2])) / 2, xs = s.map((p) => p[0]), zs = s.map((p) => p[1]);
    return {
      f: yan ? (x, y, z) => (y - y0) * yan < 0 ? UZAK : c(x, z) : (x, y, z) => c(x, z),
      box: [Math.min(...xs) - m, yan > 0 ? y0 : -1e6, Math.min(...zs) - m, Math.max(...xs) + m, yan < 0 ? y0 : 1e6, Math.max(...zs) + m],
    };
  },
  // Yalnız "lift" maskesi: bir kolu saran bilezik
  ring(o) {
    const n = birim(o.n), [cx, cy, cz] = o.c, w = o.w / 2, R = o.R;
    return {
      f: (x, y, z) => { x -= cx; y -= cy; z -= cz; const a = x * n[0] + y * n[1] + z * n[2]; return Math.max(Math.abs(a) - w, Math.sqrt(x * x + y * y + z * z) - R); },
      box: noktaKutusu([o.c], R),
    };
  },
  text: (o) => ({ f: yaziAlani(o), box: [o.c[0] - o.bit.gw * o.bit.px / 2, -1e6, o.c[2] - o.bit.gh * o.bit.px / 2, o.c[0] + o.bit.gw * o.bit.px / 2, o.y, o.c[2] + o.bit.gh * o.bit.px / 2] }),
};

// ---------- derleme ----------
const TUR = { add: 0, cut: 1, keep: 2, lift: 3 };

function derleTek(o) {
  const n = { tur: TUR[o.op || "add"], k: o.k || 0, by: o.by || 0, s: o.s || 0.2, f: null, box: null, alt: null, m: null };
  if (o.t === "group") {
    n.alt = derle(o.ops);
    n.m = o.m || ((o.at || o.turn) ? donusum(o.at, o.turn) : null);
    n.box = n.m ? kutuTasi(n.alt.box, n.m, false) : n.alt.box;
  } else if (o.t === "limb") {
    const p = kolParcalari(o);
    if (p.length === 1) Object.assign(n, p[0]);
    else {
      n.alt = { ops: p.map((q) => ({ tur: 0, k: 0, f: q.f, box: q.box, alt: null, m: null })), act: null };
      n.alt.box = p.map((q) => q.box).reduce(birlesik);
      n.box = n.alt.box;
    }
  } else Object.assign(n, TEMEL[o.t](o));
  return n;
}

export function derle(ops) {
  const l = { ops: ops.filter(Boolean).map(derleTek), act: null, box: null };
  let b = null;
  for (const o of l.ops) {
    if (o.tur === 0) { const e = o.box.map((v, i) => v + (i < 3 ? -1 : 1) * o.k * 0.3); b = b ? birlesik(b, e) : e; }
    else if (o.tur === 2 && b) b = kesisim(b, o.box);
    else if (o.tur === 3 && o.by > 0 && b) b = b.map((v, i) => v + (i < 3 ? -1 : 1) * o.by);
  }
  l.box = b || [0, 0, 0, 0, 0, 0];
  return l;
}

// Bir küp bölgede yüzeye etkisi olabilecek işlemleri seç; hiç ekleme kalmazsa bölge boştur
function etkin(l, kutu, pay) {
  const act = [];
  let dolu = false, lift = 0;
  for (const o of l.ops) if (o.tur === 3 && o.by > 0) lift += o.by;
  pay += lift;
  for (const o of l.ops) {
    if (o.tur !== 2 && kutuUzakligi(kutu, o.box) > o.k + pay + (o.tur === 3 ? o.s : 0)) continue;
    if (o.alt) {
      const ic = o.m ? kutuTasi(kutu, o.m, true) : kutu;
      if (!etkin(o.alt, ic, pay + o.k) && o.tur !== 2) continue;
    }
    if (o.tur === 0) dolu = true;
    else if (!dolu && o.tur !== 0) { if (o.tur === 2) { l.act = []; continue; } continue; }
    act.push(o);
  }
  l.act = act;
  return dolu;
}
function hepsi(l) { l.act = l.ops; for (const o of l.ops) if (o.alt) hepsi(o.alt); }

function deger(l, x, y, z) {
  let d = UZAK;
  const act = l.act;
  for (let i = 0; i < act.length; i++) {
    const o = act[i], q = o.box;
    // Kutusu bile etki alanının dışındaysa asıl hesaba hiç girme
    const g = Math.max(q[0] - x, x - q[3], q[1] - y, y - q[4], q[2] - z, z - q[5]);
    if (g > 0 && ((o.tur === 0 && g > d + o.k) || (o.tur === 1 && g > o.k - d) || (o.tur === 3 && g > o.s))) continue;
    let v;
    if (o.alt) {
      const m = o.m;
      if (m) {
        const a = x - m[9], b = y - m[10], c = z - m[11];
        v = deger(o.alt, m[0] * a + m[3] * b + m[6] * c, m[1] * a + m[4] * b + m[7] * c, m[2] * a + m[5] * b + m[8] * c);
      } else v = deger(o.alt, x, y, z);
    } else v = o.f(x, y, z);
    const k = o.k;
    if (o.tur === 0) {
      if (k > 0) { const h = k - Math.abs(d - v); d = Math.min(d, v) - (h > 0 ? h * h / (4 * k) : 0); }
      else if (v < d) d = v;
    } else if (o.tur === 3) {
      let t = (o.s - v) / (2 * o.s);
      if (t > 0) { if (t > 1) t = 1; d -= o.by * t * t * (3 - 2 * t); }
    } else {
      if (o.tur === 1) v = -v;
      if (k > 0) { const h = k - Math.abs(d - v); d = Math.max(d, v) + (h > 0 ? h * h / (4 * k) : 0); }
      else if (v > d) d = v;
    }
  }
  return d;
}

export function olc(l, p) { hepsi(l); return deger(l, p[0], p[1], p[2]); }

// ---------- ızgara ----------
const B = 8;
export function izgaraKur(kutu, h) {
  const o = [0, 1, 2].map((i) => Math.floor(kutu[i] / h - 2) * h);
  const n = [0, 1, 2].map((i) => Math.ceil((kutu[i + 3] - o[i]) / h) + 3);
  return { o, n, h, d: new Float32Array(n[0] * n[1] * n[2]).fill(UZAK) };
}

// Alanı ızgaraya işler (var olanla birleşim alır); yalnız yüzeye yakın bloklar tek tek hesaplanır
export function isle(g, l) {
  const { o, n, h, d } = g, [nx, ny, nz] = n, R = B * h * Math.sqrt(3) / 2;
  const bas = [0, 1, 2].map((i) => Math.max(0, Math.floor((l.box[i] - o[i]) / h) - 2)), son = [0, 1, 2].map((i) => Math.min(n[i] - 1, Math.ceil((l.box[i + 3] - o[i]) / h) + 2));
  for (let kz = bas[2]; kz <= son[2]; kz += B) for (let ky = bas[1]; ky <= son[1]; ky += B) for (let kx = bas[0]; kx <= son[0]; kx += B) {
    const ex = Math.min(kx + B, nx), ey = Math.min(ky + B, ny), ez = Math.min(kz + B, nz);
    const k = [o[0] + kx * h, o[1] + ky * h, o[2] + kz * h, o[0] + (ex - 1) * h, o[1] + (ey - 1) * h, o[2] + (ez - 1) * h];
    if (!etkin(l, k, 2.5 * h)) continue;
    const c = deger(l, (k[0] + k[3]) / 2, (k[1] + k[4]) / 2, (k[2] + k[5]) / 2);
    const tek = Math.abs(c) > R * 2.2 + 1;
    if (tek && c > 0) continue;
    for (let z = kz; z < ez; z++) for (let y = ky; y < ey; y++) {
      let i = (z * ny + y) * nx + kx;
      for (let x = kx; x < ex; x++, i++) {
        const v = tek ? c : deger(l, o[0] + x * h, o[1] + y * h, o[2] + z * h);
        if (v < d[i]) d[i] = v;
      }
    }
  }
  return g;
}

// ---------- ızgarayı temizleme ----------
const KOSE = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
const KOTU = (() => {
  // İçi veya dışı küpte tek parça olmayan köşe düzenleri ağda çatallı kenar üretir
  const t = new Uint8Array(256);
  for (let m = 0; m < 256; m++) for (const taraf of [0, 1]) {
    const s = []; for (let i = 0; i < 8; i++) if ((m >> i & 1) === taraf) s.push(i);
    if (s.length < 2) continue;
    const g = new Set([s[0]]), q = [s[0]];
    while (q.length) { const a = q.pop(); for (const b of [a ^ 1, a ^ 2, a ^ 4]) if ((m >> b & 1) === taraf && !g.has(b)) { g.add(b); q.push(b); } }
    if (g.size !== s.length) t[m] = 1;
  }
  return t;
})();

function maske(d, i, nx, nxy) {
  return (d[i] < 0 ? 1 : 0) | (d[i + 1] < 0 ? 2 : 0) | (d[i + nx] < 0 ? 4 : 0) | (d[i + nx + 1] < 0 ? 8 : 0)
    | (d[i + nxy] < 0 ? 16 : 0) | (d[i + nxy + 1] < 0 ? 32 : 0) | (d[i + nxy + nx] < 0 ? 64 : 0) | (d[i + nxy + nx + 1] < 0 ? 128 : 0);
}

// Kapalı iç boşlukları doldurur, gövdeye bağlı olmayan parçaları siler
export function temizle(g, { bosluk = true, kopuk = true } = {}) {
  duzelt(g);
  const { d, n: [nx, ny, nz] } = g, nxy = nx * ny, N = d.length, rapor = { kopuk: 0, bosluk: 0 };
  const yigin = new Int32Array(N);
  const yay = (goz, bas, test) => {
    let u = 0, say = 0; yigin[u++] = bas; goz[bas] = 1;
    while (u) {
      const i = yigin[--u]; say++;
      const x = i % nx, y = ((i / nx) | 0) % ny, z = (i / nxy) | 0;
      if (x > 0 && !goz[i - 1] && test(d[i - 1])) { goz[i - 1] = 1; yigin[u++] = i - 1; }
      if (x < nx - 1 && !goz[i + 1] && test(d[i + 1])) { goz[i + 1] = 1; yigin[u++] = i + 1; }
      if (y > 0 && !goz[i - nx] && test(d[i - nx])) { goz[i - nx] = 1; yigin[u++] = i - nx; }
      if (y < ny - 1 && !goz[i + nx] && test(d[i + nx])) { goz[i + nx] = 1; yigin[u++] = i + nx; }
      if (z > 0 && !goz[i - nxy] && test(d[i - nxy])) { goz[i - nxy] = 1; yigin[u++] = i - nxy; }
      if (z < nz - 1 && !goz[i + nxy] && test(d[i + nxy])) { goz[i + nxy] = 1; yigin[u++] = i + nxy; }
    }
    return say;
  };
  if (bosluk) {
    const goz = new Uint8Array(N);
    yay(goz, 0, (v) => v >= 0);
    for (let i = 0; i < N; i++) if (d[i] >= 0 && !goz[i]) { d[i] = -0.05; rapor.bosluk++; }
  }
  if (kopuk) {
    const goz = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (d[i] < 0) { yay(goz, i, (v) => v < 0); break; }   // ilk dolu nokta kaidenin altıdır
    for (let i = 0; i < N; i++) if (d[i] < 0 && !goz[i]) { d[i] = 0.05; rapor.kopuk++; }
  }
  return rapor;
}

function duzelt(g) {
  const { d, n: [nx, ny, nz] } = g, nxy = nx * ny, ofs = KOSE.map(([a, b, c]) => a + b * nx + c * nxy);
  let bak = null;
  for (let tur = 0; tur < 40; tur++) {
    const yeni = [];
    const kontrol = (i) => {
      const m = maske(d, i, nx, nxy);
      if (!KOTU[m]) return;
      let en = -1, ed = Infinity;
      for (let c = 0; c < 8; c++) if (!(m >> c & 1) && d[i + ofs[c]] < ed) { ed = d[i + ofs[c]]; en = i + ofs[c]; }
      d[en] = -1e-3; yeni.push(en);
    };
    if (!bak) { for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0, i = (z * ny + y) * nx; x < nx - 1; x++, i++) kontrol(i); }
    else for (const e of bak) for (const f of ofs) kontrol(e - f);
    if (!yeni.length) return;
    bak = yeni;
  }
}

// ---------- ağ (yüzey ağları yöntemi) ----------
export function agYap(g, l) {
  duzelt(g);
  const { o, n: [nx, ny, nz], h, d } = g, nxy = nx * ny;
  const kim = new Int32Array(d.length).fill(-1), P = [];
  let nv = 0;
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0, i = (z * ny + y) * nx; x < nx - 1; x++, i++) {
    const m = maske(d, i, nx, nxy);
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, s = 0;
    const v = [d[i], d[i + 1], d[i + nx], d[i + nx + 1], d[i + nxy], d[i + nxy + 1], d[i + nxy + nx], d[i + nxy + nx + 1]];
    for (let a = 0; a < 8; a++) for (let e = 1; e < 8; e <<= 1) {
      const b = a | e;
      if (b === a || (m >> a & 1) === (m >> b & 1)) continue;
      const va = Math.max(-h, Math.min(h, v[a])), vb = Math.max(-h, Math.min(h, v[b])), t = va / (va - vb);
      sx += (a & 1) + (e === 1 ? t : 0); sy += (a >> 1 & 1) + (e === 2 ? t : 0); sz += (a >> 2 & 1) + (e === 4 ? t : 0); s++;
    }
    P.push(o[0] + (x + sx / s) * h, o[1] + (y + sy / s) * h, o[2] + (z + sz / s) * h);
    kim[i] = nv++;
  }
  const p = new Float32Array(P), T = [];
  // Köşeleri ızgaradaki gerçek yüzeye yaklaştır (keskinlik artar, hücre dışına taşmaz)
  const ornek = (x, y, z) => {
    x = (x - o[0]) / h; y = (y - o[1]) / h; z = (z - o[2]) / h;
    const X = Math.min(x | 0, nx - 2), Y = Math.min(y | 0, ny - 2), Z = Math.min(z | 0, nz - 2), a = x - X, b = y - Y, c = z - Z, i = (Z * ny + Y) * nx + X;
    const q = (j) => (Math.min(d[j], 3) * (1 - a) + Math.min(d[j + 1], 3) * a);
    return (q(i) * (1 - b) + q(i + nx) * b) * (1 - c) + (q(i + nxy) * (1 - b) + q(i + nxy + nx) * b) * c;
  };
  const dik = (kod, a, b, c, e) => {
    if (kod) { const t = b; b = e; e = t; }
    const u = (i, j) => (p[3 * i] - p[3 * j]) ** 2 + (p[3 * i + 1] - p[3 * j + 1]) ** 2 + (p[3 * i + 2] - p[3 * j + 2]) ** 2;
    if (u(a, c) <= u(b, e)) T.push(a, b, c, a, c, e); else T.push(a, b, e, b, c, e);
  };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1, i = (z * ny + y) * nx + 1; x < nx - 1; x++, i++) {
    const s = d[i] < 0;
    if (s !== d[i + 1] < 0) dik(!s, kim[i - nx - nxy], kim[i - nxy], kim[i], kim[i - nx]);
    if (s !== d[i + nx] < 0) dik(!s, kim[i - 1 - nxy], kim[i - 1], kim[i], kim[i - nxy]);
    if (s !== d[i + nxy] < 0) dik(!s, kim[i - 1 - nx], kim[i - nx], kim[i], kim[i - 1]);
  }
  const N = new Float32Array(p.length);
  if (l) {
    // Gölgeleme için yüzey yönü doğrudan mesafe alanından alınır
    const e = Math.min(h * 0.5, 0.25);
    let sonKutu = "";
    const sira = Array.from({ length: nv }, (_, i) => i), anahtar = (i) => ((p[3 * i + 2] / 6 | 0) * 4096 + ((p[3 * i + 1] + 200) / 6 | 0)) * 4096 + ((p[3 * i] + 200) / 6 | 0);
    const ank = sira.map(anahtar); sira.sort((a, b) => ank[a] - ank[b]);
    for (const i of sira) {
      const x = p[3 * i], y = p[3 * i + 1], z = p[3 * i + 2];
      if (ank[i] !== sonKutu) {
        sonKutu = ank[i];
        const X = ((x + 200) / 6 | 0) * 6 - 200, Y = ((y + 200) / 6 | 0) * 6 - 200, Z = (z / 6 | 0) * 6;
        etkin(l, [X - 1, Y - 1, Z - 1, X + 7, Y + 7, Z + 7], 1.5);
      }
      const gx = deger(l, x + e, y, z) - deger(l, x - e, y, z), gy = deger(l, x, y + e, z) - deger(l, x, y - e, z), gz = deger(l, x, y, z + e) - deger(l, x, y, z - e);
      const b = Math.hypot(gx, gy, gz) || 1;
      N[3 * i] = gx / b; N[3 * i + 1] = gy / b; N[3 * i + 2] = gz / b;
      const v = deger(l, x, y, z), it = Math.max(-0.35 * h, Math.min(0.35 * h, v));
      p[3 * i] -= it * gx / b; p[3 * i + 1] -= it * gy / b; p[3 * i + 2] -= it * gz / b;
    }
  } else {
    const e = h * 0.5;
    for (let i = 0; i < nv; i++) for (let tur = 0; tur < 2; tur++) {
      const x = p[3 * i], y = p[3 * i + 1], z = p[3 * i + 2], v = ornek(x, y, z);
      const gx = ornek(x + e, y, z) - ornek(x - e, y, z), gy = ornek(x, y + e, z) - ornek(x, y - e, z), gz = ornek(x, y, z + e) - ornek(x, y, z - e);
      const b = Math.hypot(gx, gy, gz); if (b < 1e-6) break;
      const it = Math.max(-0.2 * h, Math.min(0.2 * h, v));
      p[3 * i] -= it * gx / b; p[3 * i + 1] -= it * gy / b; p[3 * i + 2] -= it * gz / b;
    }
  }
  return { p, n: N, t: new Uint32Array(T) };
}

// ---------- baskı denetimi ----------
// Altında hiçbir şey olmadan havada başlayan adacıkları, hacmi ve yüzey alanını ölçer
export function denetle(g) {
  const { d, o, h, n: [nx, ny, nz] } = g, nxy = nx * ny, ada = [];
  let hacim = 0, yuzey = 0, sarkan = 0, dik = 0, dip = -1;
  const goz = new Uint8Array(nxy), yigin = new Int32Array(nxy);
  for (let z = 0; z < nz; z++) {
    goz.fill(0);
    const t = z * nxy, alt = t - nxy;
    for (let i = 0; i < nxy; i++) {
      if (d[t + i] >= 0) continue;
      hacim++;
      if (d[t + i + 1] >= 0) yuzey++; if (d[t + i - 1] >= 0) yuzey++; if (d[t + i + nx] >= 0) yuzey++; if (d[t + i - nx] >= 0) yuzey++;
      if (z > dip + 1 && dip >= 0 && d[alt + i] >= 0) {
        sarkan++;
        // 45 dereceden yatık: altındaki komşuların hiçbiri dolu değil
        let var_ = false;
        for (let b = -1; b < 2 && !var_; b++) for (let c = -1; c < 2; c++) if (d[alt + i + b * nx + c] < 0) { var_ = true; break; }
        if (!var_) dik++;
      }
      if (goz[i]) continue;
      if (dip < 0) dip = z;
      let u = 0, say = 0, bagli = z <= dip + 1, sx = 0, sy = 0; yigin[u++] = i; goz[i] = 1;
      while (u) {
        const j = yigin[--u]; say++; sx += j % nx; sy += (j / nx) | 0;
        if (!bagli && z && (d[alt + j] < 0 || d[alt + j - 1] < 0 || d[alt + j + 1] < 0 || d[alt + j - nx] < 0 || d[alt + j + nx] < 0)) bagli = true;
        for (const q of [j - 1, j + 1, j - nx, j + nx]) if (!goz[q] && d[t + q] < 0) { goz[q] = 1; yigin[u++] = q; }
      }
      if (!bagli) ada.push({ x: +(o[0] + sx / say * h).toFixed(1), y: +(o[1] + sy / say * h).toFixed(1), z: +(o[2] + z * h).toFixed(1), alan: +(say * h * h).toFixed(2) });
    }
  }
  return { ada, hacim: hacim * h ** 3, yuzey: yuzey * h * h, sarkan: sarkan * h * h, dik: dik * h * h };
}

// Havada başlayan küçük noktaları en yakın dolu yere eğik bir payandayla bağlar (yazıcı desteği azalır)
export function payanda(g, enUzun = 6) {
  const { d, o, h, n: [nx, ny, nz] } = g, nxy = nx * ny, eklenen = [];
  for (let tur = 0; tur < 4; tur++) {
    const ada = denetle(g).ada.filter((a) => a.alan > 0.25);
    let is = 0;
    for (const a of ada) {
      const X = Math.round((a.x - o[0]) / h), Y = Math.round((a.y - o[1]) / h), Z = Math.round((a.z - o[2]) / h), R = Math.ceil(enUzun / h);
      let en = 1e9, b = null;
      for (let z = Math.max(0, Z - R); z < Z; z++) for (let y = Math.max(0, Y - R); y <= Math.min(ny - 1, Y + R); y++) for (let x = Math.max(0, X - R); x <= Math.min(nx - 1, X + R); x++) {
        if (d[(z * ny + y) * nx + x] >= 0) continue;
        const yatay = Math.hypot(x - X, y - Y), dik = Z - z;
        if (yatay > dik * 1.15) continue;                    // yataya yakın payanda basılamaz
        const u = yatay * yatay + dik * dik; if (u < en) { en = u; b = [x, y, z]; }
      }
      if (!b || Math.sqrt(en) * h > enUzun) continue;
      const r = Math.min(1.5, Math.max(0.75, Math.sqrt(a.alan / Math.PI) + 0.15)), p = [o[0] + X * h, o[1] + Y * h, o[2] + Z * h + r * 0.7], q = [o[0] + b[0] * h, o[1] + b[1] * h, o[2] + b[2] * h];
      const op = { t: "limb", p: [q, p], d: [2 * r * 1.15, 2 * r] };
      eklenen.push(op); isle(g, derle([op])); is++;
    }
    if (!is) break;
  }
  return eklenen;
}

// Ağ gerçekten kapalı mı: her kenar tam iki üçgende, ters yönlerde geçmeli
export function kapaliMi(t) {
  const m = new Map();
  for (let i = 0; i < t.length; i += 3) for (let e = 0; e < 3; e++) {
    const a = t[i + e], b = t[i + (e + 1) % 3], k = a * 4194304 + b;
    if (m.has(k)) return false; m.set(k, 1);
  }
  for (const k of m.keys()) { const a = Math.floor(k / 4194304), b = k % 4194304; if (!m.has(b * 4194304 + a)) return false; }
  return true;
}
