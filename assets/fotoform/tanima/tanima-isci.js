// © 2026 Serkan A. Tüm hakları saklıdır.
// Fotoform tarayıcıda nesne tanıma (arka plan işçisi). Fotoğraf hiçbir yere gönderilmez: SigLIP 2 görüntü kodlayıcısı
// (Google, Apache-2.0; 8 bit ONNX, masaüstü Fotoform'la aynı dosya) bu tarayıcıda çalışır ve sonuç, Fotoform programının
// ürün listesiyle karşılaştırılır.
import * as ort from "./ort.wasm.bundle.min.mjs";

const KLASOR = new URL("./", import.meta.url).href;
const MODEL = KLASOR + "siglip2-gorsel-q8.onnx";
const SINIFLAR = KLASOR + "siniflar.json";
const ONBELLEK = "fotoform-tanima-v2";
const ESKI_ONBELLEK = ["fotoform-tanima-v1"];   // eski CLIP modeli: ziyaretçinin diskinde boşuna yer tutmasın

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: KLASOR + "ort-wasm-simd-threaded.wasm" };   // yapıştırıcı kod paketin içinde

let hazirlik = null;

// Modeli indirir (ilerleme bildirerek) ve tarayıcının kalıcı önbelleğine koyar; sonraki ziyaretlerde ağdan gelmez.
async function modelAl() {
  let c = null;
  try { for (const ad of ESKI_ONBELLEK) await caches.delete(ad); } catch { /* önbellek yok */ }
  try { c = await caches.open(ONBELLEK); } catch { /* özel pencere: önbellek yok */ }
  let r = c ? await c.match(MODEL) : null;
  if (r) return new Uint8Array(await r.arrayBuffer());
  r = await fetch(MODEL);
  if (!r.ok) throw new Error("model indirilemedi (" + r.status + ")");
  const toplam = +r.headers.get("Content-Length") || 94553333;
  const okuyucu = r.body.getReader();
  const parcalar = [];
  let n = 0, son = 0;
  for (;;) {
    const { done, value } = await okuyucu.read();
    if (done) break;
    parcalar.push(value);
    n += value.length;
    const y = Math.min(99, Math.floor((100 * n) / toplam));
    if (y !== son) { son = y; postMessage({ tur: "ilerleme", yuzde: y }); }
  }
  const veri = new Uint8Array(n);
  let o = 0;
  for (const p of parcalar) { veri.set(p, o); o += p.length; }
  if (c) { try { await c.put(MODEL, new Response(veri, { headers: { "Content-Type": "application/octet-stream" } })); } catch { /* yer yok */ } }
  return veri;
}

async function hazirla() {
  const [model, s] = await Promise.all([modelAl(), fetch(SINIFLAR).then((r) => r.json())]);
  const oturum = await ort.InferenceSession.create(model, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
  const ham = Uint8Array.from(atob(s.vecs), (ch) => ch.charCodeAt(0));
  const q = new Int8Array(ham.buffer);
  const T = new Float32Array(q.length);
  for (let i = 0; i < s.keys.length; i++)
    for (let j = 0; j < s.dim; j++) T[i * s.dim + j] = q[i * s.dim + j] * s.scale[i];
  return { oturum, s, T };
}

function birim(v) {
  let t = 0;
  for (const x of v) t += x * x;
  t = Math.sqrt(t) + 1e-9;
  return v.map((x) => x / t);
}

// Masaüstündeki photo_recognize.guess_from ile aynı karar (öğrenilen örnekler hariç).
function karar({ s, T }, e) {
  const K = s.keys, n = K.length, d = s.dim;
  let p = new Float64Array(n);
  let enb = -Infinity;
  for (let i = 0; i < n; i++) {
    let t = 0;
    for (let j = 0; j < d; j++) t += T[i * d + j] * e[j];
    p[i] = (s.logit_scale || 100) * t;
    if (p[i] > enb) enb = p[i];
  }
  let top = 0;
  for (let i = 0; i < n; i++) { p[i] = Math.exp(p[i] - enb); top += p[i]; }
  for (let i = 0; i < n; i++) p[i] /= top;
  const tercih = (a, b) => (s.prefer.find((x) => x[0] === a && x[1] === b) || [])[2];
  for (const grup of s.merge) {
    const idx = grup.map((k) => K.indexOf(k)).filter((i) => i >= 0);
    if (idx.length < 2) continue;
    let kaz = idx.reduce((a, b) => (p[b] > p[a] ? b : a));
    if (tercih(K[kaz], K[idx[0]]) === K[idx[0]] && p[kaz] < 1.6 * p[idx[0]]) kaz = idx[0];
    const t = idx.reduce((a, i) => a + p[i], 0);
    for (const i of idx) p[i] = 0;
    p[kaz] = t;
  }
  const sira = [...p.keys()].sort((a, b) => p[b] - p[a]);
  let [a, b] = sira;
  if (tercih(K[a], K[b]) === K[b] && p[a] < 1.6 * p[b]) { [a, b] = [b, a]; sira[0] = a; sira[1] = b; }
  const ilk3 = sira.filter((i) => !K[i].startsWith("reject_")).slice(0, 3).map((i) => ({ ad: s.names[i], olasilik: p[i] }));
  const red = K[a].startsWith("reject_");
  let emin = false;
  if (!red) {
    if (p[a] >= 0.30 && (p[a] - p[b] >= 0.08 || p[a] >= 0.6)) emin = true;
    else if (p[a] >= 0.10 && p[a] >= 2.5 * p[b]) emin = true;
    else {
      const ma = s.meta[a], mb = s.meta[b];
      emin = !K[b].startsWith("reject_") && ma[0] === mb[0] && ma[1] === mb[1] && p[a] + p[b] >= 0.40;
    }
  }
  return { anahtar: K[a], ad: s.names[a], olasilik: p[a], emin, red, ilk3 };
}

onmessage = async ({ data }) => {
  try {
    if (!hazirlik) hazirlik = hazirla();
    const h = await hazirlik;
    const { id, goruntuler, adet } = data;                 // Float32Array, adet×3×224×224
    const giris = new ort.Tensor("float32", goruntuler, [adet, 3, 224, 224]);
    const cikis = await h.oturum.run({ pixel_values: giris });
    const ad = h.oturum.outputNames.includes(h.s.output) ? h.s.output : h.oturum.outputNames[0];
    const E = cikis[ad].data;
    const d = h.s.dim;
    let v = new Float64Array(d);
    for (let k = 0; k < adet; k++) {
      const e = birim(Float64Array.from(E.subarray(k * d, (k + 1) * d)));
      for (let j = 0; j < d; j++) v[j] += e[j] / adet;
    }
    postMessage({ tur: "sonuc", id, ...karar(h, birim(v)) });
  } catch (e) {
    hazirlik = null;
    postMessage({ tur: "hata", id: data && data.id, mesaj: String((e && e.message) || e) });
  }
};
