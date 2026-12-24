// Site Yap tasarımları: şablonlar, renkler, yazı tipleri ve üretilen sayfanın stil kuralları.
// Stil kuralları burada sıkışık durur; kod.js kullanılmayanları atar ve okunur biçimde yazar.
window.SY = {};
(function (SY) {
  "use strict";

  SY.SABLON = {
    kisisel: { tema: "gece", duzen: "yan", yazi: "sade", menu: false, ad: "Kişisel", not: "Kendini tanıt", e: { baslik: "Adın Soyadın", alt: "Unvanın ya da işin", liste: "Deneyim ya da projeler", s: ["Ad", "Açıklama"] },
      v: { baslik: "Ayşe Yılmaz", alt: "Grafik tasarımcı", hakkinda: "Markalara sade ve akılda kalan tasarımlar hazırlıyorum.", listeAd: "Çalışmalarım", liste: "Kafe logosu | Mahalle kafesi için kimlik tasarımı\nKonser afişi | Üniversite şenliği için afiş dizisi\nKitap kapağı | Bir öykü derlemesi için kapak" } },
    ozgecmis: { tema: "beyaz", duzen: "yan", yazi: "sade", menu: false, ad: "Özgeçmiş", not: "CV, iş başvurusu", e: { baslik: "Adın Soyadın", alt: "Mesleğin", liste: "İş deneyimi", s: ["Görev, iş yeri", "Ne yaptın?", "Yıl"] },
      v: { baslik: "Can Demir", alt: "Elektrik teknikeri", hakkinda: "Bakım ve arıza işlerinde çalışıyorum. Düzenli kayıt tutar, işi zamanında teslim ederim.", listeAd: "Deneyim", liste: "Bakım teknikeri, Örnek Fabrika | Pano bakımı ve arıza takibi | 2022 - bugün\nStajyer, Örnek Elektrik | Saha montajı | 2021", liste2Ad: "Eğitim", liste2: "Elektrik, meslek yüksekokulu | Ön lisans | 2021", beceri: "Pano montajı, AutoCAD, Ehliyet (B)" } },
    isletme: { tema: "kagit", duzen: "kapak", yazi: "sade", menu: true, ad: "İşletme", not: "Dükkân, hizmet", e: { baslik: "İşletme adı", alt: "Ne yapıyorsun?", liste: "Ürünler, hizmetler ve fiyatlar", s: ["Ad", "Açıklama", "Fiyat"] },
      v: { baslik: "Köşe Fırını", alt: "Her sabah taze ekmek", hakkinda: "Ekşi mayalı ekmek ve poğaçayı her sabah taş fırında pişiriyoruz. Erken gelen sıcağını alır.", listeAd: "Ürünlerimiz", liste: "Ekşi mayalı ekmek | Günlük, katkısız | 90 TL\nZeytinli poğaça | Sabah fırından | 35 TL\nTahinli çörek | Hafta sonu çıkar | 60 TL" } },
    menu: { tema: "orman", duzen: "orta", yazi: "klasik", menu: false, ad: "Menü", not: "Kafe, restoran", e: { baslik: "Mekânın adı", alt: "Kısa tanıtım", liste: "Menü (yalnız adı yazılan satır başlık olur)", s: ["Ad", "İçindekiler", "Fiyat"] },
      v: { baslik: "Çınar Kafe", alt: "Kahve, tatlı ve serin bir bahçe", hakkinda: "", listeAd: "", liste: "Kahveler\nTürk kahvesi | Orta, sade ya da şekerli | 80 TL\nFiltre kahve | Günün çekirdeği | 95 TL\nTatlılar\nSan Sebastian | Fırından günlük | 160 TL\nSütlaç | Fırınlanmış | 110 TL" } },
    urun: { tema: "gok", duzen: "orta", yazi: "sade", menu: true, ad: "Uygulama", not: "Ürün, proje tanıtımı", e: { baslik: "Ürünün adı", alt: "Ne işe yarar? (tek cümle)", liste: "Özellikler", s: ["Özellik", "Açıklama"] },
      v: { baslik: "Notluk", alt: "Aklına geleni iki saniyede yaz, sonra kolayca bul.", hakkinda: "", listeAd: "Neler yapar?", liste: "Hızlı not | Uygulama açılır açılmaz yazmaya başlarsın.\nArama | Tek kelimeyle eski notunu bulursun.\nÇevrimdışı | İnternet olmadan da çalışır.", sss: "Ücretli mi? | Hayır, ücretsiz.\nNotlarım nerede duruyor? | Yalnızca senin cihazında." } },
    fotograf: { tema: "duman", duzen: "orta", yazi: "karma", menu: false, ad: "Fotoğraf", not: "Galeri, sergi", e: { baslik: "Adın ya da serginin adı", alt: "Kısa açıklama", liste: "Seriler ya da sergiler", s: ["Ad", "Açıklama"] },
      v: { baslik: "Deniz Kaya", alt: "Sokak ve kıyı fotoğrafları", hakkinda: "Aşağıdan galeriye kendi fotoğraflarını ekle; bu sayfada en üstte onlar görünür.", listeAd: "Seriler", liste: "Sabah vapuru | 2025\nKış sahili | 2024" } },
    baglanti: { tema: "gunbatimi", duzen: "orta", yazi: "sade", menu: false, ad: "Bağlantılar", not: "Hesapların tek yerde", e: { baslik: "Adın ya da takma adın", alt: "Bir cümleyle sen", liste: "Ek notlar", s: ["Ad", "Açıklama"] },
      v: { baslik: "@deniz", alt: "Müzik yapıyorum, gezdiğim yerleri paylaşıyorum", hakkinda: "", listeAd: "", liste: "", baglanti: "YouTube | https://youtube.com/\nInstagram | https://instagram.com/" } },
    davet: { tema: "gul", duzen: "orta", yazi: "klasik", menu: false, ad: "Davet", not: "Düğün, etkinlik", e: { baslik: "Etkinliğin adı", alt: "Tarih ve yer", liste: "Program", s: ["Saat", "Ne olacak"] },
      v: { baslik: "Elif & Mert", alt: "14 Haziran, saat 18.00 · Bahçe Salonu", hakkinda: "Mutlu günümüzde sizi de aramızda görmek isteriz.", listeAd: "Program", liste: "18.00 | Karşılama\n19.00 | Nikâh\n20.00 | Yemek ve eğlence" } }
  };

  // ad, zemin, kart, yazı, soluk, vurgu, ikinci vurgu, vurgu üstü yazı
  SY.TEMA = {
    gece: ["Gece", "#0f1117", "#1a1e29", "#eef0f6", "#a3abbd", "#f5b83d", "#4fd1c5", "#15120a"],
    kagit: ["Kâğıt", "#f7f3ea", "#ffffff", "#24211c", "#6b655b", "#b4532a", "#d9962f", "#ffffff"],
    okyanus: ["Okyanus", "#061a2b", "#0d2a42", "#eaf6ff", "#9bbdd6", "#38bdf8", "#34d399", "#042033"],
    orman: ["Orman", "#0f1c15", "#182b21", "#eef6ee", "#a7c0ae", "#8fd16a", "#e8c468", "#10210f"],
    gunbatimi: ["Gün batımı", "#1f0f24", "#331a3a", "#fff1f5", "#d5b3c8", "#ff7a59", "#ffc15e", "#2a0f10"],
    gul: ["Gül", "#fff5f7", "#ffffff", "#3a1f2b", "#86606f", "#c2255c", "#9c36b5", "#ffffff"],
    beyaz: ["Siyah beyaz", "#ffffff", "#f1f1ef", "#111111", "#5c5c5c", "#111111", "#767676", "#ffffff"],
    nane: ["Nane", "#dcefe5", "#f4fbf7", "#12332a", "#456258", "#0b6b4f", "#12332a", "#ffffff"],
    limon: ["Limon", "#ffe14a", "#fff0a0", "#1c1a05", "#564f12", "#1c1a05", "#c92a2a", "#ffe14a"],
    gok: ["Gökyüzü", "#dfeaff", "#ffffff", "#10204a", "#4a5a84", "#1f4fe0", "#10204a", "#ffffff"],
    lavanta: ["Lavanta", "#efeafc", "#ffffff", "#241a45", "#5d527f", "#5b34c9", "#241a45", "#ffffff"],
    bordo: ["Bordo", "#3a0d18", "#521526", "#ffeef0", "#dcaab3", "#ffb3a7", "#ffd9a0", "#3a0d18"],
    duman: ["Duman", "#e9ebee", "#ffffff", "#1b2026", "#525c67", "#b03a0a", "#1b2026", "#ffffff"],
    neon: ["Lacivert neon", "#0b1030", "#151c48", "#eceffd", "#a9b2dd", "#c6ff5e", "#7aa2ff", "#141b05"]
  };

  var SISTEM = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', YUMUSAK = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
  var KITAP = 'Georgia, "Times New Roman", serif', KOD = 'ui-monospace, "Cascadia Code", Consolas, Menlo, monospace';
  // Gömülen iki yazı tipi de SIL Open Font License ile ücretsizdir.
  SY.FONT = {
    inter: { ad: "Inter", kalin: "100 900", dosya: ["inter-latin-wght-normal", "inter-latin-ext-wght-normal"] },
    playfair: { ad: "Playfair Display", kalin: "700", dosya: ["playfair-display-latin-700-normal", "playfair-display-latin-ext-700-normal"] }
  };
  // gövde, başlık, gömülecek yazı tipleri
  SY.YAZI = {
    sade: ["Inter, " + SISTEM, "Inter, " + SISTEM, ["inter"]],
    klasik: [SISTEM, '"Playfair Display", Georgia, serif', ["playfair"]],
    karma: ["Inter, " + SISTEM, '"Playfair Display", Georgia, serif', ["inter", "playfair"]],
    yumusak: [YUMUSAK, YUMUSAK, []],
    kitap: [KITAP, KITAP, []],
    daktilo: [KOD, KOD, []]
  };
  SY.ARALIK = ["U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212", "U+0100-0130, U+0132-0151, U+0154-02AF, U+1E00-1EFF, U+20A0-20AB, U+20AD-20C0"];

  SY.KOSE = { keskin: ["0", "0"], yumusak: ["12px", "16px"], yuvarlak: ["999px", "28px"] };
  SY.DIL = {
    tr: { ara: "Ara", posta: "E-posta gönder", yol: "Yol tarifi", saat: "Çalışma saatleri", yer: "Neredeyiz?", harita: "Haritada aç", beceri: "Beceriler", yorum: "Ne dediler?", sss: "Sık sorulanlar", hakkinda: "Hakkımda", hakkimizda: "Hakkımızda", foto: "Fotoğraflar", fotoNo: "fotoğraf", menu: "Menü", git: "İletişim", takvim: "Takvime ekle", paylas: "Paylaş", kopyalandi: "Adres kopyalandı", gece: "Gece ya da gündüz görünümü", gun: "gün", saatlik: "saat", dakika: "dakika" },
    en: { ara: "Call", posta: "Send e-mail", yol: "Directions", saat: "Opening hours", yer: "Find us", harita: "Open in maps", beceri: "Skills", yorum: "What people say", sss: "Questions", hakkinda: "About", hakkimizda: "About us", foto: "Photos", fotoNo: "photo", menu: "Menu", git: "Contact", takvim: "Add to calendar", paylas: "Share", kopyalandi: "Link copied", gece: "Dark or light view", gun: "days", saatlik: "hours", dakika: "minutes" }
  };

  SY.CIZIM = {
    tel: "M6 3h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 4 5a2 2 0 0 1 2-2z",
    mesaj: "M4 20l1.400-4.200A8 8 0 1 1 8.500 19z",
    posta: "M3 6h18v13H3zM3 7l9 7 9-7",
    yer: "M12 21s7-6.200 7-11a7 7 0 1 0-14 0c0 4.800 7 11 7 11zM12 7.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5",
    bag: "M7 17L17 7M9 7h8v8",
    takvim: "M4 6h16v14H4zM4 11h16M8 3v5M16 3v5",
    paylas: "M12 15V3M7 8l5-5 5 5M5 13v7h14v-7",
    ay: "M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"
  };

  SY.EN = { kisisel: "920px", ozgecmis: "860px", isletme: "1000px", menu: "640px", urun: "1080px", fotograf: "1200px", baglanti: "520px", davet: "620px" };

  // [başlık, kurallar]
  SY.ORTAK = [
    ["Genel", "*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:80px;-webkit-text-size-adjust:100%}" +
      "body{margin:0;background:var(--zemin);color:var(--yazi);font:17px/1.65 var(--govde-yazisi);overflow-wrap:anywhere}" +
      "h1,h2,h3{margin:0;font-family:var(--baslik-yazisi);font-weight:700;line-height:1.1;text-wrap:balance}h1{font-size:clamp(2.5rem,8vw,4.6rem);letter-spacing:-.025em}h2{margin-bottom:22px;font-size:clamp(1.5rem,4vw,2.1rem);letter-spacing:-.015em}" +
      "p{margin:0}a{color:inherit}a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid var(--vurgu-yazida);outline-offset:3px}ul{list-style:none;margin:0;padding:0}" +
      "svg{flex:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}" +
      ".icerik,main{max-width:var(--genislik);margin:0 auto;padding:0 24px}"],
    ["Üst menü", ".menu{position:sticky;top:0;z-index:2;background:var(--zemin);border-bottom:1px solid var(--cizgi)}.menu .icerik{display:flex;align-items:center;gap:6px 26px;min-height:62px;overflow-x:auto}.menu a{padding:10px 0;font-size:.95rem;text-decoration:none;white-space:nowrap}.menu a:first-child{margin-right:auto;font:700 1.1rem var(--baslik-yazisi)}.menu a:hover{color:var(--vurgu-yazida)}"],
    ["Giriş alanı", "header .icerik{display:grid;gap:28px;padding-top:72px;padding-bottom:56px}" +
      ".aciklama{margin-top:14px;color:var(--soluk);font-size:clamp(1.1rem,2.6vw,1.35rem);line-height:1.45;text-wrap:balance}" +
      ".foto,.monogram{display:block;width:168px;height:168px;border-radius:50%;object-fit:cover}.monogram{display:grid;place-items:center;background:var(--vurgu);color:var(--vurgu-ustu);font:700 3.6rem/1 var(--baslik-yazisi)}"],
    ["Düğmeler", ".dugmeler{display:flex;flex-wrap:wrap;gap:10px}.dugmeler>*{display:inline-flex;align-items:center;gap:9px;min-height:48px;padding:10px 20px;border:1.5px solid color-mix(in srgb,currentColor 32%,transparent);border-radius:var(--dugme-kosesi);background:none;color:inherit;font:inherit;font-weight:600;line-height:1.3;text-decoration:none;cursor:pointer;transition:background .2s,color .2s,border-color .2s}" +
      ".dugmeler>:first-child,.dugmeler>:hover{background:var(--vurgu);color:var(--vurgu-ustu);border-color:var(--vurgu)}.dugmeler>:first-child:hover{background:var(--yazi);color:var(--zemin);border-color:var(--yazi)}"],
    ["Bölümler", "section{padding:44px 0}.metin{max-width:62ch;font-size:1.13rem}.metin p+p{margin-top:1em}li b{font-family:var(--baslik-yazisi);font-weight:700}li span{color:var(--soluk)}"],
    ["Rakamlar", ".rakamlar{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:28px}.rakamlar b{display:block;font:700 clamp(2.2rem,6vw,3.4rem)/1.1 var(--baslik-yazisi);color:var(--vurgu-yazida)}.rakamlar span{color:var(--soluk)}"],
    ["Beceriler", ".beceriler{display:flex;flex-wrap:wrap;gap:8px}.beceriler li{padding:7px 15px;border:1px solid var(--cizgi);border-radius:var(--dugme-kosesi);font-size:.97rem}"],
    ["Galeri", ".galeri{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.galeri.iki{grid-template-columns:repeat(2,1fr)}.galeri.bir{grid-template-columns:1fr}.galeri img{display:block;width:100%;height:100%;aspect-ratio:4/3;object-fit:cover;border-radius:var(--kose)}.galeri .genis{grid-column:span 2;aspect-ratio:auto}.galeri .tam{grid-column:1/-1;aspect-ratio:21/9}"],
    ["Yorumlar", ".yorumlar{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:36px 48px}.yorumlar figure{margin:0}.yorumlar blockquote{margin:0 0 12px;font:500 1.3rem/1.5 var(--baslik-yazisi)}.yorumlar figcaption{color:var(--soluk)}"],
    ["Sık sorulanlar", "details{border-top:1px solid var(--cizgi)}details:last-child{border-bottom:1px solid var(--cizgi)}summary{padding:18px 0;font-weight:600;font-size:1.1rem;cursor:pointer}details p{max-width:62ch;padding-bottom:20px;color:var(--soluk)}"],
    ["Saatler ve adres", ".bilgi{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr));gap:44px}.saatler p{display:flex;justify-content:space-between;gap:20px;padding:12px 0;border-top:1px solid var(--cizgi)}.saatler span{color:var(--soluk);text-align:right;font-variant-numeric:tabular-nums}.yer{font-size:1.13rem}.yer a{display:inline-flex;align-items:center;gap:8px;margin-top:12px;color:var(--vurgu-yazida);font-weight:600}"],
    ["Alt bilgi", "footer{padding:36px 24px 44px;color:var(--soluk);font-size:.88rem;text-align:center}"]
  ];

  SY.DUZEN = {
    orta: ["Düzen: ortalı", "header .icerik{justify-items:center;text-align:center}.dugmeler{justify-content:center}"],
    yan: ["Düzen: yan yana", ".gorselli{grid-template-columns:auto 1fr;align-items:center;gap:28px 40px}.gorselli .dugmeler{grid-column:1/-1}"],
    kapak: ["Düzen: renkli kapak", "header{background:var(--vurgu);color:var(--vurgu-ustu)}header .aciklama{color:inherit}header .dugmeler>:first-child,header .dugmeler>:hover{background:var(--vurgu-ustu);color:var(--vurgu);border-color:var(--vurgu-ustu)}header .monogram{background:var(--vurgu-ustu);color:var(--vurgu)}main{padding-top:20px}"]
  };
  SY.TELEFON = ["Telefon", "@media(max-width:640px){header .icerik{padding-top:48px;padding-bottom:36px}section{padding:32px 0}.galeri{grid-template-columns:repeat(2,1fr)}.galeri .genis{grid-column:auto;aspect-ratio:4/3}.galeri .tam{grid-column:auto;aspect-ratio:4/3}.galeri .tek{grid-column:1/-1;aspect-ratio:16/9}.gorselli{grid-template-columns:1fr}.foto,.monogram{width:128px;height:128px}.monogram{font-size:2.8rem}}"];
  SY.HAREKET = ["Açılış hareketi", "header,main{animation:gel .6s ease both}@keyframes gel{from{opacity:0;transform:translateY(10px)}}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}"];

  var KAPAK_FOTO = "@media(min-width:641px){.gorselli{grid-template-columns:1fr auto;grid-template-rows:1fr auto;gap:28px 48px}.gorselli .foto{grid-column:2;grid-row:1/3;width:320px;height:320px;border-radius:var(--kose)}.gorselli .baslik{grid-column:1;align-self:end}.gorselli .dugmeler{align-self:start}}@media(max-width:640px){.gorselli .foto{width:100%;height:auto;aspect-ratio:4/3;border-radius:var(--kose)}}";
  var FIYAT = ".satir{display:flex;align-items:baseline;gap:10px}.satir i{flex:1;min-width:16px;border-bottom:2px dotted var(--soluk);opacity:.55}.satir em{color:var(--vurgu-yazida);font-style:normal;font-weight:700;white-space:nowrap}";

  // Şablona özel kurallar; ikinci öğe düzene göre eklenir.
  SY.OZEL = {
    kisisel: function (d) {
      return ".metin{max-width:34ch;font:500 clamp(1.25rem,3.2vw,1.7rem)/1.45 var(--baslik-yazisi)}.liste li{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);align-items:baseline;gap:6px 28px;padding:22px 0;border-top:1px solid var(--cizgi)}.liste li:last-child{border-bottom:1px solid var(--cizgi)}.liste b{font-size:clamp(1.25rem,3vw,1.6rem);line-height:1.25}" +
        (d === "orta" ? "h2{text-align:center}.metin{margin:0 auto;text-align:center}.beceriler{justify-content:center}" : "") + "@media(max-width:640px){.liste li{grid-template-columns:1fr}}" + (d === "kapak" ? KAPAK_FOTO : "");
    },
    ozgecmis: function (d) {
      return "h1{font-size:clamp(2.2rem,6vw,3.4rem)}header .icerik{padding-top:56px;padding-bottom:32px}.foto,.monogram{width:136px;height:136px;border-radius:var(--kose)}section{padding:30px 0;border-top:1px solid var(--cizgi)}h2{font-size:1.15rem;letter-spacing:0}.liste li+li{margin-top:22px}.satir{display:flex;justify-content:space-between;align-items:baseline;gap:20px}.satir em{color:var(--soluk);font-style:normal;white-space:nowrap;font-variant-numeric:tabular-nums}" +
        "@media(min-width:641px){.bolum{display:grid;grid-template-columns:170px 1fr;gap:28px}}@media print{body{background:#fff;color:#111;font-size:11pt}.menu,footer{display:none}header,main{animation:none}header .icerik{padding-top:0}section{padding:14px 0;break-inside:avoid}.dugmeler>*{min-height:0;padding:4px 10px;background:none;color:#111}}";
    },
    isletme: function (d) {
      var r = d === "kapak" ? "var(--kart) 0 32px,var(--vurgu-2) 32px 64px" : "var(--vurgu) 0 32px,var(--kart) 32px 64px", m = "radial-gradient(circle at 16px 30px,#000 15.5px,transparent 16px) 0 0/32px 100% repeat-x,linear-gradient(#000,#000) 0 0/100% 30px no-repeat";
      return ".tente{height:46px;background:repeating-linear-gradient(90deg," + r + ");-webkit-mask:" + m + ";mask:" + m + "}.foto{border-radius:var(--kose)}.liste ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr));gap:22px 56px}.liste b{font-size:1.2rem}" + FIYAT + (d === "kapak" ? KAPAK_FOTO : "");
    },
    menu: function () {
      return "header .icerik{padding-bottom:20px}.liste li{padding:12px 0}.liste b{font-size:1.2rem}.liste h3{margin:34px 0 8px;color:var(--vurgu-yazida);font-size:1.9rem;text-align:center}.liste li:first-child h3{margin-top:0}h2{text-align:center}.metin{margin:0 auto;text-align:center}" + FIYAT;
    },
    urun: function (d) {
      return "header .icerik{padding-top:84px}h1{font-size:clamp(2.8rem,9vw,5.4rem)}.dugmeler{order:2}.liste ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(270px,100%),1fr));gap:16px}.liste li{padding:26px;background:var(--kart);border-radius:var(--kose)}.liste b{display:block;margin-bottom:6px;font-size:1.25rem}" +
        (d === "orta" ? "h2,.metin{text-align:center}.metin{margin:0 auto}.foto{order:3;width:100%;height:auto;max-height:620px;border-radius:var(--kose);box-shadow:0 30px 70px rgba(0,0,0,.22)}@media(max-width:640px){.foto{width:100%;height:auto}}" : ".foto{border-radius:var(--kose)}@media(min-width:641px){.gorselli{grid-template-columns:1fr 1.15fr;grid-template-rows:1fr auto;gap:28px 48px}.gorselli .foto{grid-column:2;grid-row:1/3;width:100%;height:auto;max-height:520px}.gorselli .baslik{grid-column:1;align-self:end}.gorselli .dugmeler{grid-column:1;align-self:start}}@media(max-width:640px){.foto{width:100%;height:auto;order:3}}");
    },
    fotograf: function () {
      return "header .icerik{padding-bottom:28px}.galeri{display:block;columns:3 280px;column-gap:14px}.galeri img,.galeri .genis,.galeri .tam,.galeri .tek{height:auto;margin-bottom:14px;aspect-ratio:auto}.liste li{display:flex;justify-content:space-between;gap:20px;padding:14px 0;border-top:1px solid var(--cizgi)}.liste b{font-size:1.2rem}@media(max-width:640px){.galeri{columns:1}.galeri img{aspect-ratio:auto}}";
    },
    baglanti: function (d) {
      return "h1{font-size:clamp(2rem,8vw,2.9rem)}header .icerik{padding-bottom:24px}.dugmeler{flex-direction:column;width:100%}.dugmeler>*{min-height:62px;padding:12px 20px;border-color:transparent;background:var(--kart);color:var(--yazi);font-size:1.05rem}.dugmeler svg{order:2;margin-left:auto}.foto,.monogram{width:128px;height:128px}.monogram{font-size:2.8rem}.liste li{padding:16px 0;border-top:1px solid var(--cizgi)}.liste b{display:block}" +
        (d === "yan" ? "@media(max-width:640px){.gorselli{grid-template-columns:auto 1fr;gap:24px 20px}.foto,.monogram{width:88px;height:88px}.monogram{font-size:2rem}}" : "");
    },
    davet: function (d) {
      return "body{padding:16px}.davetiye{max-width:680px;margin:20px auto;padding:9px;background:var(--kart);border:1px solid var(--vurgu)}.cerceve{border:1px solid var(--vurgu)" + (d === "yan" ? "" : ";text-align:center") + "}h1{font-size:clamp(2.6rem,11vw,4.8rem)}h1 i{color:" + (d === "kapak" ? "inherit" : "var(--vurgu-yazida)") + ";font-style:normal}header .icerik{padding-bottom:36px}section{padding:28px 0}" +
        (d === "yan" ? ".liste li{display:grid;grid-template-columns:auto 1fr;align-items:baseline;gap:28px;padding:11px 0}.foto{width:120px;height:120px}" :
          "header .icerik{justify-items:center}.dugmeler,.beceriler{justify-content:center}.metin{max-width:44ch;margin:0 auto}.liste li{display:grid;grid-template-columns:1fr 1fr;align-items:baseline;gap:28px;padding:11px 0}.liste b{text-align:right}.liste span{text-align:left}" +
          (d === "orta" ? "header .icerik::after{content:'';width:9px;height:9px;background:var(--vurgu);transform:rotate(45deg);box-shadow:-22px 22px 0 -2px var(--vurgu),22px -22px 0 -2px var(--vurgu)}" : "")) +
        ".liste b{color:var(--vurgu-yazida);font-size:1.2rem;font-variant-numeric:lining-nums tabular-nums}.liste span{color:var(--yazi)}footer{padding:10px 20px 26px}";
    }
  };
  SY.OZEL_AD = { kisisel: "Çalışma listesi", ozgecmis: "Özgeçmiş ve yazdırma", isletme: "Tente ve fiyat listesi", menu: "Menü listesi", urun: "Ürün tanıtımı", fotograf: "Fotoğraf duvarı", baglanti: "Bağlantı düğmeleri", davet: "Davetiye kartı" };
})(window.SY);
