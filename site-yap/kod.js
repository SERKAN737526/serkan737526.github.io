// Site Yap yardımcıları: stil dosyasını okunur yazma, kodu renklendirme, ZIP oluşturma ve okuma.
(function (SY) {
  "use strict";

  // Metni, parantez ve tırnak dışındaki ayraçlardan böler.
  function bol(t, ayrac) {
    var l = [], d = 0, q = "", b = 0;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === q) q = ""; }
      else if (c === '"' || c === "'") q = c;
      else if (c === "(") d++;
      else if (c === ")") d--;
      else if (c === ayrac && !d) { l.push(t.slice(b, i)); b = i + 1; }
    }
    l.push(t.slice(b));
    return l.map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function kurallar(t) {
    var l = [], i = 0;
    while (i < t.length) {
      var a = t.indexOf("{", i);
      if (a < 0) break;
      var d = 1, j = a + 1;
      while (j < t.length && d) { if (t[j] === "{") d++; else if (t[j] === "}") d--; j++; }
      var ad = t.slice(i, a).trim(), ic = t.slice(a + 1, j - 1);
      l.push(/^@(media|keyframes)/.test(ad) ? { ad: ad, alt: kurallar(ic) } : { ad: ad, ozellik: bol(ic, ";") });
      i = j;
    }
    return l;
  }
  function kullaniliyor(secici, belge) {
    var s = secici.replace(/::?(before|after|hover|focus-visible)|\[hidden\]/g, "").trim();
    if (!s || /^(\*|html|body|:root(\[data-ters\])?|\.buyuk( img)?|from|to|\d+%)$/.test(s)) return true;
    try { return !!belge.querySelector(s); } catch (e) { return true; }
  }
  function guzel(d) {
    var i = d.indexOf(":"), ad = d.slice(0, i).trim(), v = d.slice(i + 1).trim();
    if (v.indexOf("url(") < 0) v = v.replace(/,(?=\S)/g, ", ").replace(/(^|[\s,(-])\.(\d)/g, "$10.$2").replace(/!important/, " !important").replace(/(\d)\/(?=[\d.v])/g, "$1 / ").replace(/([%x])\/(?=\d)/g, "$1 / ").replace(/  +/g, " ");
    return ad + ": " + v + ";";
  }
  function yazdir(l, bosluk, belge) {
    return l.map(function (k) {
      if (k.alt) {
        var ic = yazdir(k.alt, bosluk + "  ", /^@keyframes/.test(k.ad) ? null : belge);
        return ic && bosluk + k.ad.replace(/^@media\(/, "@media (").replace(/:(?=\S)/g, ": ") + " {\n" + ic + "\n" + bosluk + "}";
      }
      var s = bol(k.ad, ",");
      if (belge) s = s.filter(function (x) { return kullaniliyor(x, belge); });
      if (!s.length || !k.ozellik.length) return "";
      return bosluk + s.map(function (x) { return x.replace(/\s*([>+])\s*/g, " $1 "); }).join(",\n" + bosluk) + " {\n" + k.ozellik.map(function (o) { return bosluk + "  " + guzel(o); }).join("\n") + "\n" + bosluk + "}";
    }).filter(Boolean).join("\n\n");
  }
  // [[başlık, kurallar]] listesini, yalnızca sayfada kullanılan kurallarla düzgün bir stil dosyasına çevirir.
  SY.stilYaz = function (parcalar, belge) {
    return parcalar.map(function (p) {
      var g = yazdir(kurallar(p[1]), "", belge);
      return g && "/* " + p[0] + " */\n\n" + g;
    }).filter(Boolean).join("\n\n\n") + "\n";
  };

  // Kodu satır satır renklendirir. Yalnızca metin düğümü kullanır; kod hiçbir zaman çalışmaz.
  var eskiSatir = {};
  SY.kodGoster = function (kutu, ad, kod) {
    var css = /\.css$/.test(ad), betik = /\.js$/.test(ad), once = eskiSatir[ad], simdi = {};
    var parca = document.createDocumentFragment();
    function yaz(ust, sinif, t) {
      if (!t) return;
      if (!sinif) { ust.appendChild(document.createTextNode(t)); return; }
      var e = document.createElement("span"); e.className = sinif; e.textContent = t; ust.appendChild(e);
    }
    kod.replace(/\n$/, "").split("\n").forEach(function (s) {
      var d = document.createElement("div"), m;
      simdi[s] = 1;
      if (once && s.trim() && !once[s]) d.className = "yeni";
      if (css) {
        if (/^\s*\/\*/.test(s)) yaz(d, "k-not", s);
        else if ((m = s.match(/^(\s+)([\w-]+)(: )(.*);$/))) { yaz(d, "", m[1]); yaz(d, "k-oz", m[2]); yaz(d, "", m[3]); yaz(d, "k-deger", m[4]); yaz(d, "", ";"); }
        else yaz(d, "k-et", s);
      } else if (betik) {
        if (/^\s*\/\//.test(s)) yaz(d, "k-not", s);
        else s.split(/("[^"]*"|\b(?:const|let|function|return|if|else|try|catch|async|await|new)\b)/).forEach(function (t, i) { yaz(d, i % 2 ? (t[0] === '"' ? "k-deger" : "k-et") : "", t); });
      } else {
        var r = /(<!--.*?-->)|(<!?\/?[a-z][a-z0-9]*|\/?>)|(\s[a-z-]+)(?==")|("[^"]*")/gi, son = 0;
        while ((m = r.exec(s))) {
          yaz(d, "", s.slice(son, m.index));
          yaz(d, m[1] ? "k-not" : m[2] ? "k-et" : m[3] ? "k-oz" : "k-deger", m[0]);
          son = m.index + m[0].length;
        }
        yaz(d, "", s.slice(son));
      }
      if (!s) d.appendChild(document.createElement("br"));
      parca.appendChild(d);
    });
    eskiSatir[ad] = simdi;
    kutu.textContent = "";
    kutu.appendChild(parca);
  };

  /* ZIP: dosyalar sıkıştırılmadan paketlenir (fotoğraf ve yazı tipi zaten sıkışıktır). */
  var TABLO = [];
  for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; TABLO[n] = c >>> 0; }
  function crc(v) { var c = 0xFFFFFFFF; for (var i = 0; i < v.length; i++) c = TABLO[(c ^ v[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

  SY.bayt = function (b64) { var s = atob(b64), v = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) v[i] = s.charCodeAt(i); return v; };

  // dosyalar: [{ad, veri: metin ya da Uint8Array}]
  SY.zipYap = function (dosyalar) {
    var kod = new TextEncoder(), govde = [], dizin = [], yer = 0, z = new Date();
    var saat = z.getHours() << 11 | z.getMinutes() << 5 | z.getSeconds() >> 1, gun = (z.getFullYear() - 1980) << 9 | (z.getMonth() + 1) << 5 | z.getDate();
    dosyalar.forEach(function (f) {
      var ad = kod.encode(f.ad), veri = typeof f.veri === "string" ? kod.encode(f.veri) : f.veri, ozet = crc(veri);
      var b = new DataView(new ArrayBuffer(30)), d = new DataView(new ArrayBuffer(46));
      b.setUint32(0, 0x04034b50, true); d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true);
      [[b, 4], [d, 6]].forEach(function (x) {
        var v = x[0], o = x[1];
        v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 6, saat, true); v.setUint16(o + 8, gun, true);
        v.setUint32(o + 10, ozet, true); v.setUint32(o + 14, veri.length, true); v.setUint32(o + 18, veri.length, true); v.setUint16(o + 22, ad.length, true);
      });
      d.setUint32(42, yer, true);
      govde.push(b.buffer, ad, veri); dizin.push(d.buffer, ad);
      yer += 30 + ad.length + veri.length;
    });
    var boy = dizin.reduce(function (t, x) { return t + x.byteLength; }, 0), s = new DataView(new ArrayBuffer(22));
    s.setUint32(0, 0x06054b50, true); s.setUint16(8, dosyalar.length, true); s.setUint16(10, dosyalar.length, true); s.setUint32(12, boy, true); s.setUint32(16, yer, true);
    return new Blob(govde.concat(dizin, [s.buffer]), { type: "application/zip" });
  };

  // ZIP içindeki istenen dosyaları okur: {ad: Uint8Array}
  SY.zipOku = function (tampon, istenir) {
    var v = new DataView(tampon), i = tampon.byteLength - 22, cikti = {}, isler = [];
    while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--;
    if (i < 0) return Promise.reject(new Error("zip değil"));
    var adet = v.getUint16(i + 10, true), p = v.getUint32(i + 16, true);
    for (var n = 0; n < adet; n++) {
      var yontem = v.getUint16(p + 10, true), boy = v.getUint32(p + 20, true), acik = v.getUint32(p + 24, true), al = v.getUint16(p + 28, true), yer = v.getUint32(p + 42, true);
      var ad = new TextDecoder().decode(new Uint8Array(tampon, p + 46, al));
      p += 46 + al + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (!istenir(ad) || acik > 2e7) continue;
      var bas = yer + 30 + v.getUint16(yer + 26, true) + v.getUint16(yer + 28, true);
      (function (ad, veri, yontem) {
        if (yontem === 0) { cikti[ad] = veri; return; }
        isler.push(new Response(new Blob([veri]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer().then(function (a) { cikti[ad] = new Uint8Array(a); }));
      })(ad, new Uint8Array(tampon, bas, boy), yontem);
    }
    return Promise.all(isler).then(function () { return cikti; });
  };
})(window.SY);
