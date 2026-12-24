// Ziyaretçi raporu: yalnızca şifreyle açılır (istekler sayfasıyla aynı şifre).
(function () {
  var API = "https://altyazi-sefi-istek.blue737526.workers.dev";
  var ANAHTAR = "altyazi-istek-sifre";
  var giris = document.getElementById("giris");
  var girisDurum = document.getElementById("giris-durum");
  var panel = document.getElementById("panel");
  var rapor = document.getElementById("rapor");
  var sifre = null;
  var OYUNLAR = { "/son-sinyal/": "Son Sinyal", "/metro/": "Temelden Şehre", "/dental-reality/": "Dentist Simulator", "/streetline-anatolia/": "Streetline Anatolia", "/maden-baronu/": "Maden Baronu", "/yildiz-kacisi/": "Yıldız Kaçışı", "/fotoform-dene/": "Fotoform denemesi" };

  function oku(d) { try { return d.getItem(ANAHTAR); } catch (e) { return null; } }
  function yaz(d, v) { try { if (v) d.setItem(ANAHTAR, v); else d.removeItem(ANAHTAR); } catch (e) {} }
  function el(t, c, m) { var n = document.createElement(t); if (c) n.className = c; if (m != null) n.textContent = m; return n; }

  function topla(gunler) {
    var t = { v: 0, u: 0, p: {}, c: {}, r: {}, d: {}, k: {} };
    gunler.forEach(function (g) {
      t.v += g.v || 0; t.u += g.u || 0;
      ["p", "c", "r", "d", "k"].forEach(function (a) { var o = g[a] || {}; Object.keys(o).forEach(function (k) { t[a][k] = (t[a][k] || 0) + o[k]; }); });
    });
    return t;
  }

  function tablo(baslik, nesne, ad, enFazla) {
    var kutu = el("section", "rapor-kutu");
    kutu.appendChild(el("h2", null, baslik));
    var sirali = Object.keys(nesne).map(function (k) { return [k, nesne[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, enFazla || 15);
    if (!sirali.length) { kutu.appendChild(el("p", "ince", "Henüz veri yok.")); return kutu; }
    var enCok = sirali[0][1];
    sirali.forEach(function (s) {
      var satir = el("div", "rapor-satir");
      satir.appendChild(el("span", "rapor-ad", ad ? ad(s[0]) : s[0]));
      var cubuk = el("span", "rapor-cubuk"); var dolu = el("span"); dolu.style.width = Math.max(2, s[1] / enCok * 100) + "%"; cubuk.appendChild(dolu);
      satir.appendChild(cubuk);
      satir.appendChild(el("strong", null, String(s[1])));
      kutu.appendChild(satir);
    });
    return kutu;
  }

  function goster(gunler) {
    var t = topla(gunler);
    rapor.textContent = "";
    var ozet = el("div", "rapor-ozet");
    var oyun = 0; Object.keys(OYUNLAR).forEach(function (k) { oyun += t.p[k] || 0; });
    var indir = 0; Object.keys(t.c).forEach(function (k) { if (k.indexOf("İndir") === 0) indir += t.c[k]; });
    [["Ziyaretçi", t.u], ["Sayfa görüntüleme", t.v], ["Oyun açılışı", oyun], ["İndirme", indir]].forEach(function (x) {
      var k = el("div", "rapor-sayi"); k.appendChild(el("strong", null, String(x[1]))); k.appendChild(el("span", null, x[0])); ozet.appendChild(k);
    });
    rapor.appendChild(ozet);
    var gunluk = {}; gunler.slice().reverse().forEach(function (g) { gunluk[g.gun.slice(5)] = g.u || 0; });
    if (gunler.length > 1) rapor.appendChild(tablo("Günlük ziyaretçi", gunluk, null, 400)).classList.add("rapor-gunluk");
    var oyunlar = {}; Object.keys(OYUNLAR).forEach(function (k) { if (t.p[k]) oyunlar[OYUNLAR[k]] = t.p[k]; });
    rapor.appendChild(tablo("Oynanan oyunlar", oyunlar));
    rapor.appendChild(tablo("En çok açılan sayfalar", t.p));
    rapor.appendChild(tablo("Tıklamalar, indirmeler, paylaşımlar", t.c, null, 25));
    rapor.appendChild(tablo("Nereden geldiler", t.r));
    rapor.appendChild(tablo("Cihaz", t.d));
    rapor.appendChild(tablo("Ülke", t.k));
  }

  function yukle(gun) {
    rapor.textContent = ""; rapor.appendChild(el("p", "ince", "Yükleniyor…"));
    fetch(API + "/rapor?gun=" + gun, { headers: { Authorization: "Bearer " + sifre }, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { d: r.status, j: j }; }); })
      .then(function (s) {
        if (s.d === 429) { cikis(); girisDurum.textContent = "Çok fazla yanlış deneme. 1 saat sonra tekrar deneyin."; girisDurum.className = "form-durum hata"; return; }
        if (s.d === 401) { cikis(); girisDurum.textContent = "Şifre yanlış."; girisDurum.className = "form-durum hata"; return; }
        if (s.d === 503) { cikis(); girisDurum.textContent = "Sunucudaki şifre (ADMIN_TOKEN) ayarlı değil."; girisDurum.className = "form-durum hata"; return; }
        if (!s.j || !s.j.ok) { rapor.textContent = ""; rapor.appendChild(el("p", "form-durum hata", "Rapor alınamadı. Sunucu güncellenmemiş olabilir.")); return; }
        giris.hidden = true; panel.hidden = false;
        pcBaslat();
        goster(s.j.gunler || []);
      }, function () { rapor.textContent = ""; rapor.appendChild(el("p", "form-durum hata", "Sunucuya ulaşılamadı.")); });
  }

  // ---------- Ev bilgisayarı: canlı durum ----------
  // Worker'dan (şifreyle) bilgisayarın tünel adresi ve veri anahtarı alınır, veri doğrudan bilgisayardan çekilir.
  var pcKutu = document.getElementById("pc");
  var pc = null, pcZaman = null, pcHata = 0, pcSonAdres = 0, pcIstekte = false;

  function pcBaslik(durum, sinif) {
    pcKutu.textContent = "";
    var h = el("h2", null, "Bilgisayar (canlı)"); pcKutu.appendChild(h);
    if (durum) pcKutu.appendChild(el("p", sinif || "ince", durum));
  }
  function seviye(v, sari, kirmizi) { return v == null ? "" : (v >= kirmizi ? "pc-kirmizi" : (v >= sari ? "pc-sari" : "pc-yesil")); }
  function cubukSatir(ad, yuzde, metin, sari, kirmizi) {
    var s = el("div", "rapor-satir");
    s.appendChild(el("span", "rapor-ad", ad));
    var c = el("span", "rapor-cubuk"); var d = el("span", seviye(yuzde, sari, kirmizi)); d.style.width = Math.max(2, Math.min(100, yuzde || 0)) + "%"; c.appendChild(d); s.appendChild(c);
    s.appendChild(el("strong", seviye(yuzde, sari, kirmizi), metin));
    return s;
  }
  function pcGoster(d) {
    pcBaslik();
    var oz = el("div", "rapor-ozet");
    [["CPU °C", d.cpuC, 75, 85], ["GPU °C", d.gpuC, 75, 85], ["RAM °C", d.ramC, 60, 75]].forEach(function (x) {
      var k = el("div", "rapor-sayi"); k.appendChild(el("strong", seviye(x[1], x[2], x[3]), x[1] == null ? "-" : String(Math.round(x[1])))); k.appendChild(el("span", null, x[0])); oz.appendChild(k);
    });
    (d.diskler || []).forEach(function (x) { var k = el("div", "rapor-sayi"); k.appendChild(el("strong", seviye(x.c, 55, 65), String(Math.round(x.c)))); k.appendChild(el("span", null, x.tur + " °C")); oz.appendChild(k); });
    pcKutu.appendChild(oz);
    var ry = d.ramTop ? Math.round(100 * d.ramKul / d.ramTop) : 0, vy = d.vramTop ? Math.round(100 * d.vramKul / d.vramTop) : 0;
    pcKutu.appendChild(cubukSatir("İşlemci", d.cpu, "%" + (d.cpu == null ? "-" : d.cpu), 70, 90));
    pcKutu.appendChild(cubukSatir("Ekran kartı", d.gpu, "%" + (d.gpu == null ? "-" : Math.round(d.gpu)), 80, 95));
    pcKutu.appendChild(cubukSatir("RAM", ry, d.ramKul + " / " + d.ramTop + " GB", 75, 90));
    pcKutu.appendChild(cubukSatir("VRAM", vy, d.vramKul + " / " + d.vramTop + " GB", 80, 92));
    var fan = [];
    if (d.cpuFan != null) fan.push("CPU fanı " + d.cpuFan + " rpm");
    if (d.gpuFan != null) fan.push(d.gpuFan === 0 ? "GPU fanı durgun" : "GPU fanı " + d.gpuFan + " rpm");
    if (d.gpuW != null) fan.push("GPU " + d.gpuW + " W");
    pcKutu.appendChild(el("p", "ince", fan.join(" · ")));
    var top = el("div", "pc-top");
    (d.topCpu || []).slice(0, 2).forEach(function (x) { top.appendChild(cubukSatir("CPU · " + x.ad, x.y, "%" + x.y, 50, 80)); });
    (d.topRam || []).slice(0, 2).forEach(function (x) { top.appendChild(cubukSatir("RAM · " + x.ad, x.y, x.gb + " GB", 30, 50)); });
    (d.topGpu || []).slice(0, 1).forEach(function (x) { top.appendChild(cubukSatir("GPU · " + x.ad, x.y, "%" + x.y, 50, 80)); });
    pcKutu.appendChild(el("h3", null, "En çok tüketen")); pcKutu.appendChild(top);
    var alt = el("p", "ince", "Güncellendi " + d.zaman + (d.olay24 ? " · son 24 saatte " + d.olay24 + " ekran kartı olayı" : ""));
    if (d.olay24) alt.className = "form-durum hata";
    pcKutu.appendChild(alt);
  }
  function pcAdresAl() {
    pcSonAdres = Date.now();
    return fetch(API + "/pc/adres", { headers: { Authorization: "Bearer " + sifre }, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok && j.pc && j.pc.url) { pc = j.pc; return true; }
        pc = null;
        pcBaslik(j && j.ok && "pc" in j ? "Bilgisayar kapalı ya da henüz bağlanmadı." : "Sunucu bu özelliği henüz desteklemiyor (Worker güncellenmeli).", "ince");
        return false;
      }, function () { pcBaslik("Sunucuya ulaşılamadı.", "form-durum hata"); return false; });
  }
  function pcVeri() {
    if (!sifre || panel.hidden || document.hidden || pcIstekte) return;
    if (!pc) { if (Date.now() - pcSonAdres > 30000) pcAdresAl(); return; }
    pcIstekte = true;
    fetch(pc.url + "/uzak/veri", { headers: { "X-Anahtar": pc.anahtar }, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { pcHata = 0; pcGoster(d); }, function () {
        pcHata++;
        if (pcHata === 3) pcBaslik("Bilgisayara ulaşılamıyor. Kapalı olabilir; yeniden deneniyor…", "ince");
        if (pcHata >= 3 && Date.now() - pcSonAdres > 30000) pcAdresAl();
      })
      .then(function () { pcIstekte = false; });
  }
  function pcBaslat() { if (pcZaman) return; pcBaslik("Bağlanıyor…"); pcAdresAl().then(function (v) { if (v) pcVeri(); }); pcZaman = setInterval(pcVeri, 2000); }

  function cikis() { sifre = null; pc = null; if (pcZaman) { clearInterval(pcZaman); pcZaman = null; } yaz(localStorage, null); yaz(sessionStorage, null); panel.hidden = true; giris.hidden = false; }

  giris.addEventListener("submit", function (e) {
    e.preventDefault();
    sifre = giris.sifre.value.trim();
    yaz(giris.hatirla.checked ? localStorage : sessionStorage, sifre);
    girisDurum.textContent = ""; yukle(30);
  });
  document.getElementById("cikis").addEventListener("click", cikis);

  // ---------- PC'yi uzaktan aç (Wake-on-LAN) ----------
  // Worker'a istek bırakılır; evdeki eski telefon onu alıp bilgisayara uyandırma sinyalini gönderir.
  var pcAc = document.getElementById("pc-ac");
  var pcAcDurum = document.getElementById("pc-ac-durum");
  pcAc.addEventListener("click", function () {
    if (!sifre) return;
    pcAc.disabled = true;
    pcAcDurum.className = "form-durum"; pcAcDurum.textContent = "Gönderiliyor…";
    fetch(API + "/pc/uyandir", { method: "POST", headers: { Authorization: "Bearer " + sifre }, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { d: r.status, j: j }; }); })
      .then(function (s) {
        if (s.d === 200 && s.j && s.j.ok && s.j.gecerliSn) { pcAcDurum.className = "form-durum tamam"; pcAcDurum.textContent = "Komut gönderildi, 1 dakika içinde açılır."; return; }
        pcAcDurum.className = "form-durum hata";
        pcAcDurum.textContent = s.d === 401 ? "Şifre yanlış." : s.d === 429 ? "Çok fazla yanlış deneme. 1 saat sonra tekrar deneyin." : s.d === 404 || (s.j && s.j.ad) ? "Sunucu bu özelliği henüz desteklemiyor (Worker güncellenmeli)." : "Komut gönderilemedi.";
      }, function () { pcAcDurum.className = "form-durum hata"; pcAcDurum.textContent = "Sunucuya ulaşılamadı."; })
      .then(function () { setTimeout(function () { pcAc.disabled = false; }, 5000); });
  });
  panel.addEventListener("click", function (e) {
    var b = e.target.closest("[data-gun]"); if (!b) return;
    panel.querySelectorAll("[data-gun]").forEach(function (x) { x.classList.toggle("primary", x === b); });
    yukle(b.getAttribute("data-gun"));
  });
  sifre = oku(sessionStorage) || oku(localStorage);
  if (sifre) yukle(30);
})();
