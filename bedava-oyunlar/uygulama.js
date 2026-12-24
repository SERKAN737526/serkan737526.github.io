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

  var durum = { veri: null, magaza: "hepsi", sirala: "bitis", sekme: "bedava", tur: "", puan: 0 };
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
  function kurKaynagi() {
    var k = (durum.veri && durum.veri.kur && durum.veri.kur.kaynak) || "TCMB";
    return /^TCMB/.test(k) ? "TCMB" : "Avrupa Merkez Bankası";
  }

  function ozetCiz(liste) {
    $("#oz-adet").textContent = liste.length;
    var toplam = 0, yaklasik = false;
    liste.forEach(function (o) {
      var tl = tlKarsiligi(o.normal_fiyat);
      if (tl) { toplam += tl; if (o.normal_fiyat.para !== "TRY" || o.normal_fiyat.yaklasik) yaklasik = true; }
    });
    $("#oz-deger").innerHTML = "";
    $("#oz-deger").append(toplam ? tlYuvarlak.format(toplam) : "–");
    if (yaklasik) { var s = document.createElement("small"); s.textContent = "yaklaşık, " + kurKaynagi() + " kuruyla"; $("#oz-deger").append(s); }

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
    t._oyun = o;
    t.tabIndex = 0;
    t.setAttribute("aria-label", o.baslik + ": ayrıntılar için üzerine gel ya da dokun");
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
    t.querySelector(".r-gecmis").textContent = gecmisYazi(o);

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

  // Türler farklı mağazalardan farklı dilde gelir: hepsini Steam'in Türkçe adlarına çevir
  var TUR_TR = { action: "Aksiyon", adventure: "Macera", strategy: "Strateji", indie: "Bağımsız", rpg: "RYO", "role-playing": "RYO",
    simulation: "Simülasyon", puzzle: "Bulmaca", horror: "Korku", "analog-horror": "Korku", "psychological-horror": "Korku", casual: "Basit Eğlence",
    fantasy: "Fantastik", platformer: "Platform", shooter: "Nişancı", "first-person": "Birinci Şahıs", racing: "Yarış", sports: "Spor",
    "real-time": "Gerçek Zamanlı", "turn-based": "Sıra Tabanlı", survival: "Hayatta Kalma", "visual novel": "Görsel Roman",
    sandbox: "Sandbox", "open world": "Açık Dünya", atmospheric: "Atmosferik", "sci-fi": "Bilim Kurgu", clicker: "Tıklama", "3d": null, "2d": null };
  function turleri(o) {
    return (Array.isArray(o.turler) ? o.turler : String(o.turler || "").split(",")).map(function (t) {
      var ham = String(t || "").trim(); if (!ham) return null;
      var k = ham.toLowerCase();
      return Object.prototype.hasOwnProperty.call(TUR_TR, k) ? TUR_TR[k] : ham.charAt(0).toLocaleUpperCase("tr") + ham.slice(1);
    }).filter(Boolean);
  }
  // Oyunun en güvenilir puanı, 100 üzerinden: önce Steam kullanıcı yüzdesi, sonra GOG (5 üzerinden ×20), sonra Metacritic
  function puanYuzde(o) {
    var p = o.puanlar || [], b;
    b = p.filter(function (x) { return x.kaynak === "Steam kullanıcıları"; })[0]; if (b) return b.yuzde;
    b = p.filter(function (x) { return x.kaynak === "GOG kullanıcıları"; })[0]; if (b) return Math.round(b.puan * 20);
    b = p.filter(function (x) { return x.kaynak === "Metacritic"; })[0]; if (b) return b.puan;
    return null;
  }

  function sirala(liste) {
    var k = liste.slice();
    var deger = function (o) { return tlKarsiligi(o.normal_fiyat) || 0; };
    if (durum.sirala === "deger") k.sort(function (a, b) { return deger(b) - deger(a); });
    else if (durum.sirala === "puan") k.sort(function (a, b) { return (puanYuzde(b) || -1) - (puanYuzde(a) || -1); });
    else if (durum.sirala === "yeni") k.sort(function (a, b) { return (b.baslangic || "") < (a.baslangic || "") ? -1 : 1; });
    else if (durum.sekme === "indirim") k.sort(function (a, b) { return b.indirim - a.indirim || deger(b) - deger(a); });
    else k.sort(function (a, b) { return (a.bitis || "9999") < (b.bitis || "9999") ? -1 : 1; });
    return k;
  }

  function sekmeListesi() {
    if (durum.sekme === "indirim") return durum.veri.indirimler || [];
    if (durum.sekme === "arsiv") return durum.veri.arsiv || [];
    return gecerliOyunlar();
  }

  function suz(liste) {
    return liste.filter(function (o) {
      if (durum.magaza !== "hepsi" && o.magaza !== durum.magaza) return false;
      if (durum.tur && turleri(o).indexOf(durum.tur) < 0) return false;
      if (durum.puan && !((puanYuzde(o) || 0) >= durum.puan)) return false;
      return true;
    });
  }

  function turSeceneginiCiz(liste) {
    var say = {};
    liste.forEach(function (o) { turleri(o).forEach(function (t) { say[t] = (say[t] || 0) + 1; }); });
    var turler = Object.keys(say).sort(function (a, b) { return say[b] - say[a] || a.localeCompare(b, "tr"); });
    if (durum.tur && !say[durum.tur]) durum.tur = "";
    var sec = $("#tur");
    sec.innerHTML = "";
    var h = document.createElement("option"); h.value = ""; h.textContent = "Hepsi"; sec.append(h);
    turler.forEach(function (t) { var op = document.createElement("option"); op.value = t; op.textContent = t + " (" + say[t] + ")"; sec.append(op); });
    sec.value = durum.tur;
    $("#tur-kutu").hidden = !turler.length;
  }

  function epicSayaciCiz() {
    var yk = (durum.veri.yakinda || []).filter(function (o) { return o.magaza === "epic" && new Date(o.baslangic) > Date.now(); })
      .sort(function (a, b) { return a.baslangic < b.baslangic ? -1 : 1; })[0];
    $("#epic-sayac").hidden = !yk;
    if (!yk) return;
    $("#epic-sayac").dataset.hedef = yk.baslangic;
    $("#epic-ne").textContent = yk.gizemli ? "Gizemli oyun, açılınca belli olacak" : yk.baslik;
    var ik = $("#epic-sayac .r-epic-ikon");
    ik.style.backgroundImage = yk.gorsel && !yk.gizemli ? 'url("' + yk.gorsel.replace(/["\\]/g, "") + '")' : "";
    ik.classList.toggle("resimli", !!(yk.gorsel && !yk.gizemli));
    $("#epic-geri").textContent = kalanYazi(new Date(yk.baslangic) - Date.now());
  }

  function ciz() {
    if (typeof buyukKapat === "function") buyukKapat(true);
    var bedava = gecerliOyunlar();
    ozetCiz(bedava);
    $("#sk-bedava").textContent = bedava.length;
    $("#sk-indirim").textContent = (durum.veri.indirimler || []).length;
    $("#sk-arsiv").textContent = (durum.veri.arsiv || []).length;
    document.querySelectorAll(".r-sekme").forEach(function (b) { b.setAttribute("aria-selected", String(b.dataset.sekme === durum.sekme)); });
    ["bedava", "indirim", "arsiv"].forEach(function (k) { $("#panel-" + k).hidden = k !== durum.sekme; });
    var sirala2 = $("#sirala");
    sirala2.querySelector('option[value="bitis"]').textContent = durum.sekme === "indirim" ? "En büyük indirim" : durum.sekme === "arsiv" ? "En son biten" : "Önce bitecekler";
    epicSayaciCiz();

    var hepsi = sekmeListesi();
    cipleriCiz(hepsi);
    turSeceneginiCiz(hepsi);
    var liste = suz(hepsi);
    if (durum.sekme === "indirim") indirimleriCiz(sirala(liste));
    else if (durum.sekme === "arsiv") arsiviCiz(durum.sirala === "bitis" ? liste : sirala(liste));
    else {
      var kutu = $("#kartlar");
      kutu.innerHTML = "";
      sirala(liste).forEach(function (o, i) { kutu.append(kartCiz(o, i)); });
      $("#bos").hidden = liste.length > 0;
      $("#bos").textContent = bedava.length ? "Bu süzgeçlere uyan bedava oyun yok." : "Şu an doğrulanmış bedava oyun yok. Bir sonraki kontrolde yeniden bakılacak.";
    }
    saatiIslet();
  }
  var kartlariCiz = ciz;

  function fiyatSatiri(o) {
    var d = document.createElement("div"); d.className = "r-i-fiyat";
    var eski = document.createElement("s"); eski.textContent = fiyatYazisi(o.normal_fiyat).eski;
    var yeni = document.createElement("b");
    var sf = o.simdiki_fiyat;
    yeni.textContent = sf.para === "TRY" ? tlBicim.format(sf.tutar) : usdBicim.format(sf.tutar);
    d.append(eski, yeni);
    if (sf.para !== "TRY") { var tl = tlKarsiligi(sf); if (tl) { var k = document.createElement("small"); k.textContent = "≈ " + tlBicim.format(tl); d.append(k); } }
    return d;
  }

  function indirimleriCiz(liste) {
    var kutu = $("#indirimler"); kutu.innerHTML = "";
    liste.slice(0, 90).forEach(function (o, i) {
      var a = document.createElement("a");
      a.className = "r-indirim"; a.href = o.link; a.target = "_blank"; a.rel = "noopener";
      a.dataset.magaza = o.magaza; a.style.setProperty("--sira", Math.min(i, 20));
      var g = document.createElement("div"); g.className = "r-i-gorsel";
      var im = document.createElement("img"); im.alt = ""; im.loading = "lazy"; im.referrerPolicy = "no-referrer";
      im.addEventListener("error", function () { g.classList.add("yedek"); g.dataset.ad = o.baslik; }, { once: true });
      if (o.gorsel) im.src = o.gorsel; else { g.classList.add("yedek"); g.dataset.ad = o.baslik; }
      var yuzde = document.createElement("span"); yuzde.className = "r-i-yuzde"; yuzde.textContent = "-%" + o.indirim;
      var mz = document.createElement("span"); mz.className = "r-magaza"; mz.innerHTML = SIMGE; mz.append((MAGAZA[o.magaza] || MAGAZA.diger).ad);
      g.append(im, yuzde, mz);
      var gv = document.createElement("div"); gv.className = "r-i-govde";
      var h = document.createElement("h3"); h.textContent = o.baslik;
      var rz = document.createElement("div"); rz.className = "r-rozetler"; gv.append(h, rz); rozetleriCiz(rz, o);
      gv.append(fiyatSatiri(o));
      a.append(g, gv); kutu.append(a);
    });
    $("#indirim-bos").hidden = liste.length > 0;
  }

  var gunBicim = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
  function arsiviCiz(liste) {
    var kutu = $("#arsiv"); kutu.innerHTML = "";
    if (durum.veri.arsiv_baslangic) $("#arsiv-alt").textContent = "Süresi biten bedava oyunlar. Silinmez, burada tarihiyle kalır. Kayıtlar " + gunBicim.format(new Date(durum.veri.arsiv_baslangic)) + " tarihinden beri tutuluyor.";
    liste.forEach(function (o) {
      var li = document.createElement("li"); li.dataset.magaza = o.magaza;
      var im = document.createElement("img"); im.alt = ""; im.loading = "lazy"; im.referrerPolicy = "no-referrer";
      if (o.gorsel) im.src = o.gorsel;
      else im.style.visibility = "hidden";
      im.addEventListener("error", function () { im.style.visibility = "hidden"; }, { once: true });
      var d = document.createElement("div");
      var b = document.createElement("b"); b.textContent = o.baslik;
      var sp = document.createElement("span");
      var parca = [(MAGAZA[o.magaza] || MAGAZA.diger).ad];
      if (o.normal_fiyat && typeof o.normal_fiyat === "object" && o.normal_fiyat.tutar) { var f = fiyatYazisi(o.normal_fiyat); parca.push("normalde " + f.eski + (o.normal_fiyat.para !== "TRY" && tlKarsiligi(o.normal_fiyat) ? " (≈ " + tlYuvarlak.format(tlKarsiligi(o.normal_fiyat)) + ")" : "")); }
      if (o.toplam_sayi > 1) parca.push("kayıtlarımızda " + o.toplam_sayi + " kez bedava oldu");
      sp.textContent = parca.join(" · ");
      d.append(b, sp);
      var t = document.createElement("time"); t.dateTime = o.bitti; t.textContent = gunBicim.format(new Date(o.bitti)) + "'de bitti";
      var a = document.createElement("a"); a.href = o.link; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Mağaza sayfası →";
      li.append(im, d, t, a); kutu.append(li);
    });
    $("#arsiv-bos").hidden = liste.length > 0;
  }

  function gecmisYazi(o) {
    var g = o.gecmis;
    if (!g) return "";
    if (!g.onceki_sayi) {
      var bas = durum.veri && durum.veri.arsiv_baslangic;
      return bas ? gunBicim.format(new Date(bas)) + " tarihinden beri tuttuğumuz kayıtlarda önceki bedavası yok." : "";
    }
    return "Kayıtlarımıza göre daha önce " + g.onceki_sayi + " kez bedava oldu" + (g.son ? " (son: " + gunBicim.format(new Date(g.son)) + ")" : "") + ".";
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
    var es = $("#epic-sayac");
    if (es && !es.hidden && es.dataset.hedef) {
      var kal = new Date(es.dataset.hedef) - simdi;
      if (kal <= 0) { bitenVar = true; } else $("#epic-geri").textContent = kalanYazi(kal);
    }
    var ilk = $("#oz-ilk");
    if (ilk.dataset.bitis) ilk.textContent = kalanYazi(new Date(ilk.dataset.bitis) - simdi);
    if (durum.veri) $("#canli-yazi").textContent = "Mağazalar " + oncedenYazi(durum.veri.son_kontrol) + " kontrol edildi";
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
      $("#son-kontrol").textContent = "Son kontrol: " + tarihBicim.format(sk) + (v.kur ? " · 1 $ = " + v.kur.USD_TRY.toLocaleString("tr-TR") + " TL (" + kurKaynagi() + ", " + v.kur.tarih + ")" : "");
      ciz(); yakindaCiz(); supheliCiz();
      // GitHub'ın ücretsiz zamanlayıcısı taramayı 3-10 saatte bir çalıştırabiliyor; daha eskisi gerçekten sorun demektir
      if (Date.now() - sk.getTime() > 14 * 3600 * 1000) {
        $("#canli").classList.add("hata");
      }
    }).catch(function () {
      $("#canli").classList.add("hata");
      $("#canli-yazi").textContent = "Veriye şu an ulaşılamadı, birazdan yeniden denenecek";
      $("#kartlar").innerHTML = "";
      $("#bos").hidden = false;
    });
  }


  // ---------------------------------------------------------------- büyüyen kart
  // Kartın üzerine gelince (dokunmatikte dokununca) kart aynı sayfada, olduğu yerden
  // büyüyerek ayrıntılı bir panele dönüşür. Başka sayfaya ya da sekmeye gitmez.
  var buyuk = null, buyukKart = null, niyetId = null, buyukSaat = null;
  var dokunmatik = window.matchMedia("(hover: none), (pointer: coarse)");

  function el(etiket, sinif, metin) {
    var e = document.createElement(etiket);
    if (sinif) e.className = sinif;
    if (metin != null) e.textContent = metin;
    return e;
  }

  function buyukIcerik(o) {
    var m = MAGAZA[o.magaza] || MAGAZA.diger;
    var d = o.detay || {};
    var kok = el("div", "r-b-ic");
    kok.dataset.magaza = o.magaza;

    // Görsel ve ekran görüntüleri
    var vitrin = el("div", "r-b-vitrin");
    var ana = el("img", "r-b-ana"); ana.alt = o.baslik; ana.referrerPolicy = "no-referrer"; ana.decoding = "async";
    ana.src = o.gorsel || (d.ekran_goruntuleri || [])[0] || "";
    ana.addEventListener("error", function () { vitrin.classList.add("yedek"); }, { once: true });
    vitrin.append(ana);
    var ust = el("div", "r-b-ust");
    var mz = el("span", "r-magaza"); mz.innerHTML = SIMGE; mz.append(m.ad);
    var kapat = el("button", "r-b-kapat"); kapat.type = "button"; kapat.setAttribute("aria-label", "Kapat"); kapat.innerHTML = "&times;";
    kapat.addEventListener("click", function () { buyukKapat(); });
    ust.append(mz, kapat);
    vitrin.append(ust);
    var resimler = [o.gorsel].concat(d.ekran_goruntuleri || []).filter(Boolean);
    if (resimler.length > 1) {
      var seridi = el("div", "r-b-serit");
      resimler.slice(0, 7).forEach(function (u, i) {
        var b = el("button", "r-b-kucuk" + (i === 0 ? " secili" : "")); b.type = "button";
        b.setAttribute("aria-label", (i + 1) + ". görsel");
        var im = el("img"); im.src = u; im.alt = ""; im.loading = "lazy"; im.referrerPolicy = "no-referrer";
        im.addEventListener("error", function () { b.remove(); }, { once: true });
        b.append(im);
        var goster = function () {
          ana.src = u; vitrin.classList.remove("yedek");
          seridi.querySelectorAll(".secili").forEach(function (x) { x.classList.remove("secili"); });
          b.classList.add("secili");
        };
        b.addEventListener("mouseenter", goster);
        b.addEventListener("click", goster);
        seridi.append(b);
      });
      vitrin.append(seridi);
    }
    kok.append(vitrin);

    var govde = el("div", "r-b-govde");
    var baslik = el("h3", "r-b-baslik", o.baslik);
    var alt = [];
    if (o.ana_oyun) alt.push(o.ana_oyun + " için eklenti");
    else alt.push(o.tur || "Oyun");
    if (o.turler) alt.push(o.turler);
    govde.append(baslik, el("p", "r-ana", alt.join(" · ")));

    var rz = el("div", "r-rozetler"); govde.append(rz); rozetleriCiz(rz, o);

    // Fiyat ve süre şeridi
    var serit = el("div", "r-b-fiyat");
    var f = fiyatYazisi(o.normal_fiyat);
    var fk = el("div"); fk.append(el("span", "r-b-et", "Normal fiyatı"));
    var fe = el("s", "r-eski", f.eski || "Bilinmiyor"); fk.append(fe, el("small", null, f.alt));
    var sk = el("div"); sk.append(el("span", "r-b-et", "Şimdi"));
    var yeni = el("b", "r-yeni", o.simdiki_fiyat && o.simdiki_fiyat.para === "USD" ? "0 $" : "0 TL"); yeni.append(el("em", null, "Bedava")); sk.append(yeni);
    var tk = el("div"); tk.append(el("span", "r-b-et", "Kalan süre"));
    var geri = el("b", "r-b-geri", o.bitis ? kalanYazi(new Date(o.bitis) - Date.now()) : "Belirtilmemiş");
    if (o.bitis) geri.dataset.bitis = o.bitis;
    tk.append(geri, el("small", null, o.bitis ? "Son gün: " + tarihBicim.format(new Date(o.bitis)) : "Mağaza bitiş tarihi vermiyor"));
    serit.append(fk, sk, tk);
    govde.append(serit);

    // Açıklama
    var uzun = d.uzun_aciklama || o.aciklama;
    if (uzun) {
      var pa = el("p", "r-b-aciklama", uzun);
      var makine = d.uzun_aciklama ? d.uzun_aciklama_makine : o.makine_cevirisi;
      var orijinal = d.uzun_aciklama ? d.uzun_aciklama_orijinal : o.aciklama_orijinal;
      if (makine) {
        var mc = el("span", "r-mc", "Otomatik çeviri"); mc.tabIndex = 0;
        mc.title = "Açık kaynak bir modelle otomatik çevrildi. Orijinal: " + (orijinal || "");
        pa.prepend(mc);
      } else if ((d.uzun_aciklama ? d.uzun_aciklama_dil : o.aciklama_dil) === "en") pa.lang = "en";
      govde.append(pa);
    }
    if (o.talep_notu) govde.append(el("p", "r-b-not", o.talep_notu));

    // Künye
    var kunye = el("dl", "r-b-kunye");
    function satir(ad, deger) { if (!deger) return; var w = el("div"); w.append(el("dt", null, ad), el("dd", null, deger)); kunye.append(w); }
    satir("Geliştirici", d.gelistirici);
    satir("Yayıncı", d.yayinci && d.yayinci !== d.gelistirici ? d.yayinci : null);
    satir("Çıkış tarihi", d.cikis);
    satir("Platform", (d.platformlar || []).join(", "));
    if (o.diller) satir("Türkçe", o.diller.turkce ? (o.diller.seslendirme ? "Arayüz, altyazı ve seslendirme" : "Var (arayüz / altyazı)") : "Yok");
    satir("Mağaza", m.ad);
    if (o.gecmis) satir("Geçmiş", o.gecmis.onceki_sayi ? "Daha önce " + o.gecmis.onceki_sayi + " kez bedava oldu" : "Kayıtlarımızda ilk kez");
    if (kunye.children.length) govde.append(kunye);

    // Puanların ayrıntısı
    if ((o.puanlar || []).length) {
      var pl = el("ul", "r-b-puanlar");
      o.puanlar.forEach(function (p) {
        var li = el("li"), a = el("a"); a.href = p.link || o.link; a.target = "_blank"; a.rel = "noopener";
        var deger, aciklama;
        if (p.kaynak === "Steam kullanıcıları") { deger = "%" + p.yuzde; aciklama = p.etiket + " · " + sayiBicim.format(p.adet) + " inceleme"; }
        else if (p.kaynak === "Metacritic") { deger = String(p.puan); aciklama = "Eleştirmen puanı, 100 üzerinden"; }
        else { deger = String(p.puan).replace(".", ",") + "/5"; aciklama = sayiBicim.format(p.adet) + " değerlendirme"; }
        var kaynakAdi = p.kaynak + (o.magaza !== "steam" && p.kaynak !== "GOG kullanıcıları" ? " (Steam sürümü)" : "");
        a.append(el("b", null, deger), el("span", null, kaynakAdi), el("small", null, aciklama));
        li.append(a); pl.append(li);
      });
      govde.append(pl);
    }

    var dip = el("div", "r-b-dip");
    var kaynakYazi = "Fiyat: " + o.dogrulama + (d.kaynak ? " · Ayrıntılar: " + d.kaynak : "");
    dip.append(el("span", "r-b-kaynak", kaynakYazi));
    var al = el("a", "btn primary r-al", "Mağazada aç "); al.href = o.link; al.target = "_blank"; al.rel = "noopener";
    al.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M11 3h6v6h-2V6.4l-6.3 6.3-1.4-1.4L13.6 5H11V3ZM4 5h5v2H5v8h8v-4h2v6H3V5h1Z"/></svg>');
    dip.append(al);
    govde.append(dip);
    kok.append(govde);
    return kok;
  }

  function buyukAc(kart) {
    if (buyukKart === kart) return;
    buyukKapat(true);
    var o = kart._oyun; if (!o) return;
    buyukKart = kart;
    var r = kart.getBoundingClientRect();
    var vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var genislik = Math.min(760, vw - 24);
    var sol = Math.max(12, Math.min(r.left + r.width / 2 - genislik / 2, vw - genislik - 12));

    var arka = el("div", "r-b-arka");
    buyuk = el("div", "r-buyuk");
    buyuk.setAttribute("role", "dialog");
    buyuk.setAttribute("aria-label", o.baslik + " ayrıntıları");
    buyuk.append(buyukIcerik(o));
    buyuk.style.width = genislik + "px";
    buyuk.style.left = "-9999px"; buyuk.style.top = "0px";
    document.body.append(arka, buyuk);
    var yukseklik = Math.min(buyuk.scrollHeight, vh - 24);
    var ust = Math.max(12, Math.min(r.top - 20, vh - yukseklik - 12));

    // Kartın kendi yerinden ve boyutundan başla, hedefe büyü
    buyuk.style.left = r.left + "px"; buyuk.style.top = r.top + "px";
    buyuk.style.width = r.width + "px"; buyuk.style.height = r.height + "px";
    buyuk.classList.add("basla");
    kart.classList.add("acik");
    buyuk.getBoundingClientRect();
    requestAnimationFrame(function () {
      buyuk.classList.remove("basla");
      buyuk.style.left = sol + "px"; buyuk.style.top = ust + "px";
      buyuk.style.width = genislik + "px"; buyuk.style.height = yukseklik + "px";
      arka.classList.add("gorunur");
    });
    buyuk._hedefYukseklik = yukseklik;
    buyuk.addEventListener("transitionend", function bit(e) {
      if (e.propertyName !== "height" || !buyuk) return;
      buyuk.style.height = "auto"; buyuk.style.maxHeight = (vh - 24) + "px";
      buyuk.classList.add("acildi");
      buyuk.removeEventListener("transitionend", bit);
    });
    buyuk.addEventListener("mouseleave", function (e) {
      if (dokunmatik.matches) return;
      if (e.relatedTarget && kart.contains(e.relatedTarget)) return;
      buyukKapat();
    });
    arka.addEventListener("click", function () { buyukKapat(); });
    buyukSaat = setInterval(function () {
      if (!buyuk) return;
      var g = buyuk.querySelector(".r-b-geri[data-bitis]");
      if (g) g.textContent = kalanYazi(new Date(g.dataset.bitis) - Date.now());
    }, 1000);
    if (dokunmatik.matches) buyuk.querySelector(".r-b-kapat").focus({ preventScroll: true });
  }

  function buyukKapat(hemen) {
    clearTimeout(niyetId); niyetId = null;
    clearInterval(buyukSaat);
    if (!buyuk) return;
    var p = buyuk, k = buyukKart, arka = document.querySelector(".r-b-arka");
    buyuk = null; buyukKart = null;
    if (k) k.classList.remove("acik");
    if (hemen || !k || !document.body.contains(k)) { p.remove(); if (arka) arka.remove(); return; }
    var r = k.getBoundingClientRect();
    p.style.height = p.getBoundingClientRect().height + "px"; p.style.maxHeight = "none";
    p.classList.remove("acildi");
    p.getBoundingClientRect();
    p.classList.add("kapaniyor");
    p.style.left = r.left + "px"; p.style.top = r.top + "px";
    p.style.width = r.width + "px"; p.style.height = r.height + "px";
    if (arka) arka.classList.remove("gorunur");
    setTimeout(function () { p.remove(); if (arka) arka.remove(); }, 320);
  }

  // Masaüstü: üzerine gelince kısa bir bekleyişle aç (fare kartların üstünden geçip giderken açılmasın)
  document.addEventListener("mouseover", function (e) {
    if (dokunmatik.matches) return;
    var kart = e.target.closest(".r-kart");
    if (!kart || kart === buyukKart) return;
    clearTimeout(niyetId);
    niyetId = setTimeout(function () { if (kart.matches(":hover")) buyukAc(kart); }, 350);
  });
  document.addEventListener("mouseout", function (e) {
    var kart = e.target.closest(".r-kart");
    if (kart && !kart.contains(e.relatedTarget)) { clearTimeout(niyetId); niyetId = null; }
  });
  // Dokunmatik ve klavye: karta dokun / Enter
  document.addEventListener("click", function (e) {
    var kart = e.target.closest(".r-kart");
    if (!kart) return;
    // "Mağazada aç" ve puan rozetleri her zaman kendi bağlantısına gider.
    // Dokunmatikte kapak görseline dokunmak da ayrıntıları açar (mağazaya atmaz).
    if (e.target.closest(".r-al, .r-rozet, button")) return;
    if (e.target.closest("a") && !dokunmatik.matches) return;
    e.preventDefault();
    buyukAc(kart);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && buyuk) { var k = buyukKart; buyukKapat(); if (k) k.focus(); }
    if (e.key === "Enter" && document.activeElement && document.activeElement.classList.contains("r-kart")) buyukAc(document.activeElement);
  });
  window.addEventListener("scroll", function () { if (buyuk && !dokunmatik.matches) buyukKapat(); }, { passive: true });
  window.addEventListener("resize", function () { if (buyuk) buyukKapat(true); });

  document.addEventListener("click", function (e) {
    var c = e.target.closest(".r-cip");
    if (!c) return;
    durum.magaza = c.dataset.magaza;
    ciz();
  });
  document.addEventListener("click", function (e) {
    var t = e.target.closest(".r-sekme");
    if (!t || !durum.veri) return;
    durum.sekme = t.dataset.sekme; durum.magaza = "hepsi"; durum.tur = "";
    durum.sirala = "bitis"; $("#sirala").value = "bitis";
    ciz();
  });
  $("#sirala").addEventListener("change", function (e) { durum.sirala = e.target.value; ciz(); });
  $("#tur").addEventListener("change", function (e) { durum.tur = e.target.value; ciz(); });
  $("#puan").addEventListener("change", function (e) { durum.puan = +e.target.value; ciz(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) yukle(); });

  yukle();
  setInterval(yukle, YENILE_MS);
})();
