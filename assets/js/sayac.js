// Ziyaretçi sayacı: çerez yok, kişi bilgisi yok. Sayfa kapanırken tek bir özet gönderilir.
(function () {
  if (location.hostname !== "serkan737526.github.io") return;   // yerel denemeler sayılmaz
  if (navigator.doNotTrack === "1" || window.doNotTrack === "1") return;
  var API = "https://altyazi-sefi-istek.blue737526.workers.dev/olay";
  var tiklar = [];
  var gonderildi = false;

  var yeni = false;
  try {
    var bugun = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem("sayac-gun") !== bugun) { localStorage.setItem("sayac-gun", bugun); yeni = true; }
  } catch (e) {}

  var kaynak = "";
  try {
    var params = new URLSearchParams(location.search);
    kaynak = params.get("utm_source") || params.get("ref") || "";
    if (!kaynak && document.referrer) {
      var h = new URL(document.referrer).hostname.replace(/^www\./, "");
      if (h !== location.hostname) kaynak = h;
    }
  } catch (e) {}

  function etiket(el) {
    var t = (el.getAttribute("data-sayac") || el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 50);
    var tur = el.matches("[data-share]") ? "Paylaş" : (el.hasAttribute("download") || /\.(zip|exe|msi|apk|crx|xpi)(\?|$)/i.test(el.getAttribute("href") || "")) ? "İndir" : "Tık";
    return tur + ": " + t + " (" + location.pathname + ")";
  }

  document.addEventListener("click", function (e) {
    var el = e.target.closest("a.btn, button.btn, [data-share], a[download], [data-sayac]");
    if (el && tiklar.length < 30) tiklar.push(etiket(el));
  }, true);

  function gonder() {
    if (gonderildi) return;
    gonderildi = true;
    var veri = JSON.stringify({ y: location.pathname, n: yeni ? 1 : 0, r: kaynak, c: tiklar });
    try {
      if (navigator.sendBeacon) navigator.sendBeacon(API, new Blob([veri], { type: "text/plain" }));
      else fetch(API, { method: "POST", body: veri, keepalive: true, credentials: "omit", mode: "no-cors" });
    } catch (e) {}
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") gonder(); });
  window.addEventListener("pagehide", gonder);
})();
