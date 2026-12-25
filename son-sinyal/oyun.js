// Son Sinyal demosu: sıkıştırılmış oyun paketini parça parça indirir, açar ve motoru başlatır.
(function () {
  "use strict";
  var PARCA = 2;
  var AYAR = { args: [], canvasResizePolicy: 2, emscriptenPoolSize: 8, ensureCrossOriginIsolationHeaders: false, executable: "index", experimentalVK: false, fileSizes: { "index.pck": 144387916, "index.wasm": 39514754 }, focusCanvas: true, gdextensionLibs: [], godotPoolSize: 4 };
  var al = function (i) { return document.getElementById(i); };
  var ekran = al("ekran"), basla = al("basla"), yuk = al("yuk"), cubuk = al("cubuk"), durum = al("durum"), uyari = al("uyari");

  // Yalnız kendi bilgisayarımızda deneme: ?arg=--bot&arg=--gorev=1
  if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
    var ek = new URLSearchParams(location.search).getAll("arg");
    if (ek.length) AYAR.args = ["--"].concat(ek);
  }

  function hata(m) { uyari.textContent = m; uyari.hidden = false; yuk.hidden = true; }

  // Ekran kartı programlarını indirme sürerken yan yana derletir, sonra oyuna hazır verir.
  // Motor bir programı bağlamak istediğinde aynısı hazırsa o kullanılır; değilse olağan yoldan derlenir.
  var hazir = Promise.resolve(), hazirMetin = "", say = { var_: 0, yok: 0 };
  function kancala(gl, havuz) {
    var P = WebGL2RenderingContext.prototype, golge = new WeakMap(), prog = new WeakMap(), es = new WeakMap();
    var derle = function (g) { var x = golge.get(g); if (x && !x.d) { x.d = true; P.shaderSource.call(gl, g, x.k); P.compileShader.call(gl, g); } };
    var asilP = function (p) { return es.get(p) || p; };
    gl.shaderSource = function (g, k) { golge.set(g, { k: k, d: false, t: P.getShaderParameter.call(gl, g, gl.SHADER_TYPE) }); };
    gl.compileShader = function () {};
    gl.getShaderParameter = function (g, n) { var x = golge.get(g); if (x && !x.d && n === gl.COMPILE_STATUS) return true; return P.getShaderParameter.call(gl, g, n); };
    gl.getShaderInfoLog = function (g) { var x = golge.get(g); return x && !x.d ? "" : P.getShaderInfoLog.call(gl, g); };
    gl.createProgram = function () { var p = P.createProgram.call(gl); prog.set(p, { g: [], a: [], t: null }); return p; };
    gl.attachShader = function (p, g) { prog.get(p).g.push(g); P.attachShader.call(gl, p, g); };
    gl.bindAttribLocation = function (p, i, n) { prog.get(p).a.push([i, n]); P.bindAttribLocation.call(gl, p, i, n); };
    gl.transformFeedbackVaryings = function (p, v, m) { prog.get(p).t = [Array.from(v), m]; P.transformFeedbackVaryings.call(gl, p, v, m); };
    gl.linkProgram = function (p) {
      var x = prog.get(p), k = anahtar(x.g.map(function (g) { var y = golge.get(g); return [y.t, y.k]; }), x.a, x.t), h = havuz.get(k);
      if (h && h.length) { es.set(p, h.pop()); x.k = k; say.var_ += 1; return; }
      say.yok += 1; if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) (say.kacan = say.kacan || []).push({ s: x.g.map(function (g) { var y = golge.get(g); return [y.t, y.k]; }), a: x.a, t: x.t });   // yalnız yerel deneme: listeye eklenecekler
      x.g.forEach(derle); P.linkProgram.call(gl, p);
    };
    gl.deleteProgram = function (p) { var h = p && es.get(p); if (h) { havuz.get(prog.get(p).k).push(h); es.delete(p); } P.deleteProgram.call(gl, p); };
    ["useProgram", "getProgramParameter", "getProgramInfoLog", "getUniformLocation", "getAttribLocation", "getActiveUniform", "getActiveAttrib", "getUniformBlockIndex", "uniformBlockBinding", "getActiveUniformBlockName", "getActiveUniformBlockParameter", "getActiveUniforms", "getUniformIndices", "getFragDataLocation", "getTransformFeedbackVarying", "validateProgram", "getUniform"].forEach(function (n) {
      var f = P[n]; gl[n] = function (p) { if (p === null || p === undefined) return f.apply(gl, arguments); var a = [].slice.call(arguments); a[0] = asilP(p); return f.apply(gl, a); };
    });
  }
  // Motorun her karede yinelediği, ekran kartını bekleten sorular: yanıt değişmediği sürece saklanandan verilir.
  function sorulari_sakla(gl) {
    var P = WebGL2RenderingContext.prototype, fb = null, okuFb = null, durumlar = new WeakMap();
    var bagla = gl.bindFramebuffer;
    gl.bindFramebuffer = function (h, f) { if (h !== gl.READ_FRAMEBUFFER) fb = f; if (h !== gl.DRAW_FRAMEBUFFER) okuFb = f; bagla.call(gl, h, f); };
    var degisti = function (h) { var f = h === gl.READ_FRAMEBUFFER ? okuFb : fb; if (f) durumlar.delete(f); };
    ["framebufferTexture2D", "framebufferTextureLayer", "framebufferRenderbuffer"].forEach(function (n) { var f = gl[n]; gl[n] = function (h) { degisti(h); return f.apply(gl, arguments); }; });
    gl.checkFramebufferStatus = function (h) {
      var f = h === gl.READ_FRAMEBUFFER ? okuFb : fb;
      if (f && durumlar.has(f)) return durumlar.get(f);
      var d = P.checkFramebufferStatus.call(gl, h); if (f && d === gl.FRAMEBUFFER_COMPLETE) durumlar.set(f, d); return d;
    };
    var kirp = false;
    ["enable", "disable"].forEach(function (n) { gl[n] = function (x) { if (x === gl.SCISSOR_TEST) kirp = n === "enable"; P[n].call(gl, x); }; });
    gl.deleteFramebuffer = function (f) { if (f && f === fb) fb = null; if (f && f === okuFb) okuFb = null; P.deleteFramebuffer.call(gl, f); };
    gl.getParameter = function (n) { return n === gl.SCISSOR_TEST ? kirp : n === gl.DRAW_FRAMEBUFFER_BINDING ? fb : n === gl.READ_FRAMEBUFFER_BINDING ? okuFb : P.getParameter.call(gl, n); };
  }
  function anahtar(g, a, t) {   // sıra ve metne göre kısa anahtar
    var h1 = 5381, h2 = 52711, uz = 0;
    var kat = function (s) { for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); h1 = (h1 * 33 ^ c) | 0; h2 = (Math.imul(h2, 31) + c) | 0; } uz += s.length; };
    g.forEach(function (x) { kat(x[0] + ":"); kat(x[1]); }); kat(JSON.stringify([a, t]));
    return h1 + "_" + h2 + "_" + uz;
  }
  function isit() {
    var bas = performance.now();
    return asil("golge.bin?v=2.8").then(function (y) {
      if (!y.ok) throw new Error("golge " + y.status);
      return new Response(y.body.pipeThrough(new DecompressionStream("gzip"))).json();
    }).then(function (v) {
      // Motorun isteyeceği özelliklerle aynı bağlam: motor aynı tuvalden bunu geri alır.
      var gl = al("canvas").getContext("webgl2", { alpha: false, antialias: false, depth: true, stencil: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "high-performance" });
      var es = gl && gl.getExtension("KHR_parallel_shader_compile");
      if (!es) return;
      gl.getSupportedExtensions().forEach(function (e) { gl.getExtension(e); });
      var metin = v.s.map(function (x) { return x[1].map(function (n) { return v.l[n]; }).join("\n"); });
      var golge = v.s.map(function (x, i) { var g = gl.createShader(x[0]); gl.shaderSource(g, metin[i]); gl.compileShader(g); return g; });
      var havuz = new Map();
      var istek = []; v.p.forEach(function (x) { for (var i = 0; i < (x[3] || 1); i++) istek.push(x); });   // aynı programdan kaç kopya gerekiyorsa
      var bekle = istek.map(function (x) {
        var p = gl.createProgram(); x[0].forEach(function (n) { gl.attachShader(p, golge[n]); });
        x[1].forEach(function (a) { gl.bindAttribLocation(p, a[0], a[1]); });
        if (x[2]) gl.transformFeedbackVaryings(p, x[2][0], x[2][1]);
        gl.linkProgram(p);
        return [p, anahtar(x[0].map(function (n) { return [v.s[n][0], metin[n]]; }), x[1], x[2])];
      });
      golge.forEach(function (g) { gl.deleteShader(g); });
      var top = bekle.length, zorunlu = Math.min(top, 100000);
      bekle.forEach(function (q) { if (havuz.has(q[1])) havuz.get(q[1]).push(q[0]); else havuz.set(q[1], [q[0]]); });
      kancala(gl, havuz);
      sorulari_sakla(gl);
      return new Promise(function (tamam) {
        (function bak() {
          bekle = bekle.filter(function (q) { return !WebGL2RenderingContext.prototype.getProgramParameter.call(gl, q[0], es.COMPLETION_STATUS_KHR); });
          hazirMetin = "%" + Math.floor((top - bekle.length) * 100 / top);
          if (son) durum.textContent = "Görüntü hazırlanıyor: " + hazirMetin + ". İlk açılışta bir dakikayı bulabilir.";
          if (top - bekle.length >= zorunlu || performance.now() - bas > 120000) { tamam(); return; }
          setTimeout(bak, 100);
        }());
      }).then(function () { console.log("golge hazir " + (top - bekle.length) + "/" + top + " " + Math.round(performance.now() - bas) + " ms"); });
    }).catch(function (e) { console.warn("golge atlandi", e); });
  }
  window.__golge = say;
  var son = false;

  var asil = window.fetch.bind(window);
  window.fetch = function (adres, secenek) {
    if (!/index\.pck$/.test(typeof adres === "string" ? adres : adres.url)) return asil(adres, secenek);
    var i = 0, okur = null;
    var akis = new ReadableStream({
      pull: function (k) {
        function sonraki() {
          if (okur) return okur.read().then(function (r) {
            if (!r.done) { k.enqueue(r.value); return; }
            okur = null; return sonraki();
          });
          if (i >= PARCA) { son = true; if (hazirMetin) durum.textContent = "Görüntü hazırlanıyor: " + hazirMetin; return hazir.then(function () { k.close(); }); }
          i += 1;
          return asil("son-sinyal." + i + ".bin?v=2.8").then(function (y) {
            if (!y.ok) throw new Error("Dosya yüklenemedi (" + y.status + ")");
            okur = y.body.getReader(); return sonraki();
          });
        }
        return sonraki();
      }
    });
    return Promise.resolve(new Response(akis.pipeThrough(new DecompressionStream("gzip")), { status: 200 }));
  };

  if (!window.DecompressionStream || !window.ReadableStream || Engine.getMissingFeatures({ threads: false }).length) {
    basla.hidden = true;
    hata("Bu tarayıcı oyunu açamıyor. Güncel bir Chrome, Edge ya da Firefox ile bilgisayardan deneyin.");
    return;
  }
  if (window.matchMedia && !window.matchMedia("(any-pointer: fine)").matches) {
    uyari.textContent = "Bu demo telefonda ve tablette oynanamaz: klavye ve fare gerekir."; uyari.hidden = false; basla.hidden = true;
    return;
  }

  basla.disabled = false;
  hazir = isit();   // sayfa okunurken hazırlık başlasın, tıklayınca daha az beklensin
  basla.addEventListener("click", function () {
    basla.hidden = true; uyari.hidden = true; yuk.hidden = false;
    var motor = new Engine(AYAR);
    motor.startGame({
      onProgress: function (su, top) {
        if (!(su > 0 && top > 0)) return;
        var y = Math.min(100, Math.floor(su * 100 / top)); cubuk.value = y;
        if (!son || y >= 100) durum.textContent = y < 100 ? "Yükleniyor: %" + y : "Oyun hazırlanıyor. Bu birkaç saniye sürebilir.";
      }
    }).then(function () { ekran.remove(); al("canvas").focus(); }, function (e) {
      console.error(e); hata("Oyun açılamadı. Bağlantıyı denetleyip sayfayı yenileyin. Ayrıntı: " + (e && e.message ? e.message : e));
    });
  });
}());
