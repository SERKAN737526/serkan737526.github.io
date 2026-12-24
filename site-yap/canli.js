// Site Yap: üretilen siteye isteğe bağlı eklenen küçük betikler ve onların stilleri.
(function (SY) {
  "use strict";

  SY.CANLI = {
    tema: {
      css: ["Gece / gündüz düğmesi", ".tema-dugmesi{position:fixed;right:18px;bottom:18px;z-index:3;display:grid;place-items:center;width:48px;height:48px;padding:0;border:1px solid var(--cizgi);border-radius:50%;background:var(--kart);color:var(--yazi);cursor:pointer}.tema-dugmesi:focus-visible{outline:3px solid var(--vurgu-yazida);outline-offset:3px}@media print{.tema-dugmesi{display:none}}"],
      js: [
        "// Gece / gündüz düğmesi: seçimi bu cihazda hatırlar",
        'const temaDugmesi = document.querySelector(".tema-dugmesi");',
        "",
        "function temaUygula(ters) {",
        '  document.documentElement.toggleAttribute("data-ters", ters);',
        '  temaDugmesi.setAttribute("aria-pressed", ters);',
        "}",
        "",
        "try {",
        '  temaUygula(localStorage.getItem("tema") === "ters");',
        "} catch {}",
        "",
        'temaDugmesi.addEventListener("click", () => {',
        '  const ters = !document.documentElement.hasAttribute("data-ters");',
        "  temaUygula(ters);",
        "  try {",
        '    localStorage.setItem("tema", ters ? "ters" : "");',
        "  } catch {}",
        "});"
      ]
    },
    buyut: {
      css: ["Büyüyen fotoğraf", ".galeri img{cursor:zoom-in}.buyuk{width:100vw;height:100dvh;max-width:none;max-height:none;padding:20px;border:0;background:rgba(0,0,0,.9);cursor:zoom-out}.buyuk img{display:block;width:100%;height:100%;object-fit:contain}"],
      js: [
        "// Galeride fotoğrafa basınca büyür; sağ-sol okla gezilir, Esc ya da tıklamayla kapanır",
        'const fotograflar = [...document.querySelectorAll(".galeri img")];',
        'const buyuk = document.createElement("dialog");',
        'const buyukResim = document.createElement("img");',
        "let sira = 0;",
        "",
        'buyuk.className = "buyuk";',
        "buyuk.append(buyukResim);",
        "document.body.append(buyuk);",
        "",
        "function fotografGoster(yeni) {",
        "  sira = (yeni + fotograflar.length) % fotograflar.length;",
        "  buyukResim.src = fotograflar[sira].src;",
        "  buyukResim.alt = fotograflar[sira].alt;",
        "}",
        "",
        "fotograflar.forEach((resim, i) => {",
        "  const ac = () => {",
        "    fotografGoster(i);",
        "    buyuk.showModal();",
        "  };",
        "  resim.tabIndex = 0;",
        '  resim.setAttribute("role", "button");',
        '  resim.addEventListener("click", ac);',
        '  resim.addEventListener("keydown", (olay) => {',
        '    if (olay.key === "Enter") ac();',
        "  });",
        "});",
        "",
        'buyuk.addEventListener("click", () => buyuk.close());',
        'buyuk.addEventListener("keydown", (olay) => {',
        '  if (olay.key === "ArrowRight") fotografGoster(sira + 1);',
        '  if (olay.key === "ArrowLeft") fotografGoster(sira - 1);',
        "});"
      ]
    },
    sayac: {
      css: ["Geri sayım", ".geri-sayim{display:flex;flex-wrap:wrap;justify-content:center;gap:14px 34px;padding:34px 0 10px;text-align:center}.geri-sayim[hidden]{display:none}.geri-sayim span{color:var(--soluk)}.geri-sayim b{display:block;color:var(--vurgu-yazida);font:700 clamp(2.2rem,8vw,3.4rem)/1.1 var(--baslik-yazisi);font-variant-numeric:lining-nums tabular-nums}"],
      js: [
        "// Geri sayım: tarih HTML'deki data-tarih özelliğinde yazar",
        'const geriSayim = document.querySelector(".geri-sayim");',
        "",
        "function geriSay() {",
        "  const dakika = Math.floor((new Date(geriSayim.dataset.tarih) - new Date()) / 60000);",
        "  geriSayim.hidden = dakika < 0;",
        "  const [gun, saat, dk] = geriSayim.querySelectorAll(\"b\");",
        "  gun.textContent = Math.floor(dakika / 1440);",
        "  saat.textContent = Math.floor(dakika / 60) % 24;",
        "  dk.textContent = dakika % 60;",
        "}",
        "",
        "geriSay();",
        "setInterval(geriSay, 10000);"
      ]
    },
    paylas: {
      css: null,
      js: [
        "// Paylaş düğmesi: telefonda paylaşım menüsünü açar, bilgisayarda adresi kopyalar",
        'const paylasDugmesi = document.querySelector(".paylas");',
        "",
        'paylasDugmesi.addEventListener("click", async () => {',
        "  try {",
        "    if (navigator.share) {",
        "      await navigator.share({ title: document.title, url: location.href });",
        "    } else {",
        "      await navigator.clipboard.writeText(location.href);",
        '      paylasDugmesi.lastChild.textContent = paylasDugmesi.dataset.kopyalandi;',
        "    }",
        "  } catch {}",
        "});"
      ]
    }
  };

  function karistir(a, b, oran) {
    return "#" + [1, 3, 5].map(function (i) {
      return Math.round(parseInt(a.substr(i, 2), 16) * (1 - oran) + parseInt(b.substr(i, 2), 16) * oran).toString(16).padStart(2, "0");
    }).join("");
  }
  // Temanın gece/gündüz karşılığını üretir. Vurgu rengi, yeni zeminde okunana kadar yazı rengine yaklaştırılır.
  SY.tersRenk = function (t, zitlik) {
    var acik = zitlik(t[0], "#000000") > zitlik(t[0], "#ffffff");
    var zemin = acik ? karistir(t[2], "#0b0c10", .55) : karistir(t[2], "#ffffff", .35), yazi = acik ? karistir(t[0], "#ffffff", .5) : karistir(t[0], "#000000", .1);
    var kart = acik ? karistir(zemin, "#ffffff", .08) : "#ffffff", vurgu = t[4], n = 0;
    while (Math.min(zitlik(vurgu, zemin), zitlik(vurgu, kart)) < 4.5 && n++ < 12) vurgu = karistir(vurgu, yazi, .15);
    return [zemin, kart, yazi, karistir(yazi, zemin, .28), vurgu, t[5], zitlik(vurgu, "#ffffff") >= zitlik(vurgu, "#111111") ? "#ffffff" : "#111111", vurgu];
  };

  // Takvim dosyası (.ics): telefon ve bilgisayar takvimleri açar.
  SY.takvim = function (ad, tarih, yer, not) {
    function k(t) { return String(t).replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n"); }
    function z(d) { function i(n) { return String(n).padStart(2, "0"); } return d.getFullYear() + i(d.getMonth() + 1) + i(d.getDate()) + "T" + i(d.getHours()) + i(d.getMinutes()) + "00"; }
    var b = new Date(tarih), s = new Date(b.getTime() + 3 * 3600e3);
    // Takvim biçimi satırların 75 bayttan kısa olmasını ister.
    function kat(satir) { var c = "", n = 0; Array.from(satir).forEach(function (h) { var u = new TextEncoder().encode(h).length; if (n + u > 73) { c += "\r\n "; n = 1; } c += h; n += u; }); return c; }
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//web sitem//TR", "BEGIN:VEVENT", "UID:" + z(b) + "-etkinlik", "DTSTAMP:" + z(b) + "Z", "DTSTART:" + z(b), "DTEND:" + z(s), "SUMMARY:" + k(ad), yer && "LOCATION:" + k(yer), not && "DESCRIPTION:" + k(not), "END:VEVENT", "END:VCALENDAR", ""].filter(function (x, i, l) { return x || i === l.length - 1; }).map(kat).join("\r\n");
  };
})(window.SY);
