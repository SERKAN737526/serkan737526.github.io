// © 2026 Serkan A. Tüm hakları saklıdır.
// Hızlı önizleme: GPU sırası beklenirken ziyaretçinin tarayıcısı, herkese açık Hunyuan3D-2.1 alanından
// (Tencent) renksiz 3D şekli doğrudan ister (~30 sn). Ücretsizdir ve ziyaretçinin kendi ücretsiz kotasından yürür;
// kota dolarsa ya da alan kapalıysa sessizce vazgeçilir, normal üretim etkilenmez. Dış kütüphane yok (alanın HTTP API'si).
const ALAN = "https://tencent-hunyuan3d-2-1.hf.space";
const ADIM = 20, TOHUM = 1234, OCTREE = 256;

async function fnBul() {
  // Alan güncellenirse uç noktanın sırası değişebilir: sıra ve giriş sayısı yapılandırmadan okunur.
  const c = await (await fetch(ALAN + "/config", { cache: "no-store" })).json();
  const deps = c.dependencies || [];
  const i = deps.findIndex((d) => d.api_name === "shape_generation");
  if (i < 0) throw new Error("uç nokta yok");
  return { fn: deps[i].id ?? i, giris: (deps[i].inputs || []).length };
}

function veri(yol, giris) {
  // Gizli ilk giriş (açıklama metni) + görsel + 4 çok açılı görsel + ayarlar. Beklenen sayı tutmazsa denenmez.
  const d = [null, { path: yol, orig_name: "foto.jpg", meta: { _type: "gradio.FileData" } }, null, null, null, null,
    ADIM, 5.0, TOHUM, OCTREE, true, 8000, false];
  if (giris !== d.length) throw new Error("uç nokta değişmiş");
  return d;
}

// Döner: GLB Blob. bildir(metin) ara durumları iletir. Başarısızlıkta Error fırlatır (çağıran sessizce yutar).
export async function hizliSekil(foto, bildir = () => {}) {
  const { fn, giris } = await fnBul();
  const fd = new FormData();
  fd.append("files", foto, "foto.jpg");
  const yollar = await (await fetch(ALAN + "/upload", { method: "POST", body: fd })).json();
  if (!Array.isArray(yollar) || !yollar[0]) throw new Error("yükleme");
  const oturum = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const k = await fetch(ALAN + "/queue/join", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: veri(yollar[0], giris), fn_index: fn, session_hash: oturum }),
  });
  if (!k.ok) throw new Error("sıra " + k.status);
  const r = await fetch(`${ALAN}/queue/data?session_hash=${oturum}`, { headers: { Accept: "text/event-stream" } });
  const okuyucu = r.body.getReader();
  const coz = new TextDecoder();
  let tampon = "", sonuc = null;
  const bitis = Date.now() + 4 * 60 * 1000;
  while (!sonuc && Date.now() < bitis) {
    const { done, value } = await okuyucu.read();
    if (done) break;
    tampon += coz.decode(value, { stream: true });
    let i;
    while ((i = tampon.indexOf("\n")) >= 0) {
      const satir = tampon.slice(0, i).trim(); tampon = tampon.slice(i + 1);
      if (!satir.startsWith("data:")) continue;
      let m; try { m = JSON.parse(satir.slice(5)); } catch { continue; }
      if (m.msg === "estimation" && m.rank > 0) bildir(`sırada ${m.rank}. kişi`);
      else if (m.msg === "process_starts") bildir("şekil çıkarılıyor");
      else if (m.msg === "process_completed") { sonuc = m; break; }
    }
  }
  try { okuyucu.cancel(); } catch { /* kapalı */ }
  if (!sonuc || !sonuc.success) throw new Error((sonuc && sonuc.output && sonuc.output.error) || "sonuç yok");
  const cikti = sonuc.output && sonuc.output.data && sonuc.output.data[0];
  const dosya = cikti && (cikti.value || cikti);
  const adres = dosya && (dosya.url || (dosya.path && `${ALAN}/file=${dosya.path}`));
  if (!adres) throw new Error("dosya yok");
  const g = await fetch(adres);
  if (!g.ok) throw new Error("indirme " + g.status);
  const glb = await g.arrayBuffer();
  if (duzMu(glb)) throw new Error("düz levha");     // arka plan temizlenemeyince model fotoğrafı levha yapar: gösterme
  return new Blob([glb], { type: "model/gltf-binary" });
}

// GLB'deki köşe noktalarının en ince doğrultudaki yayılımı en kalının %4'ünden azsa model düz bir levhadır.
export function duzMu(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) return false;                 // "glTF"
  const jUz = dv.getUint32(12, true);
  const js = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jUz)));
  const binBas = 20 + jUz + 8;
  const ac = js.accessors[js.meshes[0].primitives[0].attributes.POSITION];
  const bv = js.bufferViews[ac.bufferView];
  if (ac.componentType !== 5126) return false;
  const adim = bv.byteStride || 12, bas = binBas + (bv.byteOffset || 0) + (ac.byteOffset || 0);
  const n = ac.count, atla = Math.max(1, Math.floor(n / 20000));
  let m = [0, 0, 0], k = 0;
  const P = [];
  for (let i = 0; i < n; i += atla) {
    const o = bas + i * adim, p = [dv.getFloat32(o, true), dv.getFloat32(o + 4, true), dv.getFloat32(o + 8, true)];
    P.push(p); m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; k++;
  }
  m = m.map((x) => x / k);
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of P) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += (p[a] - m[a]) * (p[b] - m[b]) / k;
  // Simetrik 3×3 matrisin özdeğerleri (trigonometrik çözüm)
  const p1 = C[0][1] ** 2 + C[0][2] ** 2 + C[1][2] ** 2, q = (C[0][0] + C[1][1] + C[2][2]) / 3;
  const p2 = (C[0][0] - q) ** 2 + (C[1][1] - q) ** 2 + (C[2][2] - q) ** 2 + 2 * p1, pp = Math.sqrt(p2 / 6) || 1e-12;
  const B = C.map((r, a) => r.map((x, b) => (x - (a === b ? q : 0)) / pp));
  const det = B[0][0] * (B[1][1] * B[2][2] - B[1][2] * B[2][1]) - B[0][1] * (B[1][0] * B[2][2] - B[1][2] * B[2][0]) + B[0][2] * (B[1][0] * B[2][1] - B[1][1] * B[2][0]);
  const phi = Math.acos(Math.max(-1, Math.min(1, det / 2))) / 3;
  const e1 = q + 2 * pp * Math.cos(phi), e3 = q + 2 * pp * Math.cos(phi + (2 * Math.PI) / 3);
  return Math.sqrt(Math.max(0, e3)) < 0.04 * Math.sqrt(Math.max(e1, 1e-12));
}
