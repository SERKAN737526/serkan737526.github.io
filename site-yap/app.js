// Site Yap: formdan düzenli kodlu bir web sitesi üretir. Hiçbir veri sunucuya gönderilmez.
(function (SY) {
  "use strict";
  var ANAHTAR = "site-yap-taslak-v1", SABLON = SY.SABLON, TEMA = SY.TEMA, YAZI = SY.YAZI;
  var $ = function (id) { return document.getElementById(id); };
  var form = $("form"), iframe = $("onizleme"), durum = $("durum");
  var ALANLAR = ["duzen", "yazi", "kose", "dil", "menu", "baslik", "alt", "hakkinda", "listeAd", "liste", "liste2Ad", "liste2", "beceri", "rakam", "yorum", "sss", "adres", "saat", "eposta", "tel", "baglanti", "ekcss", "imza"];
  // Şablon değişince, kullanıcı dokunmadıysa örneğiyle birlikte değişen alanlar
  var ORNEKLI = ["baslik", "alt", "hakkinda", "listeAd", "liste", "liste2Ad", "liste2", "beceri", "sss", "baglanti"];
  var BOS = { sablon: "kisisel", tema: "gece", renk: "", foto: "", galeri: [] };
  var s = Object.assign({}, BOS);
  var RENK = /^#[0-9a-f]{6}$/i, RESIM = /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/, GALERI_EN_COK = 12;

  function varMi(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function kacir(t) { return String(t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function deger(ad) { var a = form.elements[ad]; return a.type === "checkbox" ? a.checked : a.value.trim(); }
  function yaz(ad, v) { var a = form.elements[ad]; if (a.type === "checkbox") a.checked = !!v; else a.value = v || ""; }
  function secili(ad, liste, yedek) { var d = deger(ad); return varMi(liste, d) ? d : yedek; }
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

  /* Yazı tipleri: base64 olarak bir kez yüklenir. Çevrimdışı sürümde sayfanın içinde hazır gelir. */
  var fontVeri = {};
  try { fontVeri = JSON.parse($("yazi-verisi").textContent); } catch (e) {}
  function base64(blob) {
    return new Promise(function (tamam, hata) { var o = new FileReader(); o.onload = function () { tamam(o.result.split(",")[1]); }; o.onerror = hata; o.readAsDataURL(blob); });
  }
  function getir(yol) { return fetch(yol).then(function (r) { if (!r.ok) throw new Error(yol + " " + r.status); return r; }); }
  function fontYukle(adlar) {
    return Promise.all(adlar.map(function (k) {
      return Promise.all(SY.FONT[k].dosya.map(function (d) {
        return d in fontVeri ? null : getir("../assets/fonts/" + d + ".woff2").then(function (r) { return r.blob(); }).then(base64).then(function (v) { fontVeri[d] = v; });
      }));
    }));
  }
  function yaziYukle() { return fontYukle(YAZI[secili("yazi", YAZI, "sade")][2]).catch(function () {}); }  // olmazsa cihazın yazı tipi kullanılır
  function fontKurallari(proje) {
    return YAZI[secili("yazi", YAZI, "sade")][2].map(function (k) {
      var f = SY.FONT[k];
      return f.dosya.map(function (d, i) {
        if (!(d in fontVeri)) return "";
        return '@font-face{font-family:"' + f.ad + '";font-weight:' + f.kalin + ";font-display:swap;src:" + (proje ? 'url("../yazi-tipleri/' + d + '.woff2")' : "url(data:font/woff2;base64," + fontVeri[d] + ")") + ' format("woff2");unicode-range:' + SY.ARALIK[i] + "}";
      }).join("");
    }).join("");
  }

  function parlaklik(h) {
    var c = [1, 3, 5].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  }
  function zitlik(a, b) { a = parlaklik(a); b = parlaklik(b); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }
  function basHarf(t) { var m = t.match(/[\p{L}\p{N}]/u); return m ? m[0].toLocaleUpperCase("tr") : "•"; }
  function simge(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + SY.CIZIM[k].replace(/(\.\d*?)0+(?=\D|$)/g, "$1") + '"/></svg>'; }

  // Sayfanın gövdesini, girintili ve açıklamalı satırlar olarak kurar.
  function govdeKur(resim) {
    var L = SY.DIL[secili("dil", SY.DIL, "tr")], sb = s.sablon, duzen = secili("duzen", SY.DUZEN, "orta");
    var baslik = deger("baslik") || "Sayfam", alt = deger("alt"), yer = deger("adres"), saatler = satirlar(deger("saat"));
    var h = [], g = 0, bolumler = [];
    function y(t) { h.push(t ? new Array(g + 1).join("  ") + t : ""); }
    function ac(t) { y(t); g++; }
    function kapa(t) { g--; y(t); }
    function bag(url, ic) { return '<a href="' + kacir(url) + '"' + (/^http/.test(url) ? ' target="_blank" rel="noopener"' : "") + ">" + ic + "</a>"; }

    var harita = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(yer);
    var dugmeler = [], tel = deger("tel").replace(/\D/g, ""), eposta = deger("eposta");
    if (tel) { dugmeler.push([L.ara, "tel:+" + tel, "tel"]); dugmeler.push(["WhatsApp", "https://wa.me/" + tel, "mesaj"]); }
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta)) dugmeler.push([L.posta, "mailto:" + eposta, "posta"]);
    satirlar(deger("baglanti")).forEach(function (x) { var u = adres(x[1] || x[0]); if (u) dugmeler.push([x[1] && x[0] ? x[0] : u.replace(/^https?:\/\//i, ""), u, "bag"]); });
    if (yer) dugmeler.push([L.yol, harita, "yer"]);

    // Bölümler: [kimlik, menüdeki ad, başlık, sınıf, içerik]
    function ekle(id, ad, baslikVar, sinif, ic) { bolumler.push([id, ad, baslikVar, sinif, ic]); }
    function liste(id, ad, veri) {
      var l = satirlar(veri, 3);
      if (!l.length) return;
      ekle(id, ad, !!ad, "liste", function () {
        ac("<ul>");
        l.forEach(function (x) {
          if (sb === "menu" && !x[1] && !x[2]) { y("<li><h3>" + kacir(x[0]) + "</h3></li>"); return; }
          if (["isletme", "menu", "ozgecmis"].indexOf(sb) >= 0) {
            ac("<li>");
            y('<div class="satir"><b>' + kacir(x[0]) + "</b>" + (x[2] ? (sb === "ozgecmis" ? "" : "<i></i>") + "<em>" + kacir(x[2]) + "</em>" : "") + "</div>");
            if (x[1]) y("<span>" + kacir(x[1]) + "</span>");
            kapa("</li>");
          } else y("<li><b>" + kacir(x[0]) + "</b> <span>" + kacir([x[1], x[2]].filter(Boolean).join(" · ")) + "</span></li>");
        });
        kapa("</ul>");
      });
    }
    function galeri() {
      var n = s.galeri.length;
      if (n) ekle("galeri", L.foto, false, "", function () {
        ac('<div class="galeri' + (n === 1 ? " bir" : n === 2 || n === 4 ? " iki" : "") + '">');
        s.galeri.forEach(function (r, i) {
          var sinif = i ? "" : [n > 4 && n % 3 === 2 && "genis", n > 4 && n % 3 === 1 && "tam", n % 2 && "tek"].filter(Boolean).join(" ");
          y("<img" + (sinif ? ' class="' + sinif + '"' : "") + ' src="' + resim(r, "galeri-" + (i + 1)) + '" alt="' + kacir(baslik) + ", " + (i + 1) + ". " + L.fotoNo + '" loading="lazy">');
        });
        kapa("</div>");
      });
    }
    if (sb === "fotograf") galeri();
    if (deger("hakkinda")) ekle("hakkinda", ["isletme", "menu", "urun"].indexOf(sb) >= 0 ? L.hakkimizda : L.hakkinda, sb === "ozgecmis", "", function () {
      ac('<div class="metin">');
      deger("hakkinda").split(/\n\s*\n/).forEach(function (p) { y("<p>" + kacir(p.trim()).replace(/\n/g, "<br>") + "</p>"); });
      kapa("</div>");
    });
    var rakam = satirlar(deger("rakam"));
    if (rakam.length) ekle("rakamlar", "", false, "", function () {
      ac('<div class="rakamlar">');
      rakam.forEach(function (x) { y("<p><b>" + kacir(x[0]) + "</b> <span>" + kacir(x[1]) + "</span></p>"); });
      kapa("</div>");
    });
    liste("liste", deger("listeAd"), deger("liste"));
    liste("liste-2", deger("liste2Ad"), deger("liste2"));
    var beceri = deger("beceri").split(/[,\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (beceri.length) ekle("beceriler", L.beceri, true, "", function () {
      ac('<ul class="beceriler">'); beceri.forEach(function (x) { y("<li>" + kacir(x) + "</li>"); }); kapa("</ul>");
    });
    if (sb !== "fotograf") galeri();
    var yorum = satirlar(deger("yorum"));
    if (yorum.length) ekle("yorumlar", L.yorum, true, "", function () {
      ac('<div class="yorumlar">');
      yorum.forEach(function (x) { ac("<figure>"); y("<blockquote>" + kacir(x[1] || x[0]) + "</blockquote>"); if (x[1]) y("<figcaption>" + kacir(x[0]) + "</figcaption>"); kapa("</figure>"); });
      kapa("</div>");
    });
    var sss = satirlar(deger("sss"));
    if (sss.length) ekle("sorular", L.sss, true, "", function () {
      ac("<div>");
      sss.forEach(function (x) { ac("<details>"); y("<summary>" + kacir(x[0]) + "</summary>"); y("<p>" + kacir(x[1]) + "</p>"); kapa("</details>"); });
      kapa("</div>");
    });
    if (saatler.length || yer) ekle("iletisim", L.git, false, "", function () {
      ac('<div class="bilgi">');
      if (saatler.length) { ac('<div class="saatler">'); y("<h2>" + L.saat + "</h2>"); saatler.forEach(function (x) { y("<p><b>" + kacir(x[0]) + "</b> <span>" + kacir(x[1]) + "</span></p>"); }); kapa("</div>"); }
      if (yer) { ac('<div class="yer">'); y("<h2>" + L.yer + "</h2>"); y("<p>" + kacir(yer) + "</p>"); y(bag(harita, simge("yer") + L.harita)); kapa("</div>"); }
      kapa("</div>");
    });

    ac("<body>"); y("");
    var menulu = bolumler.filter(function (b) { return b[1]; });
    if (deger("menu") && menulu.length && sb !== "davet") {
      y("<!-- Üst menü -->"); ac('<nav class="menu" aria-label="' + L.menu + '">'); ac('<div class="icerik">');
      y('<a href="#">' + kacir(baslik) + "</a>");
      menulu.forEach(function (b) { y('<a href="#' + b[0] + '">' + kacir(b[1]) + "</a>"); });
      kapa("</div>"); kapa("</nav>"); y("");
    }
    if (sb === "davet") { ac('<div class="davetiye">'); ac('<div class="cerceve">'); y(""); }
    var mono = !s.foto && (sb === "baglanti" || (sb === "kisisel" || sb === "ozgecmis") && duzen !== "kapak");
    y("<!-- Giriş -->"); ac("<header>");
    if (sb === "isletme") y('<div class="tente"></div>');
    ac('<div class="icerik' + (s.foto || mono ? " gorselli" : "") + '">');
    if (s.foto) y('<img class="foto" src="' + resim(s.foto, "foto") + '" alt="' + kacir(baslik) + '">');
    else if (mono) y('<div class="monogram" aria-hidden="true">' + basHarf(baslik) + "</div>");
    ac('<div class="baslik">');
    y("<h1>" + (sb === "davet" ? kacir(baslik).replace(/&amp;/g, "<i>&amp;</i>") : kacir(baslik)) + "</h1>");
    if (alt) y('<p class="aciklama">' + kacir(alt) + "</p>");
    kapa("</div>");
    if (dugmeler.length) { ac('<div class="dugmeler">'); dugmeler.forEach(function (d) { y(bag(d[1], simge(d[2]) + kacir(d[0]))); }); kapa("</div>"); }
    kapa("</div>"); kapa("</header>"); y("");
    ac("<main>");
    bolumler.forEach(function (b, i) {
      if (i) y("");
      y("<!-- " + (b[1] || "Rakamlar").replace(/--+/g, "-").replace(/[<>]/g, "") + " -->");
      var sinif = [sb === "ozgecmis" && b[2] && "bolum", b[3]].filter(Boolean).join(" ");
      ac('<section id="' + b[0] + '"' + (sinif ? ' class="' + sinif + '"' : "") + ">");
      if (b[2]) y("<h2>" + kacir(b[1]) + "</h2>");
      b[4]();
      kapa("</section>");
    });
    kapa("</main>"); y("");
    ac("<footer>");
    y("<p>© " + new Date().getFullYear() + " " + kacir(baslik) + "</p>");
    if (deger("imza")) y('<p><a href="https://serkan737526.github.io/site-yap/">Site Yap</a> ile yapıldı</p>');
    kapa("</footer>");
    if (sb === "davet") { y(""); kapa("</div>"); kapa("</div>"); }
    y(""); kapa("</body>");
    return h.join("\n");
  }

  function renkler() {
    var t = TEMA[s.tema].slice(1);
    if (s.renk) { t[4] = s.renk; t[6] = zitlik(s.renk, "#ffffff") >= zitlik(s.renk, "#111111") ? "#ffffff" : "#111111"; }
    // Vurgu rengi zeminde okunmuyorsa yazılarda ana yazı rengi kullanılır.
    t.push(Math.min(zitlik(t[4], t[0]), zitlik(t[4], t[1])) >= 4 ? t[4] : t[2]);
    return t;
  }

  // proje=true: ayrı dosyalara bağlanan temiz kod. proje=false: her şeyi içinde taşıyan tek dosya.
  function siteKur(proje) {
    var t = renkler(), sb = s.sablon, duzen = secili("duzen", SY.DUZEN, "orta"), y = YAZI[secili("yazi", YAZI, "sade")], kose = SY.KOSE[secili("kose", SY.KOSE, "yumusak")];
    var baslik = deger("baslik") || "Sayfam", alt = deger("alt"), dosyalar = [];
    var govde = govdeKur(function (veri, ad) {
      if (!proje) return veri;
      dosyalar.push({ ad: "resimler/" + ad + ".jpg", veri: SY.bayt(veri.split(",")[1]) });
      return "resimler/" + ad + ".jpg";
    });
    var ikon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">\n  <rect width="64" height="64" rx="15" fill="' + t[4] + '"/>\n  <text x="32" y="45" font-family="Arial, sans-serif" font-size="38" font-weight="700" text-anchor="middle" fill="' + t[6] + '">' + basHarf(baslik) + "</text>\n</svg>\n";
    var belge = new DOMParser().parseFromString(govde, "text/html");
    var adlar = ["zemin", "kart", "yazi", "soluk", "vurgu", "vurgu-2", "vurgu-ustu", "vurgu-yazida"];
    var kok = ":root{" + adlar.map(function (a, i) { return "--" + a + ":" + t[i]; }).join(";") + ";--cizgi:color-mix(in srgb,var(--yazi) 18%,transparent);--govde-yazisi:" + y[0] + ";--baslik-yazisi:" + y[1] + ";--dugme-kosesi:" + kose[0] + ";--kose:" + kose[1] + ";--genislik:" + SY.EN[sb] + "}";
    var font = fontKurallari(proje), ek = deger("ekcss");
    var css = SY.stilYaz([["Renkler ve ölçüler: siteyi değiştirmek için önce buraya bak", kok]].concat(proje && font ? [["Yazı tipleri", font]] : [], SY.ORTAK, [SY.DUZEN[duzen], SY.TELEFON, [SY.OZEL_AD[sb], SY.OZEL[sb](duzen)], SY.HAREKET]), belge);
    if (ek) css += "\n\n/* Benim eklediklerim */\n\n" + ek.replace(/<\//g, "<\\/") + "\n";

    var b = ["<!doctype html>", '<html lang="' + secili("dil", SY.DIL, "tr") + '">', "<head>", '  <meta charset="utf-8">', '  <meta name="viewport" content="width=device-width, initial-scale=1">'];
    if (!proje) b.push("  <meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">");
    b.push("  <title>" + kacir(baslik + (alt && (baslik + alt).length < 62 ? " · " + alt : "")) + "</title>");
    if (alt) b.push('  <meta name="description" content="' + kacir(alt) + '">');
    b.push('  <meta property="og:title" content="' + kacir(baslik) + '">');
    if (alt) b.push('  <meta property="og:description" content="' + kacir(alt) + '">');
    b.push('  <meta property="og:type" content="website">', '  <meta name="theme-color" content="' + t[duzen === "kapak" ? 4 : 0] + '">');
    b.push('  <link rel="icon" href="' + (proje ? "resimler/simge.svg" : "data:image/svg+xml," + encodeURIComponent(ikon.replace(/\n\s*/g, ""))) + '" type="image/svg+xml">');
    if (proje) b.push('  <link rel="stylesheet" href="css/stil.css">');
    else b.push("  <style>\n" + css + "  </style>", font ? "  <style>" + font + "</style>" : "");
    b.push("</head>");
    var veri = { sablon: s.sablon, tema: s.tema, renk: s.renk, a: {} };
    ALANLAR.forEach(function (ad) { veri.a[ad] = deger(ad); });
    // Tek dosyada, sonradan bu araçta açılabilsin diye form bilgisi veri olarak saklanır (çalışan kod değildir).
    if (!proje) govde = govde.replace(/<\/body>$/, function () { return '  <script type="application/json" id="site-yap">' + JSON.stringify(veri).replace(/</g, "\\u003c") + "</scr" + "ipt>\n</body>"; });
    var html = b.filter(Boolean).join("\n") + "\n" + govde + "\n</html>\n";
    if (!proje) return html;

    dosyalar.unshift({ ad: "index.html", veri: html }, { ad: "css/stil.css", veri: css });
    dosyalar.push({ ad: "resimler/simge.svg", veri: ikon });
    var fontlar = y[2].filter(function (k) { return SY.FONT[k].dosya.every(function (d) { return d in fontVeri; }); });
    fontlar.forEach(function (k) { SY.FONT[k].dosya.forEach(function (d) { dosyalar.push({ ad: "yazi-tipleri/" + d + ".woff2", veri: SY.bayt(fontVeri[d]) }); }); });
    if (fontlar.length) dosyalar.push({ ad: "yazi-tipleri/LISANS.txt", veri: fontlar.map(function (k) { return SY.FONT[k].ad; }).join(" ve ") + ": SIL Open Font License 1.1 ile ücretsiz kullanılır.\r\nLisans metni: https://openfontlicense.org\r\n" });
    dosyalar.push({ ad: "OKU-BENI.md", veri: "# " + baslik + "\n\n" + (alt ? alt + "\n\n" : "") +
      "## Bilgisayarda açmak\n\n`index.html` dosyasına çift tıkla. İnternet ya da kurulum gerekmez.\n\n" +
      "## Dosyalar\n\n- `index.html`: sayfanın yazıları ve bölümleri\n- `css/stil.css`: renkler, yazı tipleri, düzen (renkler en üstte)\n- `resimler/`: fotoğraflar ve sekme simgesi\n- `site-yap.json`: Site Yap'ta yeniden açmak için; yayınlamak zorunda değilsin\n\n" +
      "## Değiştirmek\n\nDosyaları Not Defteri ya da VS Code ile aç, değiştir, kaydet, tarayıcıda yenile.\n\n" +
      "## Yayınlamak\n\nGitHub'da `kullaniciadin.github.io` adında herkese açık (Public) bir depo oluştur, **Add file > Upload files** de ve bu klasörün **içindekilerin hepsini** sürükle.\n" });
    dosyalar.push({ ad: "site-yap.json", veri: JSON.stringify(veri, null, 2) + "\n" });
    return dosyalar;
  }

  // Sayfa yerinde güncellenir: yazarken önizleme başa sarmaz ve yanıp sönmez.
  var yuklendi = false;
  iframe.addEventListener("load", function () { yuklendi = !!(iframe.contentDocument && iframe.contentDocument.getElementById("site-yap")); });
  function onizle() {
    var html = siteKur(false).replace("</head>", "<style>header,main{animation:none!important}html{scroll-behavior:auto!important}a{pointer-events:none}</style></head>");
    var d = iframe.contentDocument, yeni = new DOMParser().parseFromString(html, "text/html");
    var es = d ? d.querySelectorAll("style") : [], ys = yeni.querySelectorAll("style");
    if (!yuklendi || !d || !d.body || es.length !== ys.length) { yuklendi = false; iframe.srcdoc = html; return; }
    var yerim = d.documentElement.scrollTop;
    ys.forEach(function (x, i) { if (es[i].textContent !== x.textContent) es[i].textContent = x.textContent; });
    d.body.innerHTML = yeni.body.innerHTML;
    d.documentElement.scrollTop = yerim;
  }

  /* Kod görünümü: indirilecek projenin gerçek dosyaları */
  var kodAcik = false, kodDosya = "index.html";
  function kodCiz() {
    if (!kodAcik) return;
    var l = siteKur(true), f = l.filter(function (x) { return x.ad === kodDosya; })[0] || l[0];
    var kap = $("kod-dosyalar"); kap.textContent = "";
    var ikili = {};
    l.forEach(function (x) {
      var metin = typeof x.veri === "string", b = document.createElement(metin ? "button" : "span");
      // Fotoğraf ve yazı tipleri tek tek değil, klasör ve adet olarak görünür.
      if (!metin) { var k = x.ad.split("/")[0]; if (ikili[k]) { ikili[k].n++; ikili[k].b.textContent = k + "/ (" + ikili[k].n + " dosya)"; return; } ikili[k] = { n: 1, b: b }; b.textContent = k + "/ (1 dosya)"; }
      else b.textContent = x.ad;
      if (metin) { b.type = "button"; b.setAttribute("aria-pressed", String(x === f)); b.addEventListener("click", function () { kodDosya = x.ad; $("kod-metin").scrollTop = 0; kodCiz(); }); }
      kap.appendChild(b);
    });
    var m = $("kod-metin"), yerim = m.scrollTop;
    SY.kodGoster(m, f.ad, f.veri);
    m.scrollTop = yerim;
    m.dataset.kod = f.veri;
  }

  var bekleyen = 0;
  function ciz() {
    clearTimeout(bekleyen);
    bekleyen = setTimeout(function () {
      onizle(); kodCiz();
      var d = { sablon: s.sablon, tema: s.tema, renk: s.renk, foto: s.foto, galeri: s.galeri, a: {} };
      ALANLAR.forEach(function (ad) { d.a[ad] = deger(ad); });
      try { localStorage.setItem(ANAHTAR, JSON.stringify(d)); }
      catch (e) { durum.textContent = "Fotoğraflar taslağa sığmadı; sayfayı kapatmadan siteni indir."; }
    }, 180);
    var eksik = YAZI[secili("yazi", YAZI, "sade")][2].some(function (k) { return SY.FONT[k].dosya.some(function (d) { return !(d in fontVeri); }); });
    if (eksik && !ciz.bekle) { ciz.bekle = true; yaziYukle().then(function () { ciz.bekle = false; if (Object.keys(fontVeri).length !== ciz.adet) { ciz.adet = Object.keys(fontVeri).length; ciz(); } }); }
  }

  // Satır düzenleyici: "Ad | açıklama" metni gizli alanda durur, kullanıcı ayrı kutular görür.
  var KUTU = {
    // Fiyat yazılmışsa başka şablona geçince de kutusu kalır.
    liste: function () { var e = SABLON[s.sablon].e.s; return e.length < 3 && satirlar(deger("liste"), 3).some(function (x) { return x[2]; }) ? e.concat("Fiyat") : e; },
    liste2: function () { return ["Ad", "Açıklama", "Yıl ya da fiyat"]; },
    rakam: function () { return ["Rakam (ör. 12 yıl)", "Neyin sayısı?"]; },
    yorum: function () { return ["Yorumu yapan", "Ne dedi?"]; },
    sss: function () { return ["Soru", "Cevap"]; },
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
        i.placeholder = e; i.setAttribute("aria-label", e); i.maxLength = 400; i.value = v[n] || "";
        if (n === 2) i.className = "sy-fiyat";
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
    document.getElementById("renk").value = s.renk || TEMA[s.tema][5];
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
    var eski = SABLON[s.sablon], yeni = SABLON[ad];
    // Renk, düzen, yazı tipi ve menü de kullanıcı dokunmadıysa şablona uyar.
    if (s.tema === eski.tema && !s.renk) s.tema = yeni.tema;
    ["duzen", "yazi", "menu"].forEach(function (k) { if (deger(k) === eski[k]) yaz(k, yeni[k]); });
    s.sablon = ad;
    ORNEKLI.forEach(function (k) { if (!deger(k) || deger(k) === (eski.v[k] || "")) yaz(k, yeni.v[k]); });
    isaretle(); kutulariKur(); ciz();
  }

  Object.keys(SABLON).forEach(function (k) {
    var b = document.createElement("button"), n = document.createElement("small");
    b.type = "button"; b.dataset.sablon = k; b.textContent = SABLON[k].ad;
    n.textContent = SABLON[k].not; b.appendChild(n);
    b.addEventListener("click", function () { sablonSec(k); });
    $("sablonlar").appendChild(b);
  });
  Object.keys(TEMA).forEach(function (k) {
    var b = document.createElement("button");
    b.type = "button"; b.dataset.tema = k; b.title = TEMA[k][0]; b.setAttribute("aria-label", TEMA[k][0]);
    b.style.background = "linear-gradient(135deg," + TEMA[k][1] + " 50%," + TEMA[k][5] + " 50%)";
    b.addEventListener("click", function () { s.tema = k; s.renk = ""; isaretle(); ciz(); });
    $("temalar").appendChild(b);
  });

  function basla(taslak) {
    s = Object.assign({}, BOS, { galeri: [] });
    form.reset();
    ORNEKLI.concat(["rakam", "yorum", "saat"]).forEach(function (k) { yaz(k, SABLON.kisisel.v[k]); });
    yaz("duzen", SABLON.kisisel.duzen);
    if (taslak && varMi(SABLON, taslak.sablon) && varMi(TEMA, taslak.tema)) {
      s.sablon = taslak.sablon; s.tema = taslak.tema;
      s.renk = RENK.test(taslak.renk) ? taslak.renk : "";
      s.foto = RESIM.test(taslak.foto) ? taslak.foto : "";
      s.galeri = (Array.isArray(taslak.galeri) ? taslak.galeri : []).filter(function (g) { return RESIM.test(g); }).slice(0, GALERI_EN_COK);
      ALANLAR.forEach(function (ad) { if (taslak.a && ad in taslak.a) yaz(ad, form.elements[ad].type === "checkbox" ? taslak.a[ad] : String(taslak.a[ad])); });
      [["duzen", SY.DUZEN, "orta"], ["yazi", YAZI, "sade"], ["kose", SY.KOSE, "yumusak"], ["dil", SY.DIL, "tr"]].forEach(function (x) { yaz(x[0], secili(x[0], x[1], x[2])); });
    }
    isaretle(); kutulariKur(); ciz();
  }

  $("renk").addEventListener("input", function (e) { s.renk = e.target.value; ciz(); });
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
  $("foto").addEventListener("change", function (e) {
    var dosya = e.target.files[0];
    if (!dosya) return;
    kucult(dosya, 1000).then(function (u) { s.foto = u; isaretle(); ciz(); durum.textContent = "Fotoğraf eklendi."; })
      .catch(function () { durum.textContent = ACILAMADI; });
  });
  $("galeri").addEventListener("change", function (e) {
    var dosyalar = Array.prototype.slice.call(e.target.files, 0, GALERI_EN_COK - s.galeri.length);
    var fazla = e.target.files.length > dosyalar.length;
    e.target.value = "";
    Promise.all(dosyalar.map(function (d) { return kucult(d, 1000); })).then(function (l) {
      s.galeri = s.galeri.concat(l).slice(0, GALERI_EN_COK); isaretle(); ciz();
      durum.textContent = fazla ? "Galeride en çok " + GALERI_EN_COK + " fotoğraf olabilir." : "Galeri güncellendi.";
    }).catch(function () { durum.textContent = ACILAMADI; });
  });

  // Daha önce indirilen siteyi geri yükler. Dosya yalnızca okunur, içindeki hiçbir kod çalıştırılmaz.
  function htmlOku(dosya) {
    return dosya.text().then(function (metin) {
      var d = new DOMParser().parseFromString(metin, "text/html"), veri = JSON.parse(d.getElementById("site-yap").textContent), f = d.querySelector("img.foto");
      veri.foto = f ? f.getAttribute("src") : "";
      veri.galeri = Array.prototype.map.call(d.querySelectorAll(".galeri img"), function (r) { return r.getAttribute("src"); });
      return veri;
    });
  }
  function zipOku(dosya) {
    return dosya.arrayBuffer().then(function (t) { return SY.zipOku(t, function (ad) { return /(^|\/)(site-yap\.json|resimler\/(foto|galeri-\d+)\.jpg)$/.test(ad); }); }).then(function (l) {
      var veri = null, resim = {};
      return Promise.all(Object.keys(l).map(function (ad) {
        if (/json$/.test(ad)) { veri = JSON.parse(new TextDecoder().decode(l[ad])); return null; }
        return base64(new Blob([l[ad]])).then(function (b) { resim[ad.replace(/^.*\/|\.jpg$/g, "")] = "data:image/jpeg;base64," + b; });
      })).then(function () {
        veri.foto = resim.foto || ""; veri.galeri = [];
        for (var i = 1; i <= GALERI_EN_COK; i++) if (resim["galeri-" + i]) veri.galeri.push(resim["galeri-" + i]);
        return veri;
      });
    });
  }
  $("ac").addEventListener("change", function (e) {
    var dosya = e.target.files[0];
    e.target.value = "";
    if (!dosya) return;
    (/\.zip$/i.test(dosya.name) ? zipOku(dosya) : htmlOku(dosya)).then(function (veri) {
      if (!veri || !varMi(SABLON, veri.sablon)) throw new Error("tanınmadı");
      basla(veri); durum.textContent = "Siten yüklendi, düzenleyebilirsin.";
    }).catch(function () { durum.textContent = "Bu dosya Site Yap ile yapılmamış ya da bozuk."; });
  });

  $("sasirt").addEventListener("click", function () {
    function baska(l, simdiki) { l = Object.keys(l).filter(function (x) { return x !== simdiki; }); return l[Math.floor(Math.random() * l.length)]; }
    s.renk = ""; s.tema = baska(TEMA, s.tema);
    yaz("yazi", baska(YAZI, deger("yazi"))); yaz("duzen", baska(SY.DUZEN, deger("duzen"))); yaz("kose", baska(SY.KOSE, deger("kose")));
    isaretle(); ciz();
  });
  $("foto-sil").addEventListener("click", function () { s.foto = ""; $("foto").value = ""; isaretle(); ciz(); });

  // Örnek yazılar yanlışlıkla yayınlanmasın.
  var ORNEK_AD = { baslik: "başlık", alt: "kısa açıklama", hakkinda: "hakkında yazısı", liste: "liste", liste2: "ikinci liste", beceri: "beceriler", sss: "sorular", baglanti: "bağlantılar" };
  function ornekSor() {
    var v = SABLON[s.sablon].v, k = Object.keys(ORNEK_AD).filter(function (a) { return v[a] && deger(a) === v[a]; }).map(function (a) { return ORNEK_AD[a]; });
    return !k.length || window.confirm("Şunlar hâlâ örnek yazı: " + k.join(", ") + ". Yine de indirilsin mi?");
  }
  function kaydet(blob, ad) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = ad;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  $("indir").addEventListener("click", function () {
    if (ornekSor()) yaziYukle().then(function () { kaydet(SY.zipYap(siteKur(true)), "web-sitem.zip"); durum.textContent = "web-sitem.zip indirildi. ZIP'i çıkar, index.html dosyasına çift tıkla: siten bilgisayarında açılır."; });
  });
  $("indir-tek").addEventListener("click", function () {
    if (ornekSor()) yaziYukle().then(function () { kaydet(new Blob([siteKur(false)], { type: "text/html" }), "index.html"); durum.textContent = "index.html indirildi. Sıradaki adım aşağıda: yayınla."; });
  });
  $("kopyala").addEventListener("click", function () {
    var kod = $("kod-metin").dataset.kod || "";
    if (!navigator.clipboard) { durum.textContent = "Bu tarayıcı kopyalamaya izin vermiyor."; return; }
    navigator.clipboard.writeText(kod).then(function () { durum.textContent = "Kod kopyalandı."; }, function () { durum.textContent = "Kopyalanamadı."; });
  });
  $("sifirla").addEventListener("click", function () {
    if (!window.confirm("Yazdıkların silinsin ve örneğe dönülsün mü?")) return;
    try { localStorage.removeItem(ANAHTAR); } catch (e) {}
    basla(null);
  });

  document.querySelectorAll("[data-gorunum]").forEach(function (b) {
    b.addEventListener("click", function () {
      kodAcik = b.dataset.gorunum === "kod";
      document.querySelectorAll("[data-gorunum]").forEach(function (x) { x.classList.toggle("sy-acik", x === b); x.setAttribute("aria-pressed", String(x === b)); });
      $("cerceve").hidden = kodAcik; $("kod").hidden = !kodAcik; $("cihazlar").hidden = kodAcik;
      kodCiz();
    });
  });

  /* Aracın kendisini tek dosya olarak indirir; internet olmadan çift tıklayıp kullanılır. */
  $("cevrimdisi").addEventListener("click", function () {
    durum.textContent = ""; $("cevrimdisi-durum").textContent = "Hazırlanıyor…";
    var kok = "https://serkan737526.github.io/";
    function metin(yol) { return getir(yol).then(function (r) { return r.text(); }); }
    var JS = ["../assets/site.js", "tasarim.js", "kod.js", "app.js", "rehber.js"];
    fontYukle(Object.keys(SY.FONT)).then(function () { return Promise.all([metin("./"), metin("../assets/style.css"), metin("stil.css")].concat(JS.map(metin))); }).then(function (l) {
      var css = (l[1] + "\n" + l[2]).replace(/url\("fonts\/([\w-]+)\.woff2"\)/g, function (t, ad) { return fontVeri[ad] ? "url(data:font/woff2;base64," + fontVeri[ad] + ")" : t; });
      var js = l.slice(3).map(function (k) { return k.replace(/<\/script/gi, "<\\/script"); });
      var h = l[0].replace(/\s*<script [^>]*><\/script>/g, "").replace(/\s*<link rel="(stylesheet|canonical|icon)"[^>]*>/g, "")
        .replace(/content="default-src[^"]*"/, "content=\"default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-src 'self' about:; base-uri 'none'; form-action 'none'\"")
        .replace(/(href|data-share)="(\.\.\/|\.\/)([^"]*)"/g, function (t, o, k, y) { return o + '="' + kok + (k === "./" ? "site-yap/" : "") + y + '"'; })
        .replace("<body>", '<body class="cevrimdisi">')
        .replace("</head>", function () { return "<style>" + css + "</style>\n</head>"; })
        .replace("</body>", function () { return '<script type="application/json" id="yazi-verisi">' + JSON.stringify(fontVeri) + "</scr" + "ipt>\n" + js.map(function (k) { return "<script>" + k + "</scr" + "ipt>"; }).join("\n") + "\n</body>"; });
      kaydet(new Blob([h], { type: "text/html" }), "site-yap-cevrimdisi.html");
      $("cevrimdisi-durum").textContent = "İndirildi. site-yap-cevrimdisi.html dosyasına çift tıkla.";
    }).catch(function () { $("cevrimdisi-durum").textContent = "Hazırlanamadı. İnternetini kontrol edip yeniden dene."; });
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
})(window.SY);
