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

  // Ad boş mu? Yalnızca yazılan ad GitHub'ın herkese açık adresine sorulur.
  var sonuc = document.getElementById("ad-sonuc");
  function goster(t, sinif) { sonuc.textContent = t; sonuc.className = "sy-adsonuc " + (sinif || ""); }
  document.getElementById("ad-bak").addEventListener("click", function () {
    var ad = giris.value.trim();
    if (!/^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,38}$/i.test(ad)) { goster("Yalnızca harf (ç, ğ, ı, ö, ş, ü olmaz), rakam ve arada tek tire kullan.", "olmaz"); return; }
    goster("Bakılıyor…");
    fetch("https://api.github.com/users/" + ad, { referrerPolicy: "no-referrer", credentials: "omit" }).then(function (r) {
      if (giris.value.trim() !== ad) return;
      if (r.status === 404) goster(ad.toLowerCase() + " boş görünüyor. Aşağıdaki 2. adımda bu adla hesap aç.", "olur");
      else if (r.ok) goster("Bu ad alınmış. Senin hesabınsa devam et; değilse sonuna meslek, şehir ya da sayı ekle.", "olmaz");
      else goster("Şu an bakılamadı. Hesap açarken GitHub sana söyler.");
    }).catch(function () { goster("Bağlanılamadı. Hesap açarken GitHub sana söyler."); });
  });

  giris.value = durum.ad || "";
  giris.addEventListener("input", function () { durum.ad = giris.value.trim(); goster(""); sakla(); });
  kutular.forEach(function (k) {
    k.addEventListener("change", function () {
      durum.bitti = Array.prototype.filter.call(kutular, function (x) { return x.checked; }).map(function (x) { return x.dataset.bitti; });
      sakla();
    });
  });
  uygula();
})();
