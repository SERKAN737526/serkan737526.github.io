// Site Yap: formdan tek dosyalık bir web sayfası üretir. Hiçbir veri sunucuya gönderilmez.
(function () {
  "use strict";
  var ANAHTAR = "site-yap-taslak-v1";

  var SABLON = {
    kisisel: { tema: "gece", duzen: "yan", yazi: "sade", ad: "Kişisel", not: "Özgeçmiş, portfolyo", e: { baslik: "Adın Soyadın", alt: "Unvanın ya da işin", liste: "Deneyim ya da projeler", s: ["Ad", "Açıklama"] },
      v: { baslik: "Ayşe Yılmaz", alt: "Grafik tasarımcı", hakkinda: "Markalara sade ve akılda kalan tasarımlar hazırlıyorum.", listeAd: "Çalışmalarım", liste: "Kafe logosu | Mahalle kafesi için kimlik tasarımı\nKonser afişi | Üniversite şenliği için afiş dizisi\nKitap kapağı | Bir öykü derlemesi için kapak" } },
    isletme: { tema: "kagit", duzen: "kapak", yazi: "sade", ad: "İşletme", not: "Dükkân, hizmet", e: { baslik: "İşletme adı", alt: "Ne yapıyorsun?", liste: "Ürünler, hizmetler ve fiyatlar", s: ["Ad", "Açıklama", "Fiyat"] },
      v: { baslik: "Köşe Fırını", alt: "Her sabah taze ekmek", hakkinda: "Ekşi mayalı ekmek ve poğaçayı her sabah taş fırında pişiriyoruz. Erken gelen sıcağını alır.", listeAd: "Ürünlerimiz", liste: "Ekşi mayalı ekmek | Günlük, katkısız | 90 TL\nZeytinli poğaça | Sabah fırından | 35 TL\nTahinli çörek | Hafta sonu çıkar | 60 TL" } },
    baglanti: { tema: "gunbatimi", duzen: "orta", yazi: "sade", ad: "Bağlantılar", not: "Tüm hesapların tek yerde", e: { baslik: "Adın ya da takma adın", alt: "Bir cümleyle sen", liste: "Ek notlar", s: ["Ad", "Açıklama"] },
      v: { baslik: "@deniz", alt: "Müzik yapıyorum, gezdiğim yerleri paylaşıyorum", hakkinda: "", listeAd: "", liste: "", baglanti: "YouTube | https://youtube.com/\nInstagram | https://instagram.com/" } },
    davet: { tema: "gul", duzen: "orta", yazi: "klasik", ad: "Davet", not: "Düğün, etkinlik", e: { baslik: "Etkinliğin adı", alt: "Tarih ve yer", liste: "Program", s: ["Saat", "Ne olacak"] },
      v: { baslik: "Elif & Mert", alt: "14 Haziran, saat 18.00 · Bahçe Salonu", hakkinda: "Mutlu günümüzde sizi de aramızda görmek isteriz.", listeAd: "Program", liste: "18.00 | Karşılama\n19.00 | Nikâh\n20.00 | Yemek ve eğlence" } }
  };
  // zemin, kart, yazı, soluk, vurgu, vurgu 2, vurgu üstü yazı
  var TEMA = {
    gece: ["#0f1117", "#1a1e29", "#eef0f6", "#a3abbd", "#f5b83d", "#4fd1c5", "#15120a"],
    kagit: ["#f7f3ea", "#ffffff", "#24211c", "#6b655b", "#b4532a", "#d9962f", "#ffffff"],
    okyanus: ["#061a2b", "#0d2a42", "#eaf6ff", "#9bbdd6", "#38bdf8", "#34d399", "#042033"],
    orman: ["#0f1c15", "#182b21", "#eef6ee", "#a7c0ae", "#8fd16a", "#e8c468", "#10210f"],
    gunbatimi: ["#1f0f24", "#331a3a", "#fff1f5", "#d5b3c8", "#ff7a59", "#ffc15e", "#2a0f10"],
    gul: ["#fff5f7", "#ffffff", "#3a1f2b", "#86606f", "#c2255c", "#9c36b5", "#ffffff"],
    beyaz: ["#ffffff", "#f1f1ef", "#111111", "#5c5c5c", "#111111", "#767676", "#ffffff"],
    nane: ["#dcefe5", "#f4fbf7", "#12332a", "#456258", "#0b6b4f", "#12332a", "#ffffff"],
    limon: ["#ffe14a", "#fff0a0", "#1c1a05", "#564f12", "#1c1a05", "#c92a2a", "#ffe14a"],
    gok: ["#dfeaff", "#ffffff", "#10204a", "#4a5a84", "#1f4fe0", "#10204a", "#ffffff"]
  };
  var SISTEM = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', YUMUSAK = '"Trebuchet MS","Segoe UI",Verdana,sans-serif';
  // gövde, başlık, sayfaya gömülecek yazı tipi (ikisi de SIL Open Font License)
  var YAZI = {
    sade: ["Inter," + SISTEM, "Inter," + SISTEM, { ad: "Inter", kalin: "100 900", dosya: ["inter-latin-wght-normal", "inter-latin-ext-wght-normal"] }],
    klasik: [SISTEM, '"Playfair Display",Georgia,serif', { ad: "Playfair Display", kalin: "700", dosya: ["playfair-display-latin-700-normal", "playfair-display-latin-ext-700-normal"] }],
    yumusak: [YUMUSAK, YUMUSAK, null]
  };
  var ARALIK = ["U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212", "U+0100-0130,U+0132-0151,U+0154-02AF,U+1E00-1EFF,U+20A0-20AB,U+20AD-20C0"];
  var yaziCss = { yumusak: "" };
  // Yazı tipini dosyanın içine gömer; yayınlanan sayfa başka hiçbir yere bağlanmaz.
  function yaziYukle(k) {
    if (k in yaziCss) return Promise.resolve();
    var f = YAZI[k][2];
    return Promise.all(f.dosya.map(function (d) {
      return fetch("../assets/fonts/" + d + ".woff2").then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) {
        return new Promise(function (tamam, hata) { var o = new FileReader(); o.onload = function () { tamam(o.result.split(",")[1]); }; o.onerror = hata; o.readAsDataURL(b); });
      });
    })).then(function (l) {
      yaziCss[k] = "/* " + f.ad + ": SIL Open Font License 1.1, openfontlicense.org */" + l.map(function (v, i) {
        return '@font-face{font-family:"' + f.ad + '";font-weight:' + f.kalin + ";src:url(data:font/woff2;base64," + v + ') format("woff2");unicode-range:' + ARALIK[i] + "}";
      }).join("");
    }).catch(function () {});   // olmazsa cihazın kendi yazı tipi kullanılır
  }
  function yaziAdi() { var k = deger("yazi"); return Object.prototype.hasOwnProperty.call(YAZI, k) ? k : "sade"; }

  function parlaklik(h) {
    var c = [1, 3, 5].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  }
  function zitlik(a, b) { a = parlaklik(a); b = parlaklik(b); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }

  var CIZIM = {
    tel: "M6 3h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 4 5a2 2 0 0 1 2-2z",
    mesaj: "M4 20l1.4-4.2A8 8 0 1 1 8.500 19z",
    posta: "M3 6h18v13H3zM3 7l9 7 9-7",
    yer: "M12 21s7-6.200 7-11a7 7 0 1 0-14 0c0 4.800 7 11 7 11zM12 7.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5",
    bag: "M7 17L17 7M9 7h8v8"
  };
  function simge(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + CIZIM[k] + '"/></svg>'; }

  var form = document.getElementById("form");
  var iframe = document.getElementById("onizleme");
  var durum = document.getElementById("durum");
  var ALANLAR = ["duzen", "adres", "saat", "yazi", "baslik", "alt", "hakkinda", "listeAd", "liste", "eposta", "tel", "baglanti", "imza"];
  var s = { sablon: "kisisel", tema: "gece", renk: "", foto: "", galeri: [] };
  var RENK = /^#[0-9a-f]{6}$/i;
  var GALERI_EN_COK = 6;
  var RESIM = /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/;

  function kacir(t) { return String(t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function deger(ad) { var a = form.elements[ad]; return a.type === "checkbox" ? a.checked : a.value.trim(); }
  function yaz(ad, v) { var a = form.elements[ad]; if (a.type === "checkbox") a.checked = !!v; else a.value = v || ""; }
  // "Ad | açıklama | fiyat" satırlarını n parçaya ayırır; fazlası son parçada kalır.
  function satirlar(t, n) {
    n = n || 2;
    return t.split("\n").map(function (x) {
      var p = x.split("|"), l = p.slice(0, n - 1);
      l.push(p.slice(n - 1).join("|"));
      while (l.length < n) l.push("");
      return l.map(function (y) { return y.trim(); });
    }).filter(function (x) { return x.join(""); });
  }
  // Yalnızca web adresi kabul edilir; "javascript:" gibi adresler sayfaya giremez.
  function adres(u) {
    u = u.trim();
    if (!u) return "";
    if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = "https://" + u;
    return /^https?:\/\//i.test(u) ? u : "";
  }

  var KOK = "*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}" +
    "body{margin:0;background:var(--z);color:var(--y);font:17px/1.65 var(--g);overflow-wrap:anywhere}" +
    "h1,h2{font-family:var(--b);font-weight:700;line-height:1.08;text-wrap:balance;margin:0}h1{font-size:clamp(2.5rem,8vw,4.6rem);letter-spacing:-.025em}h2{font-size:clamp(1.5rem,4vw,2.1rem);letter-spacing:-.015em;margin-bottom:22px}" +
    "p{margin:0}a{color:inherit}a:focus-visible{outline:3px solid var(--vt);outline-offset:3px}" +
    "svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}" +
    ".ic,main{max-width:var(--en);margin:0 auto;padding:0 24px}.ic{padding-top:72px;padding-bottom:56px;display:grid;gap:28px}" +
    ".alt{font-size:clamp(1.1rem,2.6vw,1.35rem);line-height:1.45;color:var(--s);margin-top:14px;text-wrap:balance}" +
    ".foto,.mono{width:168px;height:168px;border-radius:50%;object-fit:cover;display:block}.mono{display:grid;place-items:center;background:var(--v);color:var(--vy);font:700 3.6rem/1 var(--b)}" +
    ".dugmeler{display:flex;flex-wrap:wrap;gap:10px}.dugmeler a{display:inline-flex;align-items:center;gap:9px;min-height:48px;padding:10px 20px;border-radius:12px;font-weight:600;line-height:1.3;text-decoration:none;border:1.5px solid color-mix(in srgb,currentColor 32%,transparent);transition:background .2s,color .2s,border-color .2s}" +
    ".dugmeler a:first-child,.dugmeler a:hover{background:var(--v);color:var(--vy);border-color:var(--v)}.dugmeler a:first-child:hover{background:var(--y);color:var(--z);border-color:var(--y)}" +
    "section{padding:44px 0}.metin{white-space:pre-line;font-size:1.13rem;max-width:62ch}ul{list-style:none;margin:0;padding:0}li b{font-family:var(--b);font-weight:700}li span{color:var(--s)}" +
    ".galeri{display:grid;gap:12px;grid-template-columns:repeat(var(--n),1fr)}.galeri img{display:block;width:100%;height:100%;aspect-ratio:4/3;object-fit:cover;border-radius:14px}.g1 img{aspect-ratio:16/9}.g5 img:first-child{grid-column:span 2;aspect-ratio:auto}" +
    ".bilgi{display:grid;gap:44px;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))}.saatler p{display:flex;justify-content:space-between;gap:20px;padding:12px 0;border-top:1px solid var(--c)}.saatler span{color:var(--s);text-align:right;font-variant-numeric:tabular-nums}.yer{font-size:1.13rem}.yer a{display:inline-flex;gap:8px;align-items:center;margin-top:12px;font-weight:600;color:var(--vt)}" +
    "footer{padding:36px 24px 44px;text-align:center;color:var(--s);font-size:.88rem}" +
    // düzenler
    ".d-orta .ic{justify-items:center;text-align:center}.d-orta .dugmeler{justify-content:center}" +
    ".d-yan .gorselli{grid-template-columns:auto 1fr;gap:28px 40px;align-items:center}.d-yan .gorselli .dugmeler{grid-column:1/-1}" +
    ".d-kapak header{background:var(--v);color:var(--vy)}.d-kapak .alt{color:inherit}.d-kapak .dugmeler a:first-child{background:var(--vy);color:var(--v);border-color:var(--vy)}.d-kapak .dugmeler a:hover{background:var(--vy);color:var(--v);border-color:var(--vy)}.d-kapak .mono{background:var(--vy);color:var(--v)}.d-kapak main{padding-top:20px}" +
    "@media(max-width:640px){.ic{padding-top:48px;padding-bottom:36px}section{padding:32px 0}.galeri{grid-template-columns:repeat(2,1fr)}.g1{grid-template-columns:1fr}.g3 img:first-child{grid-column:span 2;aspect-ratio:16/9}.g5 img:first-child{aspect-ratio:16/9}.d-yan .gorselli{grid-template-columns:1fr}.foto,.mono{width:128px;height:128px}.mono{font-size:2.8rem}}";
  var OZEL = {
    // Özgeçmiş: büyük giriş yazısı, ince çizgili iş listesi
    kisisel: ".metin{font-size:clamp(1.25rem,3.2vw,1.7rem);line-height:1.45;max-width:34ch;font-family:var(--b);font-weight:500}li{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:6px 28px;align-items:baseline;padding:22px 0;border-top:1px solid var(--c)}li:last-child{border-bottom:1px solid var(--c)}li b{font-size:clamp(1.25rem,3vw,1.6rem);line-height:1.25}.d-orta .metin,.d-orta h2{margin-left:auto;margin-right:auto;text-align:center}@media(max-width:640px){li{grid-template-columns:1fr}}@media(min-width:641px){.d-kapak .gorselli{grid-template-columns:1fr auto;grid-template-rows:1fr auto;gap:28px 48px}.d-kapak .foto{grid-column:2;grid-row:1/3;width:320px;height:320px;border-radius:20px}.d-kapak .gorselli>div:not(.mono){align-self:end;grid-column:1}.d-kapak .gorselli .dugmeler{align-self:start}}@media(max-width:640px){.d-kapak .foto{width:100%;height:auto;aspect-ratio:4/3;border-radius:16px}}",
    // Dükkân: tente ve noktalı fiyat listesi
    isletme: ".tente{height:46px;background:repeating-linear-gradient(90deg,var(--v) 0 32px,var(--k) 32px 64px);-webkit-mask:radial-gradient(circle at 16px 30px,#000 15.5px,transparent 16px) 0 0/32px 100% repeat-x,linear-gradient(#000,#000) 0 0/100% 30px no-repeat;mask:radial-gradient(circle at 16px 30px,#000 15.5px,transparent 16px) 0 0/32px 100% repeat-x,linear-gradient(#000,#000) 0 0/100% 30px no-repeat}.d-kapak .tente{background:repeating-linear-gradient(90deg,var(--k) 0 32px,var(--v2) 32px 64px)}.foto{border-radius:20px}ul{display:grid;gap:22px 56px;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr))}li .ust{display:flex;align-items:baseline;gap:10px}li b{font-size:1.2rem}@media(min-width:641px){.d-kapak .gorselli{grid-template-columns:1fr auto;grid-template-rows:1fr auto;gap:28px 48px}.d-kapak .foto{grid-column:2;grid-row:1/3;width:320px;height:320px;border-radius:20px}.d-kapak .gorselli>div:not(.mono){align-self:end;grid-column:1}.d-kapak .gorselli .dugmeler{align-self:start}}@media(max-width:640px){.d-kapak .foto{width:100%;height:auto;aspect-ratio:4/3;border-radius:16px}}li .ust i{flex:1;min-width:16px;border-bottom:2px dotted var(--s);opacity:.55}li .ust em{font-style:normal;font-weight:700;color:var(--vt);white-space:nowrap}",
    // Bağlantılar: telefonda baş parmakla basılacak geniş satırlar
    baglanti: "h1{font-size:clamp(2rem,8vw,2.9rem)}.ic{padding-bottom:24px}.dugmeler,.d-yan .gorselli .dugmeler{flex-direction:column;width:100%}.dugmeler a{min-height:62px;padding:12px 20px;border-radius:16px;background:var(--k);color:var(--y);border-color:transparent;font-size:1.05rem}.dugmeler svg{order:2;margin-left:auto}.foto,.mono{width:128px;height:128px}.mono{font-size:2.8rem}li{padding:16px 0;border-top:1px solid var(--c)}li b{display:block}@media(max-width:640px){.d-yan .gorselli{grid-template-columns:auto 1fr;gap:24px 20px}.d-yan .foto,.d-yan .mono{width:88px;height:88px}.d-yan .mono{font-size:2rem}}",
    // Davetiye: çift çerçeveli kart ve saatli program
    davet: "body{padding:16px}.sayfa{max-width:680px;margin:20px auto;background:var(--k);border:1px solid var(--v);padding:9px}.kart{border:1px solid var(--v)}.kart>*{text-align:center}h1{font-size:clamp(2.6rem,11vw,4.8rem)}h1 i{font-style:normal;color:var(--vt)}.d-kapak h1 i{color:inherit}.d-orta .ic:after{content:'';width:9px;height:9px;background:var(--v);transform:rotate(45deg);box-shadow:-22px 22px 0 -2px var(--v),22px -22px 0 -2px var(--v)}.ic{justify-items:center;padding-bottom:36px}.dugmeler{justify-content:center}.metin{margin:0 auto;max-width:44ch}section{padding:28px 0}li{display:grid;grid-template-columns:1fr 1fr;gap:28px;padding:11px 0;align-items:baseline}li b{text-align:right;font-size:1.2rem;color:var(--vt);font-variant-numeric:lining-nums tabular-nums}li span{text-align:left;color:var(--y)}.d-yan .ic,.d-yan .gorselli{justify-items:start;text-align:left}.d-yan .kart>*{text-align:left}.d-yan .dugmeler{justify-content:flex-start}.d-yan .metin{margin:0}.d-yan li{grid-template-columns:auto 1fr}.d-yan .gorselli .foto{width:120px;height:120px}footer{padding:10px 20px 26px}"
  };
  var EN = { kisisel: "920px", isletme: "1000px", baglanti: "520px", davet: "620px" };
  var SON = "header,main{animation:gel .6s ease both}@keyframes gel{from{opacity:0;transform:translateY(10px)}}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}@media print{body{animation:none}}";

  function basHarf(t) { var m = t.match(/[\p{L}\p{N}]/u); return m ? m[0].toLocaleUpperCase("tr") : "•"; }

  function sayfaUret() {
    var t = TEMA[s.tema].slice(), yk = yaziAdi(), y = YAZI[yk];
    if (s.renk) { t[4] = s.renk; t[6] = zitlik(s.renk, "#ffffff") >= zitlik(s.renk, "#111111") ? "#ffffff" : "#111111"; }
    // Vurgu rengi zeminde okunmuyorsa yazılarda ana yazı rengi kullanılır.
    var vt = Math.min(zitlik(t[4], t[0]), zitlik(t[4], t[1])) >= 4 ? t[4] : t[2];
    var baslik = deger("baslik") || "Sayfam", alt = deger("alt"), hakkinda = deger("hakkinda");
    var liste = satirlar(deger("liste"), 3), listeAd = deger("listeAd");
    var yer = deger("adres"), saatler = satirlar(deger("saat"));
    var duzen = ["kapak", "yan"].indexOf(deger("duzen")) >= 0 ? deger("duzen") : "orta";
    var harita = yer && "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(yer);
    var dugmeler = [], tel = deger("tel").replace(/\D/g, ""), eposta = deger("eposta");
    if (tel) { dugmeler.push(["Ara", "tel:+" + tel, "tel"]); dugmeler.push(["WhatsApp", "https://wa.me/" + tel, "mesaj"]); }
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta)) dugmeler.push(["E-posta gönder", "mailto:" + eposta, "posta"]);
    satirlar(deger("baglanti")).forEach(function (x) { var u = adres(x[1] || x[0]); if (u) dugmeler.push([x[1] && x[0] ? x[0] : u.replace(/^https?:\/\//i, ""), u, "bag"]); });
    if (yer) dugmeler.push(["Yol tarifi", harita, "yer"]);
    function bag(d, ic) { return '<a href="' + kacir(d[1]) + '"' + (/^http/.test(d[1]) ? ' target="_blank" rel="noopener"' : "") + ">" + ic + "</a>"; }

    var css = (yaziCss[yk] || "") + ":root{--z:" + t[0] + ";--k:" + t[1] + ";--y:" + t[2] + ";--s:" + t[3] + ";--v:" + t[4] + ";--v2:" + t[5] + ";--vy:" + t[6] + ";--vt:" + vt +
      ";--c:color-mix(in srgb,var(--y) 18%,transparent);--g:" + y[0] + ";--b:" + y[1] + ";--en:" + EN[s.sablon] + "}" + KOK + OZEL[s.sablon] + SON;
    var harf = basHarf(baslik), mono = !s.foto && (s.sablon === "kisisel" && duzen !== "kapak" || s.sablon === "baglanti");
    var ikon = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="' + t[4] + '"/><text x="32" y="45" font-family="Arial,sans-serif" font-size="38" font-weight="700" text-anchor="middle" fill="' + t[6] + '">' + harf + "</text></svg>");

    var h = '<!doctype html>\n<html lang="tr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">\n" +
      "<title>" + kacir(baslik) + "</title>\n" + (alt ? '<meta name="description" content="' + kacir(alt) + '">\n<meta property="og:description" content="' + kacir(alt) + '">\n' : "") +
      '<meta property="og:title" content="' + kacir(baslik) + '">\n<meta property="og:type" content="website">\n<meta name="theme-color" content="' + t[duzen === "kapak" ? 4 : 0] + '">\n' +
      '<link rel="icon" href="' + ikon + '">\n' +
      "<style>" + css + '</style>\n</head>\n<body class="d-' + duzen + '">\n<div class="sayfa"><div class="kart">\n<header>\n' +
      (s.sablon === "isletme" ? '<div class="tente"></div>\n' : "") + '<div class="ic' + (s.foto || mono ? " gorselli" : "") + '">\n';
    if (s.foto) h += '<img class="foto" src="' + s.foto + '" alt="' + kacir(baslik) + '">\n';
    else if (mono) h += '<div class="mono" aria-hidden="true">' + harf + "</div>\n";
    h += "<div><h1>" + (s.sablon === "davet" ? kacir(baslik).replace(/&amp;/g, "<i>&amp;</i>") : kacir(baslik)) + "</h1>" + (alt ? '<p class="alt">' + kacir(alt) + "</p>" : "") + "</div>\n";
    if (dugmeler.length) h += '<nav class="dugmeler" aria-label="Bağlantılar">\n' + dugmeler.map(function (d) { return bag(d, simge(d[2]) + kacir(d[0])); }).join("\n") + "\n</nav>\n";
    h += "</div>\n</header>\n<main>\n";
    if (hakkinda) h += '<section>\n<p class="metin">' + kacir(hakkinda) + "</p>\n</section>\n";
    if (liste.length) h += "<section>\n" + (listeAd ? "<h2>" + kacir(listeAd) + "</h2>\n" : "") + "<ul>\n" + liste.map(function (x) {
      if (s.sablon === "isletme") return '<li><div class="ust"><b>' + kacir(x[0]) + "</b>" + (x[2] ? "<i></i><em>" + kacir(x[2]) + "</em>" : "") + "</div>" + (x[1] ? "<span>" + kacir(x[1]) + "</span>" : "") + "</li>";
      return "<li><b>" + kacir(x[0]) + "</b><span>" + kacir([x[1], x[2]].filter(Boolean).join(" · ")) + "</span></li>";
    }).join("\n") + "\n</ul>\n</section>\n";
    var n = s.galeri.length;
    if (n) h += '<section>\n<div class="galeri g' + n + '" style="--n:' + (n < 3 ? n : n === 4 ? 2 : 3) + '">\n' + s.galeri.map(function (g, i) {
      return '<img src="' + g + '" alt="' + kacir(baslik) + " fotoğraf " + (i + 1) + '" loading="lazy">';
    }).join("\n") + "\n</div>\n</section>\n";
    if (saatler.length || yer) h += '<section class="bilgi">\n' + (saatler.length ? '<div class="saatler">\n<h2>Çalışma saatleri</h2>\n' + saatler.map(function (x) {
      return "<p><b>" + kacir(x[0]) + "</b><span>" + kacir(x[1]) + "</span></p>";
    }).join("\n") + "\n</div>\n" : "") + (yer ? '<div class="yer">\n<h2>Neredeyiz?</h2>\n<p>' + kacir(yer) + "</p>\n" + bag(["", harita], simge("yer") + "Haritada aç") + "\n</div>\n" : "") + "</section>\n";
    h += "</main>\n";
    // Sayfa sonradan bu araçta açılıp düzenlenebilsin diye yazılar veri bloğu olarak eklenir (çalışan kod değildir).
    var veri = { sablon: s.sablon, tema: s.tema, renk: s.renk, a: {} };
    ALANLAR.forEach(function (ad) { veri.a[ad] = deger(ad); });
    h += '<script type="application/json" id="site-yap">' + JSON.stringify(veri).replace(/</g, "\\u003c") + "</scr" + "ipt>\n";
    if (deger("imza")) h += '<footer><a href="https://serkan737526.github.io/site-yap/">Site Yap</a> ile yapıldı</footer>\n';
    return h + "</div></div>\n</body>\n</html>\n";
  }

  // Sayfa yerinde güncellenir: yazarken önizleme başa sarmaz ve yanıp sönmez.
  var yuklendi = false;
  iframe.addEventListener("load", function () { yuklendi = !!(iframe.contentDocument && iframe.contentDocument.getElementById("site-yap")); });
  function onizle() {
    var html = sayfaUret().replace("</style>", "header,main{animation:none!important}html{scroll-behavior:auto!important}a{pointer-events:none}</style>");
    var d = iframe.contentDocument;
    if (!yuklendi || !d || !d.body) { iframe.srcdoc = html; return; }
    var yeni = new DOMParser().parseFromString(html, "text/html"), st = d.querySelector("style"), ys = yeni.querySelector("style").textContent;
    var yerim = d.documentElement.scrollTop;
    if (st.textContent !== ys) st.textContent = ys;
    d.body.className = yeni.body.className;
    d.body.innerHTML = yeni.body.innerHTML;
    d.documentElement.scrollTop = yerim;
  }

  var bekleyen = 0;
  function ciz() {
    clearTimeout(bekleyen);
    bekleyen = setTimeout(function () {
      onizle();
      var d = { sablon: s.sablon, tema: s.tema, renk: s.renk, foto: s.foto, galeri: s.galeri, a: {} };
      ALANLAR.forEach(function (ad) { d.a[ad] = deger(ad); });
      try { localStorage.setItem(ANAHTAR, JSON.stringify(d)); }
      catch (e) { durum.textContent = "Fotoğraflar taslağa sığmadı; sayfayı kapatmadan index.html indir."; }
    }, 180);
    var k = yaziAdi();
    if (!(k in yaziCss)) yaziYukle(k).then(function () { if (yaziCss[k]) ciz(); });
  }

  // Satır düzenleyici: "Ad | açıklama" metni gizli alanda durur, kullanıcı ayrı kutular görür.
  var KUTU = {
    // Fiyat yazılmışsa başka şablona geçince de kutusu kalır.
    liste: function () { var e = SABLON[s.sablon].e.s; return e.length < 3 && satirlar(deger("liste"), 3).some(function (x) { return x[2]; }) ? e.concat("Fiyat") : e; },
    saat: function () { return ["Gün", "Saat"]; },
    baglanti: function () { return ["Ad (ör. Instagram)", "Adres"]; }
  };
  function satirKutulari(ad) {
    var kap = document.getElementById("satir-" + ad), basliklar = KUTU[ad]();
    function topla() {
      yaz(ad, Array.prototype.map.call(kap.querySelectorAll(".sy-satirim"), function (r) {
        return Array.prototype.map.call(r.querySelectorAll("input"), function (i, n, l) { return n < l.length - 1 ? i.value.replace(/\|/g, "/") : i.value; }).join(" | ").replace(/[\s|]+$/, "");
      }).filter(Boolean).join("\n"));
      if (ad === "baglanti") kap.querySelectorAll(".sy-satirim").forEach(function (r) {
        var i = r.querySelectorAll("input")[1]; i.setAttribute("aria-invalid", String(!!i.value.trim() && !adres(i.value)));
      });
    }
    function dugme(yazi, etiket, is) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = yazi; b.title = etiket; b.setAttribute("aria-label", etiket);
      b.addEventListener("click", function () { is(); topla(); ciz(); });
      return b;
    }
    function ekle(v) {
      var r = document.createElement("div"); r.className = "sy-satirim";
      basliklar.forEach(function (e, n) {
        var i = document.createElement("input");
        i.placeholder = e; i.setAttribute("aria-label", e); i.maxLength = 200; i.value = v[n] || "";
        if (e === "Fiyat") i.className = "sy-fiyat";
        i.addEventListener("input", topla);
        r.appendChild(i);
      });
      r.appendChild(dugme("↑", "Yukarı taşı", function () { if (r.previousElementSibling) kap.insertBefore(r, r.previousElementSibling); }));
      r.appendChild(dugme("×", "Satırı sil", function () { r.remove(); }));
      kap.appendChild(r);
      return r;
    }
    kap.textContent = "";
    satirlar(deger(ad), basliklar.length).forEach(ekle);
    var art = document.querySelector('[data-ekle="' + ad + '"]');
    art.onclick = function () { ekle([]).querySelector("input").focus(); };
  }
  function kutulariKur() { Object.keys(KUTU).forEach(satirKutulari); }

  function isaretle() {
    document.querySelectorAll("[data-sablon]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.sablon === s.sablon)); });
    document.querySelectorAll("[data-tema]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.tema === s.tema)); });
    var e = SABLON[s.sablon].e;
    document.getElementById("e-baslik").textContent = e.baslik;
    document.getElementById("e-alt").textContent = e.alt;
    document.getElementById("e-liste").textContent = e.liste;
    document.getElementById("renk").value = s.renk || TEMA[s.tema][4];
    document.getElementById("foto-sil").hidden = !s.foto;
    var kutu = document.getElementById("galeri-liste");
    kutu.textContent = "";
    s.galeri.forEach(function (g, i) {
      var b = document.createElement("button");
      b.type = "button"; b.title = "Kaldır"; b.setAttribute("aria-label", (i + 1) + ". fotoğrafı kaldır");
      var r = document.createElement("img"); r.src = g; r.alt = ""; b.appendChild(r);
      b.addEventListener("click", function () { s.galeri.splice(i, 1); isaretle(); ciz(); });
      kutu.appendChild(b);
    });
  }

  // Örnek yazılar yalnızca kullanıcı bir şey yazmadıysa değişir.
  function sablonSec(ad) {
    var eski = SABLON[s.sablon].v, yeni = SABLON[ad].v;
    // Renk ve düzen de kullanıcı dokunmadıysa şablona uyar.
    if (s.tema === SABLON[s.sablon].tema && !s.renk) s.tema = SABLON[ad].tema;
    ["duzen", "yazi"].forEach(function (k) { if (deger(k) === SABLON[s.sablon][k]) yaz(k, SABLON[ad][k]); });
    s.sablon = ad;
    ["baslik", "alt", "hakkinda", "listeAd", "liste", "baglanti"].forEach(function (k) {
      if (!deger(k) || deger(k) === (eski[k] || "")) yaz(k, yeni[k]);
    });
    isaretle(); kutulariKur(); ciz();
  }

  Object.keys(SABLON).forEach(function (k) {
    var b = document.createElement("button");
    b.type = "button"; b.dataset.sablon = k; b.textContent = SABLON[k].ad;
    var n = document.createElement("small"); n.textContent = SABLON[k].not; b.appendChild(n);
    b.addEventListener("click", function () { sablonSec(k); });
    document.getElementById("sablonlar").appendChild(b);
  });
  var TEMA_AD = { gece: "Gece", kagit: "Kâğıt", okyanus: "Okyanus", orman: "Orman", gunbatimi: "Gün batımı", gul: "Gül", beyaz: "Siyah beyaz", nane: "Nane", limon: "Limon", gok: "Gökyüzü" };
  Object.keys(TEMA).forEach(function (k) {
    var b = document.createElement("button");
    b.type = "button"; b.dataset.tema = k; b.title = TEMA_AD[k]; b.setAttribute("aria-label", TEMA_AD[k]);
    b.style.background = "linear-gradient(135deg," + TEMA[k][0] + " 50%," + TEMA[k][4] + " 50%)";
    b.addEventListener("click", function () { s.tema = k; s.renk = ""; isaretle(); ciz(); });
    document.getElementById("temalar").appendChild(b);
  });

  function basla(taslak) {
    s = { sablon: "kisisel", tema: "gece", renk: "", foto: "", galeri: [] };
    form.reset();
    var v = SABLON.kisisel.v;
    Object.keys(v).forEach(function (k) { yaz(k, v[k]); });
    yaz("duzen", SABLON.kisisel.duzen);
    if (taslak && Object.prototype.hasOwnProperty.call(SABLON, taslak.sablon) && Object.prototype.hasOwnProperty.call(TEMA, taslak.tema)) {
      s.sablon = taslak.sablon; s.tema = taslak.tema;
      s.renk = RENK.test(taslak.renk) ? taslak.renk : "";
      s.foto = RESIM.test(taslak.foto) ? taslak.foto : "";
      s.galeri = (Array.isArray(taslak.galeri) ? taslak.galeri : []).filter(function (g) { return RESIM.test(g); }).slice(0, GALERI_EN_COK);
      ALANLAR.forEach(function (ad) { if (taslak.a && ad in taslak.a) yaz(ad, ad === "imza" ? taslak.a[ad] : String(taslak.a[ad])); });
      if (!deger("duzen")) yaz("duzen", "orta");
      if (!deger("yazi")) yaz("yazi", "sade");
    }
    isaretle(); kutulariKur(); ciz();
  }

  document.getElementById("renk").addEventListener("input", function (e) { s.renk = e.target.value; ciz(); });
  form.addEventListener("input", function (e) { if (e.target.type !== "file") ciz(); });
  form.addEventListener("submit", function (e) { e.preventDefault(); });

  // Küçültür; konum gibi gizli dosya bilgileri de silinir.
  function kucult(dosya, sinir) {
    return createImageBitmap(dosya).then(function (r) {
      var o = Math.min(1, sinir / Math.max(r.width, r.height));
      var c = document.createElement("canvas");
      c.width = Math.round(r.width * o); c.height = Math.round(r.height * o);
      var x = c.getContext("2d");
      x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);   // saydam alanlar siyah çıkmasın
      x.drawImage(r, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.82);
    });
  }
  var ACILAMADI = "Bu dosya açılamadı. JPG ya da PNG dene.";
  document.getElementById("foto").addEventListener("change", function (e) {
    var dosya = e.target.files[0];
    if (!dosya) return;
    kucult(dosya, 640).then(function (u) { s.foto = u; isaretle(); ciz(); durum.textContent = "Fotoğraf eklendi."; })
      .catch(function () { durum.textContent = ACILAMADI; });
  });
  document.getElementById("galeri").addEventListener("change", function (e) {
    var dosyalar = Array.prototype.slice.call(e.target.files, 0, GALERI_EN_COK - s.galeri.length);
    var fazla = e.target.files.length > dosyalar.length;
    e.target.value = "";
    Promise.all(dosyalar.map(function (d) { return kucult(d, 1000); })).then(function (l) {
      s.galeri = s.galeri.concat(l).slice(0, GALERI_EN_COK); isaretle(); ciz();
      durum.textContent = fazla ? "Galeride en çok 6 fotoğraf olabilir." : "Galeri güncellendi.";
    }).catch(function () { durum.textContent = ACILAMADI; });
  });
  // Daha önce indirilen sayfayı geri yükler. Dosya yalnızca okunur, içindeki hiçbir kod çalıştırılmaz.
  document.getElementById("ac").addEventListener("change", function (e) {
    var dosya = e.target.files[0];
    e.target.value = "";
    if (!dosya) return;
    dosya.text().then(function (metin) {
      var d = new DOMParser().parseFromString(metin, "text/html");
      var veri = JSON.parse(d.getElementById("site-yap").textContent);
      if (!veri || !Object.prototype.hasOwnProperty.call(SABLON, veri.sablon)) throw new Error("tanınmadı");
      var f = d.querySelector("img.foto");
      veri.foto = f ? f.getAttribute("src") : "";
      veri.galeri = Array.prototype.map.call(d.querySelectorAll(".galeri img"), function (r) { return r.getAttribute("src"); });
      basla(veri); durum.textContent = "Sayfan yüklendi, düzenleyebilirsin.";
    }).catch(function () { durum.textContent = "Bu dosya Site Yap ile yapılmamış ya da bozuk."; });
  });
  document.getElementById("sasirt").addEventListener("click", function () {
    function baska(l, simdiki) { l = l.filter(function (x) { return x !== simdiki; }); return l[Math.floor(Math.random() * l.length)]; }
    s.renk = "";
    s.tema = baska(Object.keys(TEMA), s.tema);
    yaz("yazi", baska(Object.keys(YAZI), deger("yazi")));
    yaz("duzen", baska(["orta", "kapak", "yan"], deger("duzen")));
    isaretle(); ciz();
  });
  document.getElementById("foto-sil").addEventListener("click", function () {
    s.foto = ""; document.getElementById("foto").value = ""; isaretle(); ciz();
  });

  // Örnek yazılar yanlışlıkla yayınlanmasın.
  function ornekKaldi() {
    var v = SABLON[s.sablon].v, ad = { baslik: "başlık", alt: "kısa açıklama", hakkinda: "hakkında yazısı", liste: "liste", baglanti: "bağlantılar" };
    return Object.keys(ad).filter(function (k) { return v[k] && deger(k) === v[k]; }).map(function (k) { return ad[k]; });
  }
  document.getElementById("indir").addEventListener("click", function () {
    var k = ornekKaldi();
    if (k.length && !window.confirm("Şunlar hâlâ örnek yazı: " + k.join(", ") + ". Yine de indirilsin mi?")) return;
    yaziYukle(yaziAdi()).then(function () {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([sayfaUret()], { type: "text/html" }));
      a.download = "index.html";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      durum.textContent = "index.html indirildi. Sıradaki adım aşağıda: GitHub'da yayınla.";
    });
  });
  document.getElementById("kopyala").addEventListener("click", function () {
    if (!navigator.clipboard) { durum.textContent = "Bu tarayıcı kopyalamaya izin vermiyor; indir düğmesini kullan."; return; }
    navigator.clipboard.writeText(sayfaUret()).then(function () { durum.textContent = "Kod kopyalandı."; },
      function () { durum.textContent = "Kopyalanamadı; indir düğmesini kullan."; });
  });
  document.getElementById("sifirla").addEventListener("click", function () {
    if (!window.confirm("Yazdıkların silinsin ve örneğe dönülsün mü?")) return;
    try { localStorage.removeItem(ANAHTAR); } catch (e) {}
    basla(null);
  });
  // "Bilgisayar" önizlemesi gerçek bilgisayar genişliğinde çizilir, sonra kutuya sığacak kadar küçültülür.
  var cerceve = document.getElementById("cerceve"), dar = false;
  function olcekle() {
    var o = dar ? 1 : Math.min(1, cerceve.clientWidth / 1180);
    iframe.style.width = dar ? "" : cerceve.clientWidth / o + "px";
    iframe.style.height = cerceve.clientHeight / o + "px";
    iframe.style.transform = o < 1 ? "scale(" + o + ")" : "";
  }
  function cihaz(yeniDar) {
    dar = yeniDar;
    document.querySelectorAll("[data-cihaz]").forEach(function (x) {
      var acik = (x.dataset.cihaz === "dar") === dar;
      x.classList.toggle("sy-acik", acik); x.setAttribute("aria-pressed", String(acik));
    });
    cerceve.classList.toggle("dar", dar);
    olcekle();
  }
  document.querySelectorAll("[data-cihaz]").forEach(function (b) { b.addEventListener("click", function () { cihaz(b.dataset.cihaz === "dar"); }); });
  new ResizeObserver(olcekle).observe(cerceve);
  cihaz(window.innerWidth <= 860);
  // Önizleme ekrandayken alttaki "Önizleme ve indir" düğmesi üstünü kapatmasın.
  new IntersectionObserver(function (l) { document.querySelector(".sy-git").classList.toggle("sakli", l[l.length - 1].isIntersecting); }, { rootMargin: "-30% 0px -30% 0px" }).observe(document.getElementById("onizleme-alani"));
  var tam = document.getElementById("tam");
  if (!cerceve.requestFullscreen) tam.hidden = true;
  tam.addEventListener("click", function () { cerceve.requestFullscreen(); });

  var kayit = null;
  try { kayit = JSON.parse(localStorage.getItem(ANAHTAR)); } catch (e) {}
  basla(kayit);
})();
