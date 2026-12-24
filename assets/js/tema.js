// Açık / koyu görünüm. Sayfa çizilmeden çalışır ki açık seçilmişse ekran bir an karanlık yanıp sönmesin.
(function () {
  var KOK = document.documentElement, AD = "site-tema";
  var EN = KOK.lang === "en";
  var kayitli = null;
  try { kayitli = localStorage.getItem(AD); } catch (e) {}
  if (kayitli === "acik") KOK.setAttribute("data-tema", "acik");

  var GUNES = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>';
  var AY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2z"/></svg>';

  function kur() {
    var nav = document.querySelector(".nav .wrap");
    if (!nav) return;
    var d = document.createElement("button");
    d.type = "button";
    d.className = "tema-dugme";
    function yaz() {
      var acik = KOK.getAttribute("data-tema") === "acik";
      d.innerHTML = acik ? AY : GUNES;
      var ad = acik ? (EN ? "Switch to dark theme" : "Koyu görünüme geç") : (EN ? "Switch to light theme" : "Açık görünüme geç");
      d.setAttribute("aria-label", ad);
      d.title = ad;
      var renk = document.querySelector('meta[name="theme-color"]');
      if (renk) renk.content = acik ? "#f7f5f0" : "#0e1015";
    }
    d.addEventListener("click", function () {
      var acik = KOK.getAttribute("data-tema") !== "acik";
      if (acik) KOK.setAttribute("data-tema", "acik"); else KOK.removeAttribute("data-tema");
      try { localStorage.setItem(AD, acik ? "acik" : "koyu"); } catch (e) {}
      yaz();
    });
    yaz();
    nav.appendChild(d);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", kur); else kur();
})();
