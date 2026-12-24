// © 2026 Serkan A. Tüm hakları saklıdır.
// STL (tek parça) ve 3MF (her renk ayrı parça) yazıcıları. Ek kütüphane yok.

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

async function zip(dosyalar) {
  const parca = [], dizin = []; let konum = 0;
  for (const [ad, metin] of dosyalar) {
    const ham = new TextEncoder().encode(metin), isim = new TextEncoder().encode(ad), sikis = typeof CompressionStream !== "undefined";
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

export function ucmfYaz(parcalar, s = 1, alt = 0) {
  const y = (v) => (v * s).toFixed(3), x = ['<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="tr" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">Lülü</metadata><resources><basematerials id="1">'];
  parcalar.forEach((k) => x.push(`<base name="${k.ad}" displaycolor="${k.renk.toUpperCase()}FF"/>`));
  x.push("</basematerials>");
  parcalar.forEach((k, i) => {
    const v = [], u = [];
    for (let j = 0; j < k.p.length; j += 3) v.push(`<vertex x="${y(k.p[j])}" y="${y(k.p[j + 1])}" z="${y(k.p[j + 2] - alt)}"/>`);
    for (let j = 0; j < k.t.length; j += 3) u.push(`<triangle v1="${k.t[j]}" v2="${k.t[j + 1]}" v3="${k.t[j + 2]}"/>`);
    x.push(`<object id="${i + 2}" name="${k.ad}" type="model" pid="1" pindex="${i}"><mesh><vertices>`, v.join(""), "</vertices><triangles>", u.join(""), "</triangles></mesh></object>");
  });
  const ana = parcalar.length + 2;
  x.push(`<object id="${ana}" name="Lulu" type="model"><components>`, ...parcalar.map((_, i) => `<component objectid="${i + 2}"/>`), `</components></object></resources><build><item objectid="${ana}"/></build></model>`);
  return zip([
    ["[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'],
    ["_rels/.rels", '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'],
    ["3D/3dmodel.model", x.join("")],
  ]);
}
