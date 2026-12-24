// "Paylaş" düğmeleri: telefonda paylaşım menüsünü açar, bilgisayarda bağlantıyı kopyalar.
(function () {
  function toast(text) {
    var el = document.querySelector(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove("show"); }, 2000);
  }

  function copy(url) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(url).then(function () { toast(document.documentElement.lang === "en" ? "Link copied" : "Bağlantı kopyalandı"); });
    }
    window.prompt("Bağlantıyı kopyalayın:", url);
    return Promise.resolve();
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-share]");
    if (!btn) return;
    e.preventDefault();
    var url = new URL(btn.getAttribute("data-share") || location.href, location.href).href;
    var title = btn.getAttribute("data-title") || document.title;
    if (navigator.share) {
      navigator.share({ title: title, url: url }).catch(function () {});
    } else {
      copy(url);
    }
  });

  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[aria-disabled="true"]');
    if (!a) return;
    e.preventDefault();
    toast("İndirme bağlantısı yakında eklenecek");
  });

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-print]")) window.print();
  });

  // Proje süzgeci: düğmeye basınca yalnızca o türdeki kartlar kalır
  var suzgec = document.querySelector(".suzgec");
  if (suzgec) {
    var kartlar = [].slice.call(document.querySelectorAll("#projeler .card"));
    var uyar = function (k, tur) { return tur === "hepsi" || (" " + k.getAttribute("data-tur") + " ").indexOf(" " + tur + " ") >= 0; };
    var suz = function (tur) {
      kartlar.forEach(function (k) { k.hidden = !uyar(k, tur); });
      document.querySelectorAll("#projeler .grup").forEach(function (g) { g.hidden = !g.querySelector(".card:not([hidden])"); });
      suzgec.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-suz") === tur)); });
    };
    suzgec.querySelectorAll("button").forEach(function (b) {
      var say = document.createElement("small");
      say.textContent = kartlar.filter(function (k) { return uyar(k, b.getAttribute("data-suz")); }).length;
      b.appendChild(say);
    });
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-suz]");
      if (b) suz(b.getAttribute("data-suz"));
    });
    suzgec.hidden = false;
  }

  // Galeri: fotoğraf aynı sayfada büyür; ok tuşları gezer, Esc kapatır
  var resimler = [].slice.call(document.querySelectorAll(".gallery a"));
  if (resimler.length && window.HTMLDialogElement) {
    var pencere = null, sira = 0;
    var goster = function (n) {
      sira = (n + resimler.length) % resimler.length;
      var kucuk = resimler[sira].querySelector("img"), img = pencere.querySelector("img");
      img.src = resimler[sira].href;
      img.alt = kucuk ? kucuk.alt : "";
      pencere.querySelector("p").textContent = img.alt + " (" + (sira + 1) + "/" + resimler.length + ")";
    };
    var pencereKur = function () {
      pencere = document.createElement("dialog");
      pencere.className = "buyut";
      pencere.setAttribute("aria-label", "Büyük görsel");
      pencere.innerHTML = '<img alt=""><p></p><button type="button" class="b-geri" aria-label="Önceki">‹</button><button type="button" class="b-ileri" aria-label="Sonraki">›</button><button type="button" class="b-kapat" aria-label="Kapat">×</button>';
      document.body.appendChild(pencere);
      pencere.addEventListener("click", function (e) {
        if (e.target.closest(".b-geri")) goster(sira - 1);
        else if (e.target.closest(".b-ileri") || e.target.tagName === "IMG") goster(sira + 1);
        else pencere.close();
      });
      pencere.addEventListener("keydown", function (e) {
        if (e.key === "ArrowLeft") goster(sira - 1);
        if (e.key === "ArrowRight") goster(sira + 1);
      });
    };
    resimler.forEach(function (a, i) {
      a.addEventListener("click", function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        if (!pencere) pencereKur();
        goster(i);
        pencere.showModal();
      });
    });
  }

  // Tanıtım videoları yalnızca ekrandayken iner ve oynar (telefonda veri ve pil harcamasın)
  var videolar = document.querySelectorAll("video[data-oto]");
  var azHareket = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (azHareket || !window.IntersectionObserver) {
    videolar.forEach(function (v) { v.controls = true; });
  } else if (videolar.length) {
    var izle = new IntersectionObserver(function (l) {
      l.forEach(function (x) {
        if (x.isIntersecting) { var o = x.target.play(); if (o) o.catch(function () { x.target.controls = true; }); }
        else x.target.pause();
      });
    }, { threshold: .25 });
    videolar.forEach(function (v) { izle.observe(v); });
  }

  // Üst menüde, o an bakılan bölüm belli olsun
  var menu = [].slice.call(document.querySelectorAll('.nav a[href^="#"]')).filter(function (a) { return a.hash.length > 1 && document.querySelector(a.hash); });
  if (menu.length && window.IntersectionObserver) {
    var bolum = new IntersectionObserver(function (l) {
      l.forEach(function (x) {
        menu.forEach(function (a) {
          if (a.hash !== "#" + x.target.id) return;
          if (x.isIntersecting) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-45% 0px -54% 0px" });
    menu.forEach(function (a) { bolum.observe(document.querySelector(a.hash)); });
  }

  var y = document.getElementById("yil");
  if (y) y.textContent = new Date().getFullYear();
})();
