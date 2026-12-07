// © 2026 Serkan A. Tüm hakları saklıdır.
// Hızlı model: GPU sırası beklenmeden ziyaretçinin tarayıcısı fotoğrafı herkese açık yapay zekâ alanlarına doğrudan
// gönderir. Önce renkli model (Stable Fast 3D, Stability AI; birkaç saniye), olmazsa renksiz şekil (Hunyuan3D-2.1,
// Tencent; ~30 sn). İkisi de ücretsizdir; başarısızlıkta sessizce vazgeçilir, normal üretim etkilenmez.
// Dış kütüphane yok (alanların HTTP API'si).
const SF3D = "https://stabilityai-stable-fast-3d.hf.space";
const HUNYUAN = "https://tencent-hunyuan3d-2-1.hf.space";
const ADIM = 20, TOHUM = 1234, OCTREE = 256;

async function ucBul(alan, ad) {
  // Alan güncellenirse uç noktanın sırası değişebilir: sıra ve giriş sayısı yapılandırmadan okunur.
  const c = await (await fetch(alan + "/config", { cache: "no-store" })).json();
  const deps = c.dependencies || [];
  const i = deps.findIndex((d) => d.api_name === ad);
  if (i < 0) throw new Error("uç nokta yok");
  return { fn: deps[i].id ?? i, giris: (deps[i].inputs || []).length };
}

async function yukle(alan, foto) {
  const fd = new FormData();
  fd.append("files", foto, "foto.jpg");
  const yollar = await (await fetch(alan + "/upload", { method: "POST", body: fd })).json();
  if (!Array.isArray(yollar) || !yollar[0]) throw new Error("yükleme");
  return { path: yollar[0], orig_name: "foto.jpg", meta: { _type: "gradio.FileData" } };
}

// Gradio kuyruğuna bir çağrı bırakır, akıştan sonucu okur. Döner: çıktı verisi (dizi).
async function cagir(alan, oturum, fn, veri, bildir, sure) {
  const k = await fetch(alan + "/queue/join", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: veri, fn_index: fn, session_hash: oturum }),
  });
  if (!k.ok) throw new Error("sıra " + k.status);
  const r = await fetch(`${alan}/queue/data?session_hash=${oturum}`, { headers: { Accept: "text/event-stream" } });
  const okuyucu = r.body.getReader();
  const coz = new TextDecoder();
  let tampon = "", sonuc = null;
  const bitis = Date.now() + sure;
  try {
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
        else if (m.msg === "process_completed") { sonuc = m; break; }
      }
    }
  } finally {
    try { okuyucu.cancel(); } catch { /* kapalı */ }
  }
  if (!sonuc || !sonuc.success) throw new Error((sonuc && sonuc.output && sonuc.output.error) || "sonuç yok");
  return (sonuc.output && sonuc.output.data) || [];
}

// Çıktılar arasında .glb dosyasını bulur ve indirir. Döner: ArrayBuffer (geçerli GLB).
async function glbIndir(alan, cikti) {
  const dosyalar = cikti.map((c) => c && (c.value !== undefined ? c.value : c)).filter((d) => d && typeof d === "object" && d.path);
  const dosya = dosyalar.find((d) => /\.glb$/i.test(d.path || d.orig_name || "")) || dosyalar[0];
  const adres = dosya && (dosya.url || `${alan}/file=${dosya.path}`);
  if (!adres) throw new Error("dosya yok");
  const g = await fetch(adres);
  if (!g.ok) throw new Error("indirme " + g.status);
  const glb = await g.arrayBuffer();
  if (glb.byteLength < 1000 || new DataView(glb).getUint32(0, true) !== 0x46546c67) throw new Error("geçersiz GLB");
  return glb;
}

const oturumAc = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

// Renkli hızlı model (Stable Fast 3D). Alan önce arka planı siler, sonra modeli üretir (aynı oturum, aynı uç).
export async function renkliModel(foto, bildir = () => {}) {
  const { fn, giris } = await ucBul(SF3D, "run_button");
  if (giris !== 7) throw new Error("uç nokta değişmiş");
  const fd = await yukle(SF3D, foto);
  const oturum = oturumAc();
  const ayar = (dugme) => [dugme, fd, null, 0.85, "None", -1, 1024];
  bildir("arka plan ayıklanıyor");
  await cagir(SF3D, oturum, fn, ayar("Remove Background"), bildir, 90 * 1000);
  bildir("renkli model çıkarılıyor");
  const glb = await glbIndir(SF3D, await cagir(SF3D, oturum, fn, ayar("Run"), bildir, 120 * 1000));
  if (duzMu(glb)) throw new Error("düz levha");
  return new Blob([glb], { type: "model/gltf-binary" });
}

// Renksiz şekil (Hunyuan3D-2.1). Gizli ilk giriş (açıklama metni) + görsel + 4 çok açılı görsel + ayarlar.
export async function hizliSekil(foto, bildir = () => {}) {
  const { fn, giris } = await ucBul(HUNYUAN, "shape_generation");
  const fd = await yukle(HUNYUAN, foto);
  const veri = [null, fd, null, null, null, null, ADIM, 5.0, TOHUM, OCTREE, true, 8000, false];
  if (giris !== veri.length) throw new Error("uç nokta değişmiş");
  bildir("şekil çıkarılıyor");
  const glb = await glbIndir(HUNYUAN, await cagir(HUNYUAN, oturumAc(), fn, veri, bildir, 4 * 60 * 1000));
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
