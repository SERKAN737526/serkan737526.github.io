// © 2026 Serkan A. Tüm hakları saklıdır.
// Fotoform tarayıcıda nesne tanıma: fotoğrafı hazırlar (masaüstü Fotoform'la aynı üç görünüm) ve arka plan işçisine
// verir. Fotoğraf bu tarayıcıdan çıkmaz.

const ORT = [0.5, 0.5, 0.5];   // SigLIP 2 ön işlemesi (masaüstü Fotoform'la aynı)
const SAP = [0.5, 0.5, 0.5];
let isci = null;
let bekleyen = null;          // { id, resolve, reject }
let sayac = 0;
let ilerleme = () => {};

function tuval(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  return [c, g];
}

// Kaynak: en uzun kenarı 768 px'e küçültülmüş, saydam yerleri beyaz görüntü.
async function kaynak(blob) {
  const bmp = await createImageBitmap(blob);
  const s = Math.min(1, 768 / Math.max(bmp.width, bmp.height));
  const [c, g] = tuval(Math.max(1, Math.round(bmp.width * s)), Math.max(1, Math.round(bmp.height * s)));
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close && bmp.close();
  return c;
}

// Tüm görüntü kare beyaz zemine ortalanır (kenardaki nesne de görünür)
function kareli(src, sx = 0, sy = 0, sw = src.width, sh = src.height) {
  const [c, g] = tuval(224, 224);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 224, 224);
  const k = 224 / Math.max(sw, sh);
  const w = sw * k, h = sh * k;
  g.drawImage(src, sx, sy, sw, sh, (224 - w) / 2, (224 - h) / 2, w, h);
  return g.getImageData(0, 0, 224, 224).data;
}

// Kısa kenar 224, ortadan kare (masaüstündeki _center)
function ortadan(src) {
  const [, g] = tuval(224, 224);
  const k = 224 / Math.min(src.width, src.height);
  const w = src.width * k, h = src.height * k;
  g.drawImage(src, (224 - w) / 2, (224 - h) / 2, w, h);
  return g.getImageData(0, 0, 224, 224).data;
}

function yuzdelik(dizi, q) {
  const a = Float64Array.from(dizi).sort();
  const i = (a.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
  return a[lo] + (a[hi] - a[lo]) * (i - lo);
}

// Nesnenin kutusu: kenar renginden belirgin biçimde farklı pikseller. Dolu sahnede ya da çok küçük/büyük kutuda yok.
function nesneKutusu(src) {
  const s = Math.min(1, 256 / Math.max(src.width, src.height));
  const w = Math.max(1, Math.round(src.width * s)), h = Math.max(1, Math.round(src.height * s));
  const [, g] = tuval(w, h);
  g.drawImage(src, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  const px = (x, y) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const kenar = [];
  for (let x = 0; x < w; x++) { kenar.push(px(x, 0), px(x, h - 1)); }
  for (let y = 0; y < h; y++) { kenar.push(px(0, y), px(w - 1, y)); }
  const ref = [0, 1, 2].map((c) => yuzdelik(kenar.map((p) => p[c]), 0.5));
  const fark = (p) => Math.max(Math.abs(p[0] - ref[0]), Math.abs(p[1] - ref[1]), Math.abs(p[2] - ref[2]));
  if (kenar.filter((p) => fark(p) > 40).length / kenar.length > 0.25) return null;
  const xs = [], ys = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (fark(px(x, y)) > 40) { xs.push(x); ys.push(y); }
  if (xs.length < 50) return null;
  const sx = src.width / w, sy = src.height / h;
  const x0 = yuzdelik(xs, 0.005) * sx, x1 = yuzdelik(xs, 0.995) * sx;
  const y0 = yuzdelik(ys, 0.005) * sy, y1 = yuzdelik(ys, 0.995) * sy;
  const oran = ((x1 - x0) * (y1 - y0)) / (src.width * src.height);
  if (oran < 0.005 || oran > 0.85) return null;
  const mx = 0.08 * (x1 - x0) + 2, my = 0.08 * (y1 - y0) + 2;
  const a = Math.max(0, x0 - mx), b = Math.max(0, y0 - my);
  return [a, b, Math.min(src.width, x1 + mx + 1) - a, Math.min(src.height, y1 + my + 1) - b];
}

function tensore(liste) {
  const n = 224 * 224, out = new Float32Array(liste.length * 3 * n);
  liste.forEach((rgba, k) => {
    for (let i = 0; i < n; i++)
      for (let c = 0; c < 3; c++) out[k * 3 * n + c * n + i] = (rgba[i * 4 + c] / 255 - ORT[c]) / SAP[c];
  });
  return out;
}

// Döner: { anahtar, ad, olasilik, emin, red, ilk3 }. bildir(yuzde): model ilk kez indirilirken ilerleme.
export async function tani(blob, bildir = () => {}) {
  ilerleme = bildir;
  const src = await kaynak(blob);
  const gor = [kareli(src), ortadan(src)];
  const kutu = nesneKutusu(src);
  if (kutu) gor.push(kareli(src, ...kutu));
  const goruntuler = tensore(gor);
  if (!isci) {
    isci = new Worker(new URL("../fotoform/tanima/tanima-isci.js?v=2", import.meta.url), { type: "module" });
    isci.onmessage = ({ data }) => {
      if (data.tur === "ilerleme") { ilerleme(data.yuzde); return; }
      const b = bekleyen;
      if (!b || b.id !== data.id) return;          // eski fotoğrafın geç gelen sonucu
      bekleyen = null;
      if (data.tur === "hata") b.reject(new Error(data.mesaj)); else b.resolve(data);
    };
    isci.onerror = (e) => { const b = bekleyen; bekleyen = null; isci = null; if (b) b.reject(new Error(e.message || "işçi açılamadı")); };
  }
  if (bekleyen) bekleyen.reject(new Error("yeni fotoğraf"));
  return new Promise((resolve, reject) => {
    bekleyen = { id: ++sayac, resolve, reject };
    isci.postMessage({ id: sayac, goruntuler, adet: gor.length }, [goruntuler.buffer]);
  });
}
