// © 2026 Serkan A. Tüm hakları saklıdır.
// STL (tek parça), 3MF, OBJ, GLB ve PLY (renkli) yazıcıları. Ek kütüphane yok.

export function stlYaz({ p, t }, s = 1, alt = 0) {
  const n = t.length / 3, b = new ArrayBuffer(84 + n * 50), v = new DataView(b);
  "Lulu Atolyesi - serkan737526.github.io/lulu-yap".split("").forEach((c, i) => v.setUint8(i, c.charCodeAt(0)));
  v.setUint32(80, n, true);
  for (let i = 0, o = 84; i < n; i++, o += 50) {
    const a = t[3 * i] * 3, c = t[3 * i + 1] * 3, d = t[3 * i + 2] * 3;
    const ux = p[c] - p[a], uy = p[c + 1] - p[a + 1], uz = p[c + 2] - p[a + 2], wx = p[d] - p[a], wy = p[d + 1] - p[a + 1], wz = p[d + 2] - p[a + 2];
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.hypot(x, y, z) || 1;
    [x / l, y / l, z / l].forEach((q, j) => v.setFloat32(o + 4 * j, q, true));
    [a, c, d].forEach((k, j) => { for (let e = 0; e < 3; e++) v.setFloat32(o + 12 + 12 * j + 4 * e, (p[k + e] - (e === 2 ? alt : 0)) * s, true); });
  }
  return b;
}

const CRC = Uint32Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1; return i; });
const crc = (u) => { let c = -1; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };

export async function zip(dosyalar) {
  const parca = [], dizin = []; let konum = 0;
  for (const [ad, metin] of dosyalar) {
    const ham = typeof metin === "string" ? new TextEncoder().encode(metin) : new Uint8Array(metin), isim = new TextEncoder().encode(ad), sikis = typeof CompressionStream !== "undefined";
    const veri = sikis ? new Uint8Array(await new Response(new Blob([ham]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()) : ham;
    const ortak = new DataView(new ArrayBuffer(26));
    [[0, 20], [2, 0x800], [4, sikis ? 8 : 0], [6, 0], [8, 0x5a21]].forEach(([o, d]) => ortak.setUint16(o, d, true));
    ortak.setUint32(10, crc(ham), true); ortak.setUint32(14, veri.length, true); ortak.setUint32(18, ham.length, true); ortak.setUint16(22, isim.length, true);
    const o = new Uint8Array(ortak.buffer);
    parca.push(new Uint8Array([0x50, 0x4b, 3, 4]), o, isim, veri);
    const son = new DataView(new ArrayBuffer(14)); son.setUint32(10, konum, true);
    dizin.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), o, new Uint8Array(son.buffer), isim);
    konum += 30 + isim.length + veri.length;
  }
  const boy = dizin.reduce((a, u) => a + u.length, 0), son = new DataView(new ArrayBuffer(22));
  son.setUint32(0, 0x06054b50, true); son.setUint16(8, dosyalar.length, true); son.setUint16(10, dosyalar.length, true); son.setUint32(12, boy, true); son.setUint32(16, konum, true);
  return new Blob([...parca, ...dizin, new Uint8Array(son.buffer)]).arrayBuffer();
}

// Noktadaki renk numarası varsa onu, yoksa parçanın tek rengini verir
const renkOku = (k) => k.renk instanceof Uint8Array ? (i) => k.renkler[k.renk[i]] : () => k.renk;

// "ayri": parçalar tek nesnede birleşmez, tablada ayrı ayrı durur (tak-çıkar sürüm)
export function ucmfYaz(parcalar, s = 1, alt = 0, ayri = false) {
  const palet = [...new Set(parcalar.flatMap((k) => k.renkler && k.renk instanceof Uint8Array ? k.renkler : [k.renk]))];
  const y = (v) => (v * s).toFixed(3), x = ['<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="tr" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">Lülü</metadata><resources><basematerials id="1">'];
  palet.forEach((r, i) => x.push(`<base name="renk${i + 1}" displaycolor="${r.toUpperCase()}FF"/>`));
  x.push("</basematerials>");
  parcalar.forEach((k, i) => {
    const v = [], u = [], cok = k.renk instanceof Uint8Array, no = cok ? k.renkler.map((r) => palet.indexOf(r)) : null, ana = cok ? no[0] : palet.indexOf(k.renk);
    for (let j = 0; j < k.p.length; j += 3) v.push(`<vertex x="${y(k.p[j])}" y="${y(k.p[j + 1])}" z="${y(k.p[j + 2] - alt)}"/>`);
    for (let j = 0; j < k.t.length; j += 3) u.push(`<triangle v1="${k.t[j]}" v2="${k.t[j + 1]}" v3="${k.t[j + 2]}"${cok && no[k.renk[k.t[j]]] !== ana ? ` pid="1" p1="${no[k.renk[k.t[j]]]}"` : ""}/>`);
    x.push(`<object id="${i + 2}" name="${k.ad}" type="model" pid="1" pindex="${ana}"><mesh><vertices>`, v.join(""), "</vertices><triangles>", u.join(""), "</triangles></mesh></object>");
  });
  const ana = parcalar.length + 2;
  if (ayri) x.push("</resources><build>", ...parcalar.map((_, i) => `<item objectid="${i + 2}"/>`), "</build></model>");
  else x.push(`<object id="${ana}" name="Lulu" type="model"><components>`, ...parcalar.map((_, i) => `<component objectid="${i + 2}"/>`), `</components></object></resources><build><item objectid="${ana}"/></build></model>`);
  return zip([
    ["[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'],
    ["_rels/.rels", '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'],
    ["3D/3dmodel.model", x.join("")],
  ]);
}

const rgb = (r) => [1, 3, 5].map((i) => parseInt(r.slice(i, i + 2), 16));

// OBJ: renk her noktanın yanında yazılır, böylece ayrı .mtl dosyası gerekmez
export function objYaz(parcalar, s = 1, alt = 0) {
  const x = ["# Lulu Atolyesi - serkan737526.github.io/lulu-yap - 737526\n# birim: mm\n"]; let ilk = 1;
  for (const k of parcalar) {
    const { p, t } = k, oku = renkOku(k), onb = {}, renk = (i) => { const r = oku(i); return onb[r] ||= rgb(r).map((v) => (v / 255).toFixed(3)).join(" "); }, l = [`o ${k.ad}`];
    for (let j = 0; j < p.length; j += 3) l.push(`v ${(p[j] * s).toFixed(3)} ${(p[j + 1] * s).toFixed(3)} ${((p[j + 2] - alt) * s).toFixed(3)} ${renk(j / 3)}`);
    for (let j = 0; j < t.length; j += 3) l.push(`f ${t[j] + ilk} ${t[j + 1] + ilk} ${t[j + 2] + ilk}`);
    ilk += p.length / 3; x.push(l.join("\n"), "\n");
  }
  return new Blob(x).arrayBuffer();
}

export function plyYaz(parcalar, s = 1, alt = 0) {
  const nv = parcalar.reduce((a, k) => a + k.p.length / 3, 0), nt = parcalar.reduce((a, k) => a + k.t.length / 3, 0);
  const bas = new TextEncoder().encode(`ply\nformat binary_little_endian 1.0\ncomment Lulu Atolyesi 737526, birim mm\nelement vertex ${nv}\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face ${nt}\nproperty list uchar int vertex_indices\nend_header\n`);
  const b = new ArrayBuffer(bas.length + nv * 15 + nt * 13), v = new DataView(b); new Uint8Array(b).set(bas);
  let o = bas.length, ilk = 0;
  for (const k of parcalar) {
    const { p } = k, oku = renkOku(k);
    for (let j = 0; j < p.length; j += 3, o += 15) {
      v.setFloat32(o, p[j] * s, true); v.setFloat32(o + 4, p[j + 1] * s, true); v.setFloat32(o + 8, (p[j + 2] - alt) * s, true);
      rgb(oku(j / 3)).forEach((q, i) => v.setUint8(o + 12 + i, q));
    }
  }
  for (const { p, t } of parcalar) {
    for (let j = 0; j < t.length; j += 3, o += 13) { v.setUint8(o, 3); for (let i = 0; i < 3; i++) v.setInt32(o + 1 + 4 * i, t[j + i] + ilk, true); }
    ilk += p.length / 3;
  }
  return b;
}

// GLB: birim metre ve y ekseni yukarı (biçimin kuralı); her renk ayrı malzeme
export function glbYaz(parcalar, s = 1, alt = 0) {
  const j = { asset: { version: "2.0", generator: "Lulu Atolyesi 737526" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: "Lulu", children: [] }], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] };
  const veri = []; let boy = 0;
  const ekle = (dizi, target, acc) => {
    j.bufferViews.push({ buffer: 0, byteOffset: boy, byteLength: dizi.byteLength, target });
    j.accessors.push({ bufferView: j.bufferViews.length - 1, ...acc }); veri.push([boy, dizi]); boy += dizi.byteLength;
    return j.accessors.length - 1;
  };
  const m = s / 1000, dogrusal = (q) => { q /= 255; return +(q <= 0.04045 ? q / 12.92 : ((q + 0.055) / 1.055) ** 2.4).toFixed(5); };
  parcalar.forEach((k0, i) => {
    const { ad, p, n, t } = k0, cok = k0.renk instanceof Uint8Array;
    const q = new Float32Array(p.length), u = new Float32Array(p.length), min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    for (let k = 0; k < p.length; k += 3) {
      q[k] = p[k] * m; q[k + 1] = (p[k + 2] - alt) * m; q[k + 2] = -p[k + 1] * m;
      const b = Math.hypot(n[k], n[k + 1], n[k + 2]);
      if (b > 0) { u[k] = n[k] / b; u[k + 1] = n[k + 2] / b; u[k + 2] = -n[k + 1] / b; } else u[k + 1] = 1;
      for (let e = 0; e < 3; e++) { min[e] = Math.min(min[e], q[k + e]); max[e] = Math.max(max[e], q[k + e]); }
    }
    const ucgen = Uint32Array.from(t), say = p.length / 3;
    const POSITION = ekle(q, 34962, { componentType: 5126, count: say, type: "VEC3", min, max }), NORMAL = ekle(u, 34962, { componentType: 5126, count: say, type: "VEC3" });
    const indices = ekle(ucgen, 34963, { componentType: 5125, count: ucgen.length, type: "SCALAR" });
    let COLOR = {};
    if (cok) {
      const c = new Float32Array(p.length), r = k0.renkler.map((q) => rgb(q).map(dogrusal)); k0.renk.forEach((q, k) => c.set(r[q], 3 * k));
      COLOR = { COLOR_0: ekle(c, 34962, { componentType: 5126, count: say, type: "VEC3" }) };
    }
    j.materials.push({ name: ad, pbrMetallicRoughness: { baseColorFactor: cok ? [1, 1, 1, 1] : [...rgb(k0.renk).map(dogrusal), 1], metallicFactor: 0, roughnessFactor: 0.55 } });
    j.meshes.push({ name: ad, primitives: [{ attributes: { POSITION, NORMAL, ...COLOR }, indices, material: i }] });
    j.nodes.push({ name: ad, mesh: i }); j.nodes[0].children.push(i + 1);
  });
  j.buffers.push({ byteLength: boy });
  let metin = JSON.stringify(j); while (metin.length % 4) metin += " ";
  const mb = new TextEncoder().encode(metin), b = new ArrayBuffer(28 + mb.length + boy), v = new DataView(b), h = new Uint8Array(b);
  [0x46546c67, 2, b.byteLength, mb.length, 0x4e4f534a].forEach((q, i) => v.setUint32(4 * i, q, true)); h.set(mb, 20);
  v.setUint32(20 + mb.length, boy, true); v.setUint32(24 + mb.length, 0x004e4942, true);
  for (const [o, d] of veri) h.set(new Uint8Array(d.buffer), 28 + mb.length + o);
  return b;
}
