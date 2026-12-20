// Bedava Oyun Radarı: veri.json'u okur, kartları çizer, geri sayımları canlı tutar.
(function () {
  "use strict";

  // Veri, sitenin ana dalını kirletmemek için ayrı bir daldan okunur. Olmazsa yerel kopya.
  var UZAK = "https://raw.githubusercontent.com/SERKAN737526/serkan737526.github.io/bedava-oyunlar-veri/veri.json";
  var YEREL = "veri.json";
  var YENILE_MS = 10 * 60 * 1000;

  var MAGAZA = {
    steam: { ad: "Steam", renk: "var(--steam)" },
    epic: { ad: "Epic Games", renk: "var(--epic)" },
    gog: { ad: "GOG", renk: "var(--gog)" },
    itch: { ad: "itch.io", renk: "var(--itch)" },
    ubisoft: { ad: "Ubisoft", renk: "var(--diger)" },
    ea: { ad: "EA app", renk: "var(--diger)" },
    microsoft: { ad: "Microsoft Store", renk: "var(--diger)" },
    stove: { ad: "STOVE", renk: "var(--diger)" },
    indiegala: { ad: "IndieGala", renk: "var(--diger)" },
    diger: { ad: "Diğer site", renk: "var(--diger)" },
    bilinmiyor: { ad: "Bilinmiyor", renk: "var(--diger)" }
  };
  // Genel bir "oyun kolu" simgesi: mağaza logolarını kopyalamamak için hepsinde aynı biçim, mağaza rengiyle.
  var SIMGE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 6h9a5.5 5.5 0 0 1 5.3 7l-1.2 4.3a2.6 2.6 0 0 1-4.4 1.1L14 16h-4l-2.2 2.4a2.6 2.6 0 0 1-4.4-1.1L2.2 13A5.5 5.5 0 0 1 7.5 6Zm-.5 3v1.5H5.5V12H7v1.5h1.5V12H10v-1.5H8.5V9H7Zm9.8.2a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Zm-2 2.4a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Z"/></svg>';

  var durum = { veri: null, magaza: "hepsi", sirala: "bitis" };
  var $ = function (s) { return document.querySelector(s); };

  var tlBicim = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 });
  var tlYuvarlak = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });
  var usdBicim = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
  var tarihBicim = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

  function tlKarsiligi(f) {
    if (!f) return null;
    if (f.para === "TRY") return f.tutar;
    var kur = durum.veri && durum.veri.kur && durum.veri.kur.USD_TRY;
    if (f.para === "USD" && kur) return f.tutar * kur;
    return null;
  }

  function fiyatYazisi(f) {
    if (!f) return { eski: "", alt: "Normal fiyat bilinmiyor" };
    if (f.para === "TRY") return { eski: tlBicim.format(f.tutar), alt: f.kaynak + (f.yaklasik ? " · yaklaşık" : "") };
    var tl = tlKarsiligi(f);
    var eski = f.para === "USD" ? usdBicim.format(f.tutar) : f.tutar + " " + f.para;
    var alt = (tl ? "≈ " + tlBicim.format(tl) + " · " : "") + f.kaynak;
    return { eski: eski, alt: alt };
  }

  function kalanYazi(ms) {
    if (ms <= 0) return "Süresi doldu";
    var dk = Math.floor(ms / 60000), sa = Math.floor(dk / 60), gun = Math.floor(sa / 24);
    if (gun >= 2) return gun + " gün " + (sa % 24) + " saat";
    if (sa >= 1) return sa + " sa " + (dk % 60) + " dk";
    var sn = Math.floor(ms / 1000) % 60;
    return dk + " dk " + (sn < 10 ? "0" : "") + sn + " sn";
  }

  function oncedenYazi(iso) {
    var fark = Date.now() - new Date(iso).getTime();
    var dk = Math.round(fark / 60000);
    if (dk < 1) return "az önce";
    if (dk < 60) return dk + " dk önce";
    var sa = Math.round(dk / 60);
    if (sa < 24) return sa + " saat önce";
    return Math.round(sa / 24) + " gün önce";
  }

  function gecerliOyunlar() {
    var simdi = Date.now();
    return (durum.veri.dogrulandi || []).filter(function (o) {
      return !o.bitis || new Date(o.bitis).getTime() > simdi;
    });
  }

  // ---------------------------------------------------------------- çizim
  function ozetCiz(liste) {
    $("#oz-adet").textContent = liste.length;
    var toplam = 0, yaklasik = false;
    liste.forEach(function (o) {
      var tl = tlKarsiligi(o.normal_fiyat);
      if (tl) { toplam += tl; if (o.normal_fiyat.para !== "TRY" || o.normal_fiyat.yaklasik) yaklasik = true; }
    });
    $("#oz-deger").innerHTML = "";
    $("#oz-deger").append(toplam ? tlYuvarlak.format(toplam) : "–");
    if (yaklasik) { var s = document.createElement("small"); s.textContent = "yaklaşık, TCMB kuruyla"; $("#oz-deger").append(s); }

    var bitenler = liste.filter(function (o) { return o.bitis; }).sort(function (a, b) { return a.bitis < b.bitis ? -1 : 1; });
    $("#oz-ilk").textContent = bitenler.length ? kalanYazi(new Date(bitenler[0].bitis) - Date.now()) : "–";
    $("#oz-ilk").dataset.bitis = bitenler.length ? bitenler[0].bitis : "";
    var m = {};
    liste.forEach(function (o) { m[o.magaza] = 1; });
    $("#oz-magaza").textContent = Object.keys(m).length;
  }

  function cipleriCiz(liste) {
    var kutu = $("#magaza-cipleri");
    var say = {};
    liste.forEach(function (o) { say[o.magaza] = (say[o.magaza] || 0) + 1; });
    kutu.innerHTML = "";
    var secenekler = [["hepsi", "Hepsi", liste.length]].concat(Object.keys(say).sort().map(function (k) { return [k, (MAGAZA[k] || MAGAZA.diger).ad, say[k]]; }));
    if (durum.magaza !== "hepsi" && !say[durum.magaza]) durum.magaza = "hepsi";
    secenekler.forEach(function (s) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "r-cip"; b.dataset.magaza = s[0];
      b.setAttribute("aria-pressed", String(durum.magaza === s[0]));
      if (s[0] !== "hepsi") b.style.setProperty("--renk", (MAGAZA[s[0]] || MAGAZA.diger).renk);
      var nokta = document.createElement("i"); var ad = document.createTextNode(s[1] + " "); var n = document.createElement("b"); n.textContent = s[2];
      b.append(nokta, ad, n);
      kutu.append(b);
    });
  }

  function gorselBagla(a, img, url, baslik) {
    function yedek() {
      a.classList.add("yedek");
      if (!a.querySelector(".r-yedek-ad")) { var d = document.createElement("span"); d.className = "r-yedek-ad"; d.textContent = baslik; a.append(d); }
    }
    if (!url) { yedek(); return; }
    img.addEventListener("error", yedek, { once: true });
    img.src = url;
  }

  function kartCiz(o, i) {
    var t = $("#kart-sablon").content.firstElementChild.cloneNode(true);
    var m = MAGAZA[o.magaza] || MAGAZA.diger;
    t.dataset.magaza = o.magaza;
    t.style.setProperty("--sira", i);
    var a = t.querySelector(".r-gorsel");
    a.href = o.link; a.setAttribute("aria-label", o.baslik + " mağaza sayfası");
    gorselBagla(a, a.querySelector("img"), o.gorsel, o.baslik);
    t.querySelector(".r-magaza").innerHTML = SIMGE;
    t.querySelector(".r-magaza").append(m.ad);
    var tur = t.querySelector(".r-tur");
    tur.textContent = o.tur || "Oyun";
    if (o.tur === "Eklenti") tur.classList.add("eklenti");

    t.querySelector(".r-baslik").textContent = o.baslik;
    var ana = [];
    if (o.ana_oyun) ana.push(o.ana_oyun + " için eklenti");
    if (o.turler) ana.push(o.turler);
    t.querySelector(".r-ana").textContent = ana.join(" · ");
    var ac = t.querySelector(".r-aciklama");
    ac.textContent = (o.aciklama || "") + (o.talep_notu ? (o.aciklama ? " " : "") + o.talep_notu : "");
    if (o.aciklama_dil === "en") ac.lang = "en";
    if (o.makine_cevirisi) {
      var mc = document.createElement("span");
      mc.className = "r-mc"; mc.textContent = "Otomatik çeviri"; mc.tabIndex = 0;
      mc.title = "Açık kaynak bir modelle otomatik çevrildi. Orijinal: " + (o.aciklama_orijinal || "");
      ac.prepend(mc);
    }
    rozetleriCiz(t.querySelector(".r-rozetler"), o);

    var f = fiyatYazisi(o.normal_fiyat);
    t.querySelector(".r-eski").textContent = f.eski;
    t.querySelector(".r-cevir").textContent = f.alt;
    var yeni = t.querySelector(".r-yeni"), etiket = document.createElement("em");
    etiket.textContent = "Bedava";
    yeni.textContent = o.simdiki_fiyat && o.simdiki_fiyat.para === "USD" ? "0 $" : "0 TL";
    yeni.append(etiket);

    var sure = t.querySelector(".r-sure");
    if (o.bitis) {
      sure.dataset.bitis = o.bitis;
      if (o.baslangic) sure.dataset.baslangic = o.baslangic;
      t.querySelector(".r-tarih").textContent = "Son gün: " + tarihBicim.format(new Date(o.bitis));
    } else {
      t.querySelector(".r-geri").textContent = "Belirtilmemiş";
      t.querySelector(".r-tarih").textContent = "Mağaza bitiş tarihi vermiyor";
      t.querySelector(".r-cubuk").hidden = true;
    }
    var d = t.querySelector(".r-dogru");
    d.dataset.kaynak = "Kaynak: " + o.dogrulama;
    var al = t.querySelector(".r-al");
    al.href = o.link;
    return t;
  }

  var sayiBicim = new Intl.NumberFormat("tr-TR");
  function rozet(etiket, metin, sinif, link, ipucu) {
    var el = document.createElement(link ? "a" : "span");
    el.className = "r-rozet " + (sinif || "");
    if (link) { el.href = link; el.target = "_blank"; el.rel = "noopener"; }
    if (ipucu) el.title = ipucu;
    if (etiket) { var b = document.createElement("b"); b.textContent = etiket; el.append(b); }
    el.append(document.createTextNode(metin));
    return el;
  }

  function rozetleriCiz(kutu, o) {
    var d = o.diller;
    if (d) {
      var kaynak = "Kaynak: " + d.kaynak + (d.kaynak === "Steam sürümüne göre" ? " (bu mağazadaki sürüm farklı olabilir)" : "");
      if (d.turkce) kutu.append(rozet("TR", d.seslendirme ? "Türkçe + seslendirme" : "Türkçe var", "tr-var", null, kaynak));
      else kutu.append(rozet("TR", "Türkçe yok", "tr-yok", null, kaynak));
    }
    (o.puanlar || []).forEach(function (p) {
      var karsilik = o.magaza !== "steam" && p.kaynak !== "GOG kullanıcıları" ? " · Steam sürümünün puanı" : "";
      if (p.kaynak === "Steam kullanıcıları") {
        var sinif = p.yuzde >= 80 ? "iyi" : p.yuzde >= 70 ? "orta-iyi" : p.yuzde >= 40 ? "orta" : "kotu";
        kutu.append(rozet("%" + p.yuzde, p.etiket, "puan " + sinif, p.link,
          "Steam kullanıcı incelemeleri: " + sayiBicim.format(p.adet) + " incelemenin %" + p.yuzde + "'i olumlu" + karsilik));
      } else if (p.kaynak === "Metacritic") {
        var s2 = p.puan >= 75 ? "iyi" : p.puan >= 50 ? "orta" : "kotu";
        kutu.append(rozet(String(p.puan), "Metacritic", "mc " + s2, p.link, "Metacritic eleştirmen puanı (100 üzerinden)" + karsilik));
      } else if (p.kaynak === "GOG kullanıcıları") {
        kutu.append(rozet("★ " + String(p.puan).replace(".", ",") + "/5", "GOG", "puan gog", p.link,
          "GOG kullanıcı puanı, " + sayiBicim.format(p.adet) + " değerlendirme"));
      }
    });
    if (!kutu.children.length) kutu.remove();
  }

  function sirala(liste) {
    var k = liste.slice();
    if (durum.sirala === "deger") k.sort(function (a, b) { return (tlKarsiligi(b.normal_fiyat) || 0) - (tlKarsiligi(a.normal_fiyat) || 0); });
    else if (durum.sirala === "yeni") k.sort(function (a, b) { return (b.baslangic || "") < (a.baslangic || "") ? -1 : 1; });
    else k.sort(function (a, b) { return (a.bitis || "9999") < (b.bitis || "9999") ? -1 : 1; });
    return k;
  }

  function kartlariCiz() {
    var hepsi = gecerliOyunlar();
    ozetCiz(hepsi);
    cipleriCiz(hepsi);
    var liste = sirala(hepsi.filter(function (o) { return durum.magaza === "hepsi" || o.magaza === durum.magaza; }));
    var kutu = $("#kartlar");
    kutu.innerHTML = "";
    liste.forEach(function (o, i) { kutu.append(kartCiz(o, i)); });
    $("#bos").hidden = liste.length > 0;
    saatiIslet();
  }

  function yakindaCiz() {
    var liste = (durum.veri.yakinda || []).filter(function (o) { return new Date(o.baslangic) > Date.now(); });
    $("#yakinda-bolum").hidden = !liste.length;
    var kutu = $("#yakinda"); kutu.innerHTML = "";
    liste.forEach(function (o) {
      var k = document.createElement("article");
      k.className = "r-yk" + (o.gizemli ? " gizemli" : "");
      var g = document.createElement("div"); g.className = "r-yk-gorsel";
      if (o.gorsel) { var im = document.createElement("img"); im.alt = ""; im.loading = "lazy"; im.referrerPolicy = "no-referrer"; im.src = o.gorsel; g.append(im); }
      var y = document.createElement("div");
      var h = document.createElement("h3"); h.textContent = o.baslik;
      var p1 = document.createElement("p"); p1.textContent = (MAGAZA[o.magaza] || MAGAZA.diger).ad + " · " + tarihBicim.format(new Date(o.baslangic)) + "'da açılır";
      var p2 = document.createElement("p"); p2.innerHTML = "Başlamasına <span class=\"r-yk-geri\"></span>";
      p2.querySelector("span").dataset.hedef = o.baslangic;
      y.append(h, p1, p2); k.append(g, y); kutu.append(k);
    });
  }

  function supheliCiz() {
    var liste = durum.veri.dogrulanamadi || [];
    $("#supheli-bolum").hidden = !liste.length;
    $("#supheli-adet").textContent = "(" + liste.length + ")";
    var ul = $("#supheli"); ul.innerHTML = "";
    liste.forEach(function (o) {
      var li = document.createElement("li");
      var im = document.createElement("img"); im.alt = ""; im.loading = "lazy"; im.referrerPolicy = "no-referrer";
      if (o.gorsel) im.src = o.gorsel;
      var d = document.createElement("div");
      var b = document.createElement("b"); b.textContent = o.baslik;
      var s = document.createElement("span");
      var parca = [(MAGAZA[o.magaza] || MAGAZA.diger).ad];
      if (o.normal_fiyat) parca.push("normalde ~" + usdBicim.format(o.normal_fiyat.tutar));
      parca.push(o.neden);
      s.textContent = parca.join(" · ");
      d.append(b, s);
      var a = document.createElement("a"); a.href = o.link; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Kendin kontrol et →";
      li.append(im, d, a); ul.append(li);
    });
  }

  // ---------------------------------------------------------------- saat
  var saatId = null;
  function tik() {
    var simdi = Date.now(), bitenVar = false;
    document.querySelectorAll(".r-sure[data-bitis]").forEach(function (el) {
      var bit = new Date(el.dataset.bitis).getTime(), kalan = bit - simdi;
      var g = el.querySelector(".r-geri");
      g.textContent = kalanYazi(kalan);
      g.classList.toggle("acil", kalan < 6 * 3600 * 1000);
      if (kalan <= 0) bitenVar = true;
      var bas = el.dataset.baslangic ? new Date(el.dataset.baslangic).getTime() : null;
      var cubuk = el.closest(".r-kart").querySelector(".r-cubuk i");
      if (bas && bit > bas) cubuk.style.setProperty("--doluluk", Math.min(100, Math.max(0, (simdi - bas) / (bit - bas) * 100)).toFixed(2) + "%");
      else cubuk.parentElement.hidden = true;
    });
    document.querySelectorAll(".r-yk-geri").forEach(function (el) { el.textContent = kalanYazi(new Date(el.dataset.hedef) - simdi); });
    var ilk = $("#oz-ilk");
    if (ilk.dataset.bitis) ilk.textContent = kalanYazi(new Date(ilk.dataset.bitis) - simdi);
    if (durum.veri) $("#canli-yazi").textContent = "Canlı · son kontrol " + oncedenYazi(durum.veri.son_kontrol);
    if (bitenVar) kartlariCiz(); // süresi dolan kart anında kalksın
  }
  function saatiIslet() { if (!saatId) saatId = setInterval(tik, 1000); tik(); }

  // ---------------------------------------------------------------- veri
  function getir(url) {
    return fetch(url + (url.indexOf("?") < 0 ? "?" : "&") + "t=" + Math.floor(Date.now() / 300000), { cache: "no-store" })
      .then(function (y) { if (!y.ok) throw new Error(y.status); return y.json(); });
  }

  function yukle() {
    var yayinda = /github\.io$/.test(location.hostname);
    var ilk = yayinda ? UZAK : YEREL, ikinci = yayinda ? YEREL : UZAK;
    return getir(ilk).catch(function () { return getir(ikinci); }).then(function (v) {
      durum.veri = v;
      $("#canli").classList.remove("hata");
      var sk = new Date(v.son_kontrol);
      $("#son-kontrol").textContent = "Son kontrol: " + tarihBicim.format(sk) + (v.kur ? " · 1 $ = " + v.kur.USD_TRY.toLocaleString("tr-TR") + " TL (TCMB, " + v.kur.tarih + ")" : "");
      kartlariCiz(); yakindaCiz(); supheliCiz();
      // Veri 3 saatten eskiyse dürüstçe söyle
      if (Date.now() - sk.getTime() > 3 * 3600 * 1000) {
        $("#canli").classList.add("hata");
      }
    }).catch(function () {
      $("#canli").classList.add("hata");
      $("#canli-yazi").textContent = "Veriye şu an ulaşılamadı, birazdan yeniden denenecek";
      $("#kartlar").innerHTML = "";
      $("#bos").hidden = false;
    });
  }

  document.addEventListener("click", function (e) {
    var c = e.target.closest(".r-cip");
    if (!c) return;
    durum.magaza = c.dataset.magaza;
    kartlariCiz();
  });
  $("#sirala").addEventListener("change", function (e) { durum.sirala = e.target.value; kartlariCiz(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) yukle(); });

  yukle();
  setInterval(yukle, YENILE_MS);
})();
