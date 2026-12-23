// Yayınlama dersi: kullanıcı adına göre adresleri doldurur, tamamlanan adımları hatırlar. Veri yalnızca tarayıcıda kalır.
(function () {
  "use strict";
  var ANAHTAR = "site-yap-rehber-v1";
  var giris = document.getElementById("gh");
  var kutular = document.querySelectorAll("[data-bitti]");
  var durum = { ad: "", bitti: [] };
  try { durum = JSON.parse(localStorage.getItem(ANAHTAR)) || durum; } catch (e) {}

  function uygula() {
    var ad = String(durum.ad || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 39);
    var goster = ad ? ad.toLowerCase() : "kullaniciadin";
    document.querySelectorAll("[data-ad]").forEach(function (e) { e.textContent = goster; });
    var site = document.querySelector("[data-site]");
    if (ad) { site.href = "https://" + goster + ".github.io"; site.target = "_blank"; }
    else { site.href = "#yayinla"; site.target = "_self"; }
    document.querySelector("[data-yeni]").href = "https://github.com/new" + (ad ? "?name=" + goster + ".github.io&visibility=public" : "");
    var n = 0;
    kutular.forEach(function (k) {
      k.checked = durum.bitti.indexOf(k.dataset.bitti) >= 0;
      k.closest("li").classList.toggle("tamam", k.checked);
      if (k.checked) n++;
    });
    document.getElementById("ilerleme").textContent = n === kutular.length ? "Tebrikler, siten yayında!" : n + " / " + kutular.length + " adım tamam";
    document.getElementById("cubuk").value = n;
  }
  function sakla() { try { localStorage.setItem(ANAHTAR, JSON.stringify(durum)); } catch (e) {} uygula(); }

  giris.value = durum.ad || "";
  giris.addEventListener("input", function () { durum.ad = giris.value.trim(); sakla(); });
  kutular.forEach(function (k) {
    k.addEventListener("change", function () {
      durum.bitti = Array.prototype.filter.call(kutular, function (x) { return x.checked; }).map(function (x) { return x.dataset.bitti; });
      sakla();
    });
  });
  uygula();
})();
