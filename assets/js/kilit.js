/* Şifreli indirme: dosyalar sitede AES-256-GCM ile şifreli durur, doğru şifre girilince bu sayfada çözülür.
   Şifre hiçbir yere kaydedilmez ve gönderilmez. data-kilit: şifreli dosya, data-kilit-adres: şifreli bağlantı. */
(function () {
  "use strict";
  var TUR = 3000000, kutu, form, giris, durum, tamam, secili, mesgul = false;
  function yap(ad, ust, sinif, yazi) { var e = document.createElement(ad); if (sinif) e.className = sinif; if (yazi) e.textContent = yazi; ust.appendChild(e); return e; }
  function kur() {
    kutu = yap("dialog", document.body, "kilit"); kutu.setAttribute("aria-labelledby", "kilit-baslik");
    form = yap("form", kutu); yap("h3", form, "", "İndirme şifreli").id = "kilit-baslik";
    var l = yap("label", form, "", "Şifre"); giris = yap("input", l); giris.type = "password"; giris.required = true; giris.maxLength = 128; giris.autocomplete = "off";
    durum = yap("p", form, "kilit-durum"); durum.setAttribute("role", "status");
    var b = yap("div", form, "btns"); tamam = yap("button", b, "btn primary", "İndir"); tamam.type = "submit";
    var v = yap("button", b, "btn", "Vazgeç"); v.type = "button"; v.addEventListener("click", function () { kutu.close(); });
    form.addEventListener("submit", function (e) { e.preventDefault(); if (!mesgul) ac(); });
  }
  async function coz(veri, sifre) {
    var ham = await crypto.subtle.importKey("raw", new TextEncoder().encode(sifre), "PBKDF2", false, ["deriveKey"]);
    var k = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: veri.subarray(0, 16), iterations: TUR, hash: "SHA-256" }, ham, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    try { return await crypto.subtle.decrypt({ name: "AES-GCM", iv: veri.subarray(16, 28) }, k, veri.subarray(28)); } catch (e) { return null; }
  }
  async function ac() {
    var d = secili, veri, acik;
    mesgul = true; tamam.disabled = true;
    try {
      if (d.dataset.kilitAdres) veri = Uint8Array.from(atob(d.dataset.kilitAdres), function (c) { return c.charCodeAt(0); });
      else {
        durum.textContent = "Dosya alınıyor…";
        var y = await fetch(d.dataset.kilit); if (!y.ok) throw new Error(y.status);
        veri = new Uint8Array(await y.arrayBuffer());
      }
      durum.textContent = "Şifre deneniyor…";
      acik = await coz(veri, giris.value);
      if (!acik) { durum.textContent = "Şifre yanlış."; giris.select(); }
      else {
        var a = document.createElement("a");
        if (d.dataset.kilitAdres) a.href = new TextDecoder().decode(acik);
        else { a.href = URL.createObjectURL(new Blob([acik], { type: "application/octet-stream" })); a.download = d.dataset.ad; setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); }
        document.body.appendChild(a); a.click(); a.remove(); kutu.close();
      }
    } catch (e) { durum.textContent = "Dosya alınamadı. Bağlantıyı kontrol edip yeniden deneyin."; }
    mesgul = false; tamam.disabled = false;
  }
  document.addEventListener("click", function (e) {
    var d = e.target.closest("[data-kilit],[data-kilit-adres]"); if (!d) return;
    if (!kutu) kur();
    if (!mesgul) secili = d;
    giris.value = ""; durum.textContent = ""; kutu.showModal(); giris.focus();
  });
})();
