// Lülü Atölyesi'nin küçük seçenek resimlerini ve proje kartı görselini üretir.
// Kullanım: site klasörü yerel bir sunucuda açıkken  node araclar/lulu_kucuk.cjs http://localhost:8099 [parça/toplam | kart]
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
(async () => {
  const [, , kok, dilim = "0/1"] = process.argv, [bu, top] = dilim.split("/").map(Number), hedef = path.join(__dirname, "../lulu-yap/kucuk");
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage();
  await p.route("**/lulu-kucuk-bos", (r) => r.fulfill({ contentType: "text/html", body: "<canvas id=c></canvas>" }));
  await p.goto(kok + "/lulu-kucuk-bos");
  await p.evaluate(async () => {
    const S = await import("/lulu-yap/sdf.js"), M = await import("/lulu-yap/model.js"), { Sahne } = await import("/lulu-yap/sahne.js"), s = new Sahne(document.getElementById("c"), { saydam: true }), bellek = new Map();
    window.M = M;
    window.ciz = (secim, w, h, goz, hedef, zemin, ayr) => {
      const l = M.lulu(M.secimTemizle(secim)); s.liste(l);
      for (const k of l) { const a = ayr + k.id + JSON.stringify(k.ops); let m = bellek.get(a); if (!m) { const d = S.derle(k.ops); m = S.agYap(S.isle(S.izgaraKur(d.box, ayr), d), d); bellek.set(a, m); } s.ag(k.id, k.renk, m.p.slice(), m.n.slice(), m.t.slice()); }
      s.k.position.set(...goz); s.k.lookAt(...hedef); const c = s.resim(w * 2, h * 2, zemin), o = document.createElement("canvas"); o.width = w; o.height = h; const x = o.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, w, h);
      return o.toDataURL("image/webp", 0.84);
    };
  });
  const M = await p.evaluate(() => ({ S: window.M.SECENEK, A: window.M.AKSESUAR, H: window.M.HAZIR })), is = [];
  const TAM = [[48, -205, 88], [0, -4, 48]], YUZ = [[16, -128, 88], [0, -2, 76]], sade = { esya: "yok", yan: "yok", durus: "belde" };
  for (const [id, , o] of M.H) is.push(["hazir-" + id, o, TAM]);
  const ayar = {
    kiyafet: [{ ...sade, ust: "#2f5fa8", aksan: "#e6c25a" }, [[34, -140, 58], [0, -2, 38]]], sapka: [{ kiyafet: "forma", ust: "#33445c" }, [[20, -140, 104], [0, 0, 80]]], esya: [{ kiyafet: "forma", ust: "#33445c", yan: "yok" }, [[-38, -120, 66], [-20, -8, 54]]],
    yan: [{ kiyafet: "forma", ust: "#c8202f", esya: "yok", aksan: "#1f8a4c" }, [[62, -120, 48], [21, -10, 24]]], durus: [{ kiyafet: "tulum", ust: "#2f5fa8", aksan: "#d9d4c7", yan: "canta", esya: "anahtar" }, TAM], ifade: [{ ...sade, kiyafet: "forma", ust: "#33445c" }, YUZ], kaide: [{ esya: "yok" }, [[60, -190, 120], [0, -2, 34]]],
  };
  for (const a in ayar) for (const [d] of M.S[a]) is.push([a + "-" + d, { ...ayar[a][0], [a]: d, ...(d === "dizde" ? { esya: "yok", yan: "yok" } : {}), ...(a === "kiyafet" && d === "bagli" ? { ust: "#e9e4d6", aksan: "#b79f78" } : a === "kiyafet" && d === "onluk" ? { ust: "#f4f4f0", aksan: "#8d949c" } : a === "kiyafet" && d === "asci" ? { ust: "#f4f4f0", aksan: "#c62f2b" } : {}) }, ayar[a][1]]);
  for (const [d] of M.A) is.push(["aks-" + d, { ...sade, kiyafet: "forma", ust: "#33445c", aksan: "#c62f2b", [d]: true }, d === "papyon" ? [[16, -128, 72], [0, -2, 62]] : YUZ]);
  if (dilim === "kart") {
    const u = await p.evaluate(async () => {
      const o = document.createElement("canvas"); o.width = 1280; o.height = 720; const x = o.getContext("2d"), g = x.createRadialGradient(640, 300, 60, 640, 380, 820);
      g.addColorStop(0, "#46536a"); g.addColorStop(0.6, "#222936"); g.addColorStop(1, "#12151d"); x.fillStyle = g; x.fillRect(0, 0, 1280, 720);
      for (const [id, cx, alt, b, px] of [["bagli", 250, 610, 560, 60], ["atletli", 1040, 610, 560, -20], ["asci", 440, 665, 610, 40], ["insaat", 850, 665, 610, 0], ["teknisyen", 645, 712, 660, 18]]) {
        const r = new Image(); r.src = window.ciz(window.M.HAZIR.find((h) => h[0] === id)[2], 900, 900, [px, -235, 82], [0, -4, 47], null, 0.42); await r.decode(); x.drawImage(r, cx - b / 2, alt - b, b, b);
      }
      return o.toDataURL("image/jpeg", 0.88);
    });
    fs.writeFileSync(path.join(__dirname, "../assets/img/lulu-atolyesi.jpg"), Buffer.from(u.split(",")[1], "base64")); await b.close(); return;
  }
  for (const [i, [ad, secim, [goz, hed]]] of is.entries()) {
    if (i % top !== bu) continue;
    const u = await p.evaluate((a) => window.ciz(...a), [secim, 200, 200, goz, hed, null, 0.5]);
    fs.writeFileSync(path.join(hedef, ad + ".webp"), Buffer.from(u.split(",")[1], "base64"));
  }
  await b.close();
})();
