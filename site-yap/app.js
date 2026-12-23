// Site Yap: formdan tek dosyalık bir web sayfası üretir. Hiçbir veri sunucuya gönderilmez.
(function () {
  "use strict";
  var ANAHTAR = "site-yap-taslak-v1";

  var SABLON = {
    kisisel: { ad: "Kişisel", not: "Özgeçmiş, portfolyo", e: { baslik: "Adın Soyadın", alt: "Unvanın ya da işin", liste: "Deneyim / projeler (Ad | açıklama)" },
      v: { baslik: "Ayşe Yılmaz", alt: "Grafik tasarımcı", hakkinda: "Markalara sade ve akılda kalan tasarımlar hazırlıyorum.", listeAd: "Çalışmalarım", liste: "Kafe logosu | Mahalle kafesi için kimlik tasarımı\nKonser afişi | Üniversite şenliği için afiş dizisi" } },
    isletme: { ad: "İşletme", not: "Dükkân, hizmet", e: { baslik: "İşletme adı", alt: "Ne yapıyorsun?", liste: "Hizmetler ve fiyatlar (Ad | açıklama)" },
      v: { baslik: "Köşe Fırını", alt: "Her sabah taze ekmek", hakkinda: "1998'den beri ekşi mayalı ekmek ve poğaça yapıyoruz. Hafta içi 07.00 - 20.00 açığız.", listeAd: "Ürünlerimiz", liste: "Ekşi mayalı ekmek | Günlük, katkısız\nZeytinli poğaça | Sabah fırından" } },
    baglanti: { ad: "Bağlantılar", not: "Tüm hesapların tek yerde", e: { baslik: "Adın ya da takma adın", alt: "Bir cümleyle sen", liste: "Ek notlar (Ad | açıklama)" },
      v: { baslik: "@deniz", alt: "Müzik yapıyorum, gezdiğim yerleri paylaşıyorum", hakkinda: "", listeAd: "", liste: "", baglanti: "YouTube | https://youtube.com/\nInstagram | https://instagram.com/" } },
    davet: { ad: "Davet", not: "Düğün, etkinlik", e: { baslik: "Etkinliğin adı", alt: "Tarih ve yer", liste: "Program (Saat | ne olacak)" },
      v: { baslik: "Elif & Mert", alt: "14 Haziran, saat 18.00 · Bahçe Salonu", hakkinda: "Mutlu günümüzde sizi de aramızda görmek isteriz.", listeAd: "Program", liste: "18.00 | Karşılama\n19.00 | Nikâh\n20.00 | Yemek ve eğlence" } }
  };
  // zemin, kart, yazı, soluk, vurgu, vurgu 2, vurgu üstü yazı
  var TEMA = {
    gece: ["#0f1117", "#1a1e29", "#eef0f6", "#a3abbd", "#f5b83d", "#4fd1c5", "#15120a"],
    kagit: ["#f7f3ea", "#ffffff", "#24211c", "#6b655b", "#b4532a", "#d9962f", "#ffffff"],
    okyanus: ["#061a2b", "#0d2a42", "#eaf6ff", "#9bbdd6", "#38bdf8", "#34d399", "#042033"],
    orman: ["#0f1c15", "#182b21", "#eef6ee", "#a7c0ae", "#8fd16a", "#e8c468", "#10210f"],
    gunbatimi: ["#1f0f24", "#331a3a", "#fff1f5", "#d5b3c8", "#ff7a59", "#ffc15e", "#2a0f10"],
    gul: ["#fff5f7", "#ffffff", "#3a1f2b", "#86606f", "#d6336c", "#9c36b5", "#ffffff"]
  };
  var YAZI = {
    sade: ['system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'],
    klasik: ['Georgia,"Times New Roman",serif', '"Palatino Linotype",Palatino,Georgia,serif'],
    yumusak: ['"Trebuchet MS","Segoe UI",Verdana,sans-serif', '"Trebuchet MS","Segoe UI",Verdana,sans-serif']
  };

  var form = document.getElementById("form");
  var iframe = document.getElementById("onizleme");
  var durum = document.getElementById("durum");
  var ALANLAR = ["duzen", "adres", "saat", "yazi", "baslik", "alt", "hakkinda", "listeAd", "liste", "eposta", "tel", "baglanti", "imza"];
  var s = { sablon: "kisisel", tema: "gece", foto: "", galeri: [] };
  var GALERI_EN_COK = 6;
  var RESIM = /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/;

  function kacir(t) { return String(t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function deger(ad) { var a = form.elements[ad]; return a.type === "checkbox" ? a.checked : a.value.trim(); }
  function yaz(ad, v) { var a = form.elements[ad]; if (a.type === "checkbox") a.checked = !!v; else a.value = v || ""; }
  function satirlar(t) {
    return t.split("\n").map(function (x) { var i = x.indexOf("|"); return i < 0 ? [x.trim(), ""] : [x.slice(0, i).trim(), x.slice(i + 1).trim()]; })
      .filter(function (x) { return x[0] || x[1]; });
  }
  // Yalnızca web adresi kabul edilir; "javascript:" gibi adresler sayfaya giremez.
  function adres(u) {
    u = u.trim();
    if (!u) return "";
    if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = "https://" + u;
    return /^https?:\/\//i.test(u) ? u : "";
  }

  function sayfaUret() {
    var t = TEMA[s.tema], y = YAZI[deger("yazi")] || YAZI.sade;
    var baslik = deger("baslik") || "Sayfam", alt = deger("alt"), hakkinda = deger("hakkinda");
    var liste = satirlar(deger("liste")), listeAd = deger("listeAd");
    var dugmeler = [];
    var tel = deger("tel").replace(/\D/g, ""), eposta = deger("eposta");
    if (tel) { dugmeler.push(["Ara", "tel:+" + tel]); dugmeler.push(["WhatsApp", "https://wa.me/" + tel]); }
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta)) dugmeler.push(["E-posta gönder", "mailto:" + eposta]);
    satirlar(deger("baglanti")).forEach(function (x) { var u = adres(x[1] || x[0]); if (u) dugmeler.push([x[1] ? x[0] : u.replace(/^https?:\/\//i, ""), u]); });
    var tekSutun = s.sablon === "baglanti" || s.sablon === "davet";
    var yer = deger("adres"), saatler = satirlar(deger("saat"));
    var duzen = ["kapak", "yan"].indexOf(deger("duzen")) >= 0 ? deger("duzen") : "orta";
    if (yer) dugmeler.push(["Yol tarifi", "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(yer)]);

    var css = ":root{--z:" + t[0] + ";--k:" + t[1] + ";--y:" + t[2] + ";--s:" + t[3] + ";--v:" + t[4] + ";--v2:" + t[5] + ";--vy:" + t[6] + "}" +
      "*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--z);color:var(--y);font:17px/1.65 " + y[0] + ";overflow-wrap:anywhere}" +
      "body:before{content:'';position:fixed;inset:0;z-index:-1;background:radial-gradient(60% 45% at 15% 0,color-mix(in srgb,var(--v) 22%,transparent),transparent),radial-gradient(50% 40% at 90% 10%,color-mix(in srgb,var(--v2) 18%,transparent),transparent)}" +
      "main{max-width:" + (tekSutun ? "560px" : "900px") + ";margin:0 auto;padding:56px 20px 40px}" +
      "header{text-align:center;animation:gel .7s ease both}h1,h2{font-family:" + y[1] + ";line-height:1.2}" +
      "h1{font-size:clamp(2.1rem,7vw,3.4rem);margin:18px 0 6px}header p{color:var(--v);font-weight:600;font-size:1.15rem;margin:0}" +
      ".foto{width:132px;height:132px;object-fit:cover;border-radius:" + (s.sablon === "isletme" ? "28px" : "50%") + ";border:4px solid var(--v);box-shadow:0 18px 40px rgba(0,0,0,.25)}" +
      ".dugmeler{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin:26px 0 0" + (s.sablon === "baglanti" ? ";flex-direction:column" : "") + "}" +
      ".dugmeler a{display:block;text-align:center;text-decoration:none;font-weight:700;padding:13px 24px;border-radius:999px;background:var(--k);color:var(--y);border:1px solid color-mix(in srgb,var(--v) 45%,transparent);transition:transform .2s,box-shadow .2s}" +
      ".dugmeler a:first-child{background:linear-gradient(135deg,var(--v),var(--v2));color:var(--vy);border-color:transparent}" +
      ".dugmeler a:hover{transform:translateY(-3px);box-shadow:0 12px 28px rgba(0,0,0,.25)}" +
      "section{margin-top:48px;animation:gel .7s .15s ease both}h2{font-size:1.5rem;margin:0 0 16px;text-align:center}" +
      ".metin{background:var(--k);border-radius:20px;padding:24px 26px;white-space:pre-line;box-shadow:0 10px 30px rgba(0,0,0,.12)}" +
      "ul{list-style:none;margin:0;padding:0;display:grid;gap:14px;grid-template-columns:" + (tekSutun ? "1fr" : "repeat(auto-fit,minmax(240px,1fr))") + "}" +
      "li{background:var(--k);border-radius:18px;padding:18px 20px;border-left:4px solid var(--v);box-shadow:0 10px 30px rgba(0,0,0,.12);transition:transform .2s}li:hover{transform:translateY(-3px)}" +
      "li b{display:block;font-size:1.08rem}li span{color:var(--s)}footer{text-align:center;color:var(--s);font-size:.85rem;margin-top:56px}footer a{color:var(--v)}" +
      ".galeri{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}.galeri img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.18);transition:transform .25s}.galeri img:hover{transform:scale(1.03)}" +
      ".saatler{background:var(--k);border-radius:20px;padding:8px 24px}.saatler p{display:flex;justify-content:space-between;gap:16px;margin:0;padding:11px 0;border-bottom:1px solid color-mix(in srgb,var(--y) 12%,transparent)}.saatler p:last-child{border:0}.saatler span{color:var(--s);text-align:right}.yer{text-align:center;color:var(--s);margin:16px 0 0}" +
      (duzen === "kapak" ? "header{background:linear-gradient(135deg,var(--v),var(--v2));color:var(--vy);border-radius:28px;padding:44px 24px 34px;box-shadow:0 24px 60px rgba(0,0,0,.25)}header p{color:var(--vy);opacity:.85}.foto{border-color:var(--vy)}.dugmeler a:first-child{background:var(--z);color:var(--y)}" : "") +
      (duzen === "yan" ? "header{text-align:left;display:grid;grid-template-columns:" + (s.foto ? "auto 1fr" : "1fr") + ";gap:0 28px;align-items:center}header h1{margin:0 0 6px}header h1{align-self:end}header p{align-self:start}header .foto{grid-row:span 2;width:170px;height:170px}.dugmeler{grid-column:1/-1;justify-content:flex-start}@media(max-width:560px){header{grid-template-columns:1fr;text-align:center;justify-items:center}header .foto{grid-row:auto;margin-bottom:14px}.dugmeler{justify-content:center;justify-self:stretch}}" : "") +
      "@keyframes gel{from{opacity:0;transform:translateY(14px)}}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}";

    var h = '<!doctype html>\n<html lang="tr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">\n" +
      "<title>" + kacir(baslik) + "</title>\n" + (alt ? '<meta name="description" content="' + kacir(alt) + '">\n' : "") +
      "<style>" + css + "</style>\n</head>\n<body>\n<main>\n<header>\n";
    if (s.foto) h += '<img class="foto" src="' + s.foto + '" alt="' + kacir(baslik) + '">\n';
    h += "<h1>" + kacir(baslik) + "</h1>\n" + (alt ? "<p>" + kacir(alt) + "</p>\n" : "");
    // "yan" düzeninde fotoğraf iki satır kaplar; başlık ve açıklama yanında durur.
    if (dugmeler.length) h += '<nav class="dugmeler">\n' + dugmeler.map(function (d) {
      return '<a href="' + kacir(d[1]) + '"' + (/^http/.test(d[1]) ? ' target="_blank" rel="noopener"' : "") + ">" + kacir(d[0]) + "</a>";
    }).join("\n") + "\n</nav>\n";
    h += "</header>\n";
    if (hakkinda) h += '<section>\n<div class="metin">' + kacir(hakkinda) + "</div>\n</section>\n";
    if (liste.length) h += "<section>\n" + (listeAd ? "<h2>" + kacir(listeAd) + "</h2>\n" : "") + "<ul>\n" + liste.map(function (x) {
      return "<li><b>" + kacir(x[0]) + "</b>" + (x[1] ? "<span>" + kacir(x[1]) + "</span>" : "") + "</li>";
    }).join("\n") + "\n</ul>\n</section>\n";
    if (s.galeri.length) h += '<section>\n<div class="galeri">\n' + s.galeri.map(function (g, i) {
      return '<img src="' + g + '" alt="' + kacir(baslik) + " fotoğraf " + (i + 1) + '" loading="lazy">';
    }).join("\n") + "\n</div>\n</section>\n";
    if (saatler.length) h += '<section>\n<h2>Çalışma saatleri</h2>\n<div class="saatler">\n' + saatler.map(function (x) {
      return "<p><b>" + kacir(x[0]) + "</b><span>" + kacir(x[1]) + "</span></p>";
    }).join("\n") + "\n</div>\n</section>\n";
    if (yer) h += '<p class="yer">📍 ' + kacir(yer) + "</p>\n";
    // Sayfa sonradan bu araçta açılıp düzenlenebilsin diye yazılar veri bloğu olarak eklenir (çalışan kod değildir).
    var veri = { sablon: s.sablon, tema: s.tema, a: {} };
    ALANLAR.forEach(function (ad) { veri.a[ad] = deger(ad); });
    h += '<script type="application/json" id="site-yap">' + JSON.stringify(veri).replace(/</g, "\\u003c") + "</scr" + "ipt>\n";
    if (deger("imza")) h += '<footer><a href="https://serkan737526.github.io/site-yap/">Site Yap</a> ile yapıldı</footer>\n';
    return h + "</main>\n</body>\n</html>\n";
  }

  var bekleyen = 0;
  function ciz() {
    clearTimeout(bekleyen);
    bekleyen = setTimeout(function () {
      // Önizlemede açılış animasyonu kapalı: yoksa her tuşta sayfa yanıp söner.
      iframe.srcdoc = sayfaUret().replace("</style>", "header,section{animation:none!important}</style>");
      var d = { sablon: s.sablon, tema: s.tema, foto: s.foto, galeri: s.galeri, a: {} };
      ALANLAR.forEach(function (ad) { d.a[ad] = deger(ad); });
      try { localStorage.setItem(ANAHTAR, JSON.stringify(d)); }
      catch (e) { durum.textContent = "Fotoğraflar taslağa sığmadı; sayfayı kapatmadan index.html indir."; }
    }, 180);
  }

  function isaretle() {
    document.querySelectorAll("[data-sablon]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.sablon === s.sablon)); });
    document.querySelectorAll("[data-tema]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.tema === s.tema)); });
    var e = SABLON[s.sablon].e;
    document.getElementById("e-baslik").textContent = e.baslik;
    document.getElementById("e-alt").textContent = e.alt;
    document.getElementById("e-liste").textContent = e.liste;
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
    s.sablon = ad;
    ["baslik", "alt", "hakkinda", "listeAd", "liste", "baglanti"].forEach(function (k) {
      if (!deger(k) || deger(k) === (eski[k] || "")) yaz(k, yeni[k]);
    });
    isaretle(); ciz();
  }

  Object.keys(SABLON).forEach(function (k) {
    var b = document.createElement("button");
    b.type = "button"; b.dataset.sablon = k; b.textContent = SABLON[k].ad;
    var n = document.createElement("small"); n.textContent = SABLON[k].not; b.appendChild(n);
    b.addEventListener("click", function () { sablonSec(k); });
    document.getElementById("sablonlar").appendChild(b);
  });
  var TEMA_AD = { gece: "Gece", kagit: "Kâğıt", okyanus: "Okyanus", orman: "Orman", gunbatimi: "Gün batımı", gul: "Gül" };
  Object.keys(TEMA).forEach(function (k) {
    var b = document.createElement("button");
    b.type = "button"; b.dataset.tema = k; b.title = TEMA_AD[k]; b.setAttribute("aria-label", TEMA_AD[k]);
    b.style.background = "linear-gradient(135deg," + TEMA[k][0] + " 50%," + TEMA[k][4] + " 50%)";
    b.addEventListener("click", function () { s.tema = k; isaretle(); ciz(); });
    document.getElementById("temalar").appendChild(b);
  });

  function basla(taslak) {
    s = { sablon: "kisisel", tema: "gece", foto: "", galeri: [] };
    form.reset();
    var v = SABLON.kisisel.v;
    Object.keys(v).forEach(function (k) { yaz(k, v[k]); });
    if (taslak && Object.prototype.hasOwnProperty.call(SABLON, taslak.sablon) && Object.prototype.hasOwnProperty.call(TEMA, taslak.tema)) {
      s.sablon = taslak.sablon; s.tema = taslak.tema;
      s.foto = RESIM.test(taslak.foto) ? taslak.foto : "";
      s.galeri = (Array.isArray(taslak.galeri) ? taslak.galeri : []).filter(function (g) { return RESIM.test(g); }).slice(0, GALERI_EN_COK);
      ALANLAR.forEach(function (ad) { if (taslak.a && ad in taslak.a) yaz(ad, ad === "imza" ? taslak.a[ad] : String(taslak.a[ad])); });
      ["duzen", "yazi"].forEach(function (ad) { if (!form.elements[ad].value) form.elements[ad].selectedIndex = 0; });
    }
    isaretle(); ciz();
  }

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
    kucult(dosya, 480).then(function (u) { s.foto = u; isaretle(); ciz(); durum.textContent = "Fotoğraf eklendi."; })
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
    s.tema = baska(Object.keys(TEMA), s.tema);
    yaz("yazi", baska(Object.keys(YAZI), deger("yazi")));
    yaz("duzen", baska(["orta", "kapak", "yan"], deger("duzen")));
    isaretle(); ciz();
  });
  document.getElementById("foto-sil").addEventListener("click", function () {
    s.foto = ""; document.getElementById("foto").value = ""; isaretle(); ciz();
  });

  document.getElementById("indir").addEventListener("click", function () {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([sayfaUret()], { type: "text/html" }));
    a.download = "index.html";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    durum.textContent = "index.html indirildi. Sıradaki adım aşağıda: GitHub'da yayınla.";
  });
  document.getElementById("kopyala").addEventListener("click", function () {
    var kod = sayfaUret();
    if (!navigator.clipboard) { durum.textContent = "Bu tarayıcı kopyalamaya izin vermiyor; indir düğmesini kullan."; return; }
    navigator.clipboard.writeText(kod).then(function () { durum.textContent = "Kod kopyalandı."; },
      function () { durum.textContent = "Kopyalanamadı; indir düğmesini kullan."; });
  });
  document.getElementById("sifirla").addEventListener("click", function () {
    if (!window.confirm("Yazdıkların silinsin ve örneğe dönülsün mü?")) return;
    try { localStorage.removeItem(ANAHTAR); } catch (e) {}
    basla(null);
  });
  document.querySelectorAll("[data-cihaz]").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll("[data-cihaz]").forEach(function (x) { x.classList.toggle("sy-acik", x === b); });
      document.getElementById("cerceve").classList.toggle("dar", b.dataset.cihaz === "dar");
    });
  });

  var kayit = null;
  try { kayit = JSON.parse(localStorage.getItem(ANAHTAR)); } catch (e) {}
  basla(kayit);
})();
