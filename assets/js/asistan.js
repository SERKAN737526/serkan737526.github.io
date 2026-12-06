// © 2026 Serkan A. Tüm hakları saklıdır.
// "Siteye sor": sağ alttaki küçük asistan. Yalnızca bu sitedeki bilgilerden (profil, özgeçmiş, projeler) yanıt verir.
(function () {
  "use strict";
  var API = "https://fotoform-istek.blue737526.workers.dev/sor";
  var SITE = "https://serkan737526.github.io/";
  var ORNEKLER = ["Serkan ne iş yapıyor?", "Tarayıcıda oynanabilen oyunlar hangileri?", "Fotoform nedir?"];
  var gecmis = [];
  var mesgul = false;

  function el(etiket, sinif, metin) {
    var e = document.createElement(etiket);
    if (sinif) e.className = sinif;
    if (metin != null) e.textContent = metin;
    return e;
  }

  // Yanıttaki bu sitenin adreslerini bağlantıya çevirir (başka adresler düz yazı kalır).
  function metinEkle(kutu, metin) {
    metin = String(metin).replace(/\*\*([^*]+)\*\*/g, "$1").replace(/^[ \t]*[*-][ \t]+/gm, "• ");   // markdown işaretleri düz yazıya
    var re = /https:\/\/serkan737526\.github\.io\/[^\s)\]>"']*/g, son = 0, m;
    while ((m = re.exec(metin))) {
      var adres = m[0].replace(/[.,;:!?]+$/, "");
      kutu.appendChild(document.createTextNode(metin.slice(son, m.index)));
      var a = el("a", null, adres.replace(SITE, "") || "ana sayfa");
      a.href = adres;
      kutu.appendChild(a);
      son = m.index + adres.length;
    }
    kutu.appendChild(document.createTextNode(metin.slice(son)));
  }

  function kur() {
    var dugme = el("button", "asistan-ac", "Siteye sor");
    dugme.type = "button";
    dugme.setAttribute("aria-expanded", "false");
    dugme.setAttribute("aria-controls", "asistan");

    var pano = el("section", "asistan");
    pano.id = "asistan";
    pano.hidden = true;
    pano.setAttribute("aria-label", "Siteye sor");
    var bas = el("div", "asistan-bas");
    bas.appendChild(el("strong", null, "Siteye sor"));
    var kapat = el("button", "asistan-kapat", "×");
    kapat.type = "button";
    kapat.setAttribute("aria-label", "Kapat");
    bas.appendChild(kapat);
    var akis = el("div", "asistan-akis");
    akis.setAttribute("role", "log");
    akis.setAttribute("aria-live", "polite");
    var giris = el("p", "asistan-msj asistan-o");
    giris.textContent = "Merhaba! Serkan'ın deneyimi ve projeleri hakkında sorabilirsiniz.";
    akis.appendChild(giris);
    var oneriler = el("div", "asistan-oneri");
    ORNEKLER.forEach(function (o) {
      var b = el("button", null, o);
      b.type = "button";
      b.addEventListener("click", function () { gonder(o); });
      oneriler.appendChild(b);
    });
    akis.appendChild(oneriler);
    var form = el("form", "asistan-form");
    var alan = el("input");
    alan.type = "text";
    alan.maxLength = 400;
    alan.placeholder = "Sorunuzu yazın…";
    alan.setAttribute("aria-label", "Sorunuz");
    var gonderB = el("button", "btn primary", "Sor");
    gonderB.type = "submit";
    form.appendChild(alan);
    form.appendChild(gonderB);
    var not = el("p", "asistan-not", "Yapay zekâ yanıtıdır, hata yapabilir. Sorunuz yanıt üretmek için yurt dışındaki bir bulut hizmetine gönderilir, saklanmaz.");
    pano.appendChild(bas);
    pano.appendChild(akis);
    pano.appendChild(form);
    pano.appendChild(not);
    document.body.appendChild(pano);
    document.body.appendChild(dugme);

    function ac(acik) {
      pano.hidden = !acik;
      dugme.hidden = acik;
      dugme.setAttribute("aria-expanded", String(acik));
      if (acik) alan.focus(); else dugme.focus();
    }
    dugme.addEventListener("click", function () { ac(true); });
    kapat.addEventListener("click", function () { ac(false); });
    pano.addEventListener("keydown", function (e) { if (e.key === "Escape") ac(false); });
    form.addEventListener("submit", function (e) { e.preventDefault(); gonder(alan.value); });

    function ekle(sinif, metin) {
      var p = el("p", "asistan-msj " + sinif);
      if (metin) metinEkle(p, metin);
      akis.appendChild(p);
      akis.scrollTop = akis.scrollHeight;
      return p;
    }

    function gonder(soru) {
      soru = String(soru || "").trim();
      if (!soru || mesgul) return;
      mesgul = true;
      gonderB.disabled = true;
      oneriler.hidden = true;
      alan.value = "";
      ekle("asistan-k", soru);
      var bekle = ekle("asistan-o asistan-bekle", "Yazıyor…");
      fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ soru: soru, gecmis: gecmis.slice(-4) }),
      })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (s) {
          bekle.remove();
          if (!s.ok || !s.j.yanit) { ekle("asistan-o asistan-hata", s.j.hata || "Şu an yanıt verilemedi."); return; }
          var p = ekle("asistan-o", s.j.yanit);
          var kaynak = (s.j.kaynaklar || []).filter(function (k) { return k.adres.indexOf(SITE) === 0 && s.j.yanit.indexOf(k.adres) < 0; });
          if (kaynak.length) {
            var k = el("span", "asistan-kaynak", "Sayfa: ");
            kaynak.forEach(function (x, i) {
              var a = el("a", null, x.baslik);
              a.href = x.adres;
              if (i) k.appendChild(document.createTextNode(" · "));
              k.appendChild(a);
            });
            p.appendChild(k);
          }
          gecmis.push({ rol: "kullanici", metin: soru }, { rol: "asistan", metin: s.j.yanit });
        })
        .catch(function () { bekle.remove(); ekle("asistan-o asistan-hata", "Bağlantı kurulamadı. Biraz sonra yeniden deneyin."); })
        .then(function () { mesgul = false; gonderB.disabled = false; akis.scrollTop = akis.scrollHeight; });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", kur); else kur();
})();
