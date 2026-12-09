// Ziyaretçi raporu: yalnızca şifreyle açılır (istekler sayfasıyla aynı şifre).
(function () {
  var API = "https://altyazi-sefi-istek.blue737526.workers.dev";
  var ANAHTAR = "altyazi-istek-sifre";
  var giris = document.getElementById("giris");
  var girisDurum = document.getElementById("giris-durum");
  var panel = document.getElementById("panel");
  var rapor = document.getElementById("rapor");
  var sifre = null;
  var OYUNLAR = { "/metro/": "Temelden Şehre", "/dental-reality/": "Dentist Simulator", "/bir-hayat-bir-sehir/": "Bir Hayat, Bir Şehir", "/streetline-anatolia/": "Streetline Anatolia", "/fotoform-dene/": "Fotoform denemesi" };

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
        goster(s.j.gunler || []);
      }, function () { rapor.textContent = ""; rapor.appendChild(el("p", "form-durum hata", "Sunucuya ulaşılamadı.")); });
  }

  function cikis() { sifre = null; yaz(localStorage, null); yaz(sessionStorage, null); panel.hidden = true; giris.hidden = false; }

  giris.addEventListener("submit", function (e) {
    e.preventDefault();
    sifre = giris.sifre.value.trim();
    yaz(giris.hatirla.checked ? localStorage : sessionStorage, sifre);
    girisDurum.textContent = ""; yukle(30);
  });
  document.getElementById("cikis").addEventListener("click", cikis);
  panel.addEventListener("click", function (e) {
    var b = e.target.closest("[data-gun]"); if (!b) return;
    panel.querySelectorAll("[data-gun]").forEach(function (x) { x.classList.toggle("primary", x === b); });
    yukle(b.getAttribute("data-gun"));
  });
  sifre = oku(sessionStorage) || oku(localStorage);
  if (sifre) yukle(30);
})();
