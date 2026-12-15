/* Yıldız Kaçışı — kısa web sürümü (tarayıcı demosu).
   Android sürümünün çekirdeği: otomatik ateş, göktaşları, yıldızlar, güç kartları, uçan daireler ve patron. */
(function () {
  'use strict';
  var cv = document.getElementById('oyun');
  var c = cv.getContext('2d');
  var W = 0, H = 0, U = 0, DPR = 1;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    U = Math.min(W, H * 0.62);
    bg = null;
  }
  window.addEventListener('resize', resize);

  // ---------- yardımcılar ----------
  function rnd(a, b) { return a + Math.random() * (b - a); }
  // doğuşlar için ayrı rastgele kaynak: Sırayla Oyna'da iki oyuncu aynı taşları görsün
  var rng = Math.random;
  function srnd(a, b) { return a + rng() * (b - a); }
  function seeded(seed) { return function () { seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function d2(ax, ay, bx, by) { var x = ax - bx, y = ay - by; return x * x + y * y; }
  var glowCache = {};
  function glow(x, y, r, color, a) {
    if (a <= 0.01 || r <= 0) return;
    var g = glowCache[color];
    if (!g) {
      g = document.createElement('canvas'); g.width = g.height = 64;
      var gc = g.getContext('2d'), gr = gc.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, color); gr.addColorStop(0.35, color + '88'); gr.addColorStop(1, color + '00');
      gc.fillStyle = gr; gc.fillRect(0, 0, 64, 64); glowCache[color] = g;
    }
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a);
    c.drawImage(g, x - r, y - r, r * 2, r * 2); c.restore();
  }
  function text(s, x, y, size, color, align, weight) {
    c.font = (weight || 800) + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    c.textAlign = align || 'center'; c.fillStyle = color; c.fillText(s, x, y);
  }
  function roundRect(x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  var best = 0;
  try { best = parseInt(localStorage.getItem('yk_rekor') || '0', 10) || 0; } catch (e) { best = 0; }
  function saveBest() { try { localStorage.setItem('yk_rekor', String(best)); } catch (e) { /* özel pencere */ } }

  // ---------- bölgeler ----------
  var ZONES = [
    { name: 'Asteroit Kuşağı', boss: 'DEV GÖKTAŞI', top: '#070b1e', bot: '#2a1745', n1: '#7c4dff', n2: '#00b8d4' },
    { name: 'Mor Bulutsu', boss: 'BULUTSU BEKÇİSİ', top: '#12051f', bot: '#4a0e4e', n1: '#d500f9', n2: '#ff4081' },
    { name: 'Kızıl Dev', boss: 'LAV DEVİ', top: '#1a0505', bot: '#5a1a05', n1: '#ff3d00', n2: '#ffab00' },
    { name: 'Buz Halkası', boss: 'BUZ KRALI', top: '#02121c', bot: '#0b3d4f', n1: '#00e5ff', n2: '#64ffda' },
    { name: 'Karanlık Boşluk', boss: 'BOŞLUK YİYİCİ', top: '#020204', bot: '#140a1e', n1: '#76ff03', n2: '#6200ea' }
  ];
  var bg = null, bgZone = -1;

  // ---------- güç kartları ----------
  var PERKS = [
    { id: 'multi', t: 'Çoklu Atış', d: '+1 lazer', col: '#00e5ff', max: 3, g: '≡' },
    { id: 'rate', t: 'Hızlı Ateş', d: 'Atış hızı +30%', col: '#ffc400', max: 4, g: '»' },
    { id: 'power', t: 'Güçlü Lazer', d: 'Hasar +50%', col: '#ff1744', max: 4, g: '✦' },
    { id: 'orbit', t: 'Yörünge Topları', d: 'Geminin etrafında dönen toplar', col: '#ffd740', max: 3, g: '◎' },
    { id: 'shield', t: 'Enerji Kalkanı', d: 'Ara sıra kendiliğinden kalkan', col: '#448aff', max: 2, g: '◈' },
    { id: 'heal', t: 'Onarım', d: '+1 can', col: '#ff5252', max: 99, g: '+' }
  ];

  // ---------- modlar ----------
  var MODES = [
    { id: 'kule', t: 'Sonsuz Kule', d: 'Her 15 sn bir kat çık. Her katta ödül, her 5 katta patron', col: '#7c4dff' },
    { id: 'patron', t: 'Patron Yarışı', d: '5 patron art arda. En kısa sürede hepsini yen', col: '#ff3d00' },
    { id: 'kalkan', t: 'Kalkan Modu', d: 'Silah yok! Kalkanınla taşlara çarp. Yıldızlar kalkanı doldurur', col: '#00b0ff' },
    { id: 'istasyon', t: 'İstasyon Savunması', d: 'Kaçan taş istasyona zarar verir, 8 yıldız onarır', col: '#00c853' },
    { id: 'sira', t: 'Sırayla Oyna (2 kişi)', d: 'Aynı taşlarla sırayla oynayın, yüksek puan kazanır', col: '#ffab00' }
  ];
  var KALKAN_PERKS = ['orbit', 'shield', 'heal'];
  var STATION_HP = 10, RUSH_BOSSES = 5;
  function modeInfo(id) { for (var i = 0; i < MODES.length; i++) if (MODES[i].id === id) return MODES[i]; return null; }
  function modeBest(id) { try { return parseInt(localStorage.getItem('yk_mod_' + id) || '0', 10) || 0; } catch (e) { return 0; } }
  function modeBestText(id) { var b = modeBest(id); if (!b) return '—'; if (id === 'kule') return 'Kat ' + b; if (id === 'patron') return (b / 10).toFixed(1) + ' sn'; return String(b); }
  var duel = { turn: 0, scores: [-1, -1], seed: 1 };
  function duelDone() { return duel.scores[0] >= 0 && duel.scores[1] >= 0; }

  // ---------- oyun durumu ----------
  var S;
  function reset() {
    S = {
      state: 'menu', t: 0, play: 0, score: 0, lives: 3, inv: 0, level: 1, xp: 0, need: 8,
      ship: { x: W / 2, tx: W / 2 }, bullets: [], rocks: [], stars: [], enemies: [], parts: [], texts: [],
      boss: null, bossesDown: 0, perks: {}, choice: null, choiceT: 0, fire: 0.3, spawn: 1, starT: 1.5, enemyT: 10,
      shieldT: 0, regen: 0, shake: 0, overT: 0, newBest: false, streak: 0, streakT: 0, ult: 0, wave: 0, saveT: 0,
      mode: 'normal', rushN: 0, rushNext: 0, rushWon: false, shE: 1, stHp: STATION_HP, stStars: 0, stFlash: 0, newModeBest: false
    };
  }
  function perk(id) { return S.perks[id] || 0; }
  function zone() { return ZONES[S.bossesDown % ZONES.length]; }
  function shipY() { return H * 0.82; }
  function shipR() { return U * 0.045; }

  function burst(x, y, color, n, sp) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, v = rnd(0.3, 1) * sp * U;
      S.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.3, 0.7), max: 0.7, col: color, s: rnd(1.5, 3.5) });
    }
  }
  function float(x, y, s, col, life) { S.texts.push({ x: x, y: y, s: s, col: col, life: life || 0.9, max: life || 0.9 }); }

  function start(mode) {
    var keep = best; reset(); best = keep;
    S.mode = mode || 'normal';
    S.state = 'play'; S.ship.x = S.ship.tx = W / 2;
    clearSave();
    rng = Math.random;
    if (S.mode === 'sira') {
      if (duel.scores[0] >= 0 && duel.scores[1] < 0) duel.turn = 1; // 2. oyuncunun sırası
      else { duel.turn = 0; duel.scores = [-1, -1]; duel.seed = (Math.random() * 1e9) | 0; }
      rng = seeded(duel.seed);
      float(W / 2, H * 0.36, 'OYUNCU ' + (duel.turn + 1), duel.turn ? '#ff5252' : '#40c4ff', 2.5);
    }
    if (S.mode === 'patron') { S.level = 3; spawnBoss(); }
    var mi = modeInfo(S.mode);
    if (mi) float(W / 2, H * 0.3, mi.t.toLocaleUpperCase('tr-TR'), mi.col, 2.5);
  }
  function repairStation(n) {
    if (S.stHp >= STATION_HP) return;
    S.stHp = Math.min(STATION_HP, S.stHp + n);
    float(W / 2, H * 0.86, 'İSTASYON ONARILDI +' + n, '#69f0ae', 1);
  }
  function endGame() {
    S.state = 'over'; S.overT = 0; S.choice = null;
    S.bullets = []; S.enemies.forEach(function (e) { burst(e.x, e.y, '#ff4081', 10, 0.6); }); S.enemies = [];
    if (S.mode === 'normal') { if (S.score > best) { best = S.score; S.newBest = true; saveBest(); } } // ana rekor yalnızca normal oyundan
    else if (S.mode === 'sira') duel.scores[duel.turn] = S.score;
    else {
      var v = S.mode === 'kule' ? S.level : S.mode === 'patron' ? (S.rushWon ? Math.round(S.play * 10) : 0) : S.score;
      var old = modeBest(S.mode);
      if (v > 0 && (old === 0 || (S.mode === 'patron' ? v < old : v > old))) { try { localStorage.setItem('yk_mod_' + S.mode, String(v)); } catch (e) { } S.newModeBest = true; }
    }
    clearSave();
  }

  // ---------- kaldığın yerden devam ----------
  var SAVE_KEY = 'yk_devam';
  function saveRun() {
    if (S.state !== 'play' && S.state !== 'pause') return;
    if (S.mode === 'sira' || S.mode === 'patron') return; // süreye/sıraya bağlı modlar kaydedilmez
    try {
      var o = JSON.parse(JSON.stringify(S)); o.state = 'pause'; o.parts = []; o.texts = []; o.choice = null;
      o.sx = S.ship.x / W; o.ship.x = o.ship.tx = 0; // ekran boyutu değişebilir
      localStorage.setItem(SAVE_KEY, JSON.stringify(o));
    } catch (e) { /* özel pencere */ }
  }
  function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } }
  function savedInfo() { try { var o = JSON.parse(localStorage.getItem(SAVE_KEY)); var mi = modeInfo(o.mode); return (mi ? mi.t + ' • ' : '') + 'Sv ' + o.level + ' • ' + o.score + ' puan'; } catch (e) { return ''; } }
  function resumeRun() {
    try {
      var o = JSON.parse(localStorage.getItem(SAVE_KEY)); if (!o) return;
      var keep = best; reset(); best = keep;
      for (var k in o) S[k] = o[k];
      S.ship.x = S.ship.tx = (o.sx || 0.5) * W; S.inv = 2; S.state = 'pause'; rng = Math.random;
      clearSave();
    } catch (e) { clearSave(); }
  }
  function pauseGame() { if (S.state === 'play') { S.state = 'pause'; saveRun(); } }
  document.addEventListener('visibilitychange', function () { if (document.hidden) pauseGame(); });
  window.addEventListener('pagehide', function () { if (S && (S.state === 'play' || S.state === 'pause')) saveRun(); });
  window.addEventListener('blur', function () { pauseGame(); });

  // ---------- doğuranlar ----------
  function spawnRock(big) {
    var r = U * (big ? srnd(0.075, 0.1) : srnd(0.03, 0.065));
    var hp = (1 + (r / U - 0.035) / 0.05 * 2) * Math.pow(1.13, S.level - 1);
    var shape = []; for (var i = 0; i < 9; i++) shape.push(srnd(0.78, 1));
    S.rocks.push({ x: srnd(r, W - r), y: -r, r: r, vx: srnd(-30, 30), vy: (srnd(0.18, 0.3) + S.level * 0.012) * H, a: srnd(0, 6), spin: srnd(-1.5, 1.5),
      shape: shape, hp: hp, flash: 0, child: false, plasma: false });
  }
  function plasma(x, y, a, sp) {
    S.rocks.push({ x: x, y: y, r: U * 0.016, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a: 0, spin: 0, shape: null, hp: 1, flash: 0, child: true, plasma: true });
  }
  function spawnEnemy() {
    var roll = rng(), kind = 'ufo';
    if (S.level >= 6 && roll < 0.35) kind = 'kamikaze';
    else if (S.level >= 8 && roll > 0.7) kind = 'shield';
    var r = U * (kind === 'kamikaze' ? 0.05 : 0.07), x = srnd(r * 2, W - r * 2);
    var hp = (kind === 'kamikaze' ? 1.6 : 3) * Math.pow(1.15, S.level - 1);
    S.enemies.push({ x: x, bx: x, y: -r, r: r, hp: hp, max: hp, t: 0, shoot: 1.2, flash: 0, kind: kind,
      sh: kind === 'shield' ? hp * 1.2 : 0, lock: 0, dash: false, dvx: 0, dvy: 0 });
  }
  function hurtEnemy(en, dmg) {
    if (en.sh > 0) { en.sh -= dmg; if (en.sh <= 0) { en.hp += en.sh; en.sh = 0; burst(en.x, en.y, '#40c4ff', 18, 0.6); float(en.x, en.y, 'KALKAN KIRILDI', '#40c4ff', 0.7); } }
    else en.hp -= dmg;
  }
  function killEnemy(en) {
    burst(en.x, en.y, '#ff4081', 24, 0.8); kill(en.x, en.y, 20, '#ff80ab'); gainXp(3); chargeUlt(0.08);
    if (Math.random() < 0.3) S.stars.push({ x: en.x, y: en.y, r: U * 0.03, vy: H * 0.2, ph: 0 });
  }
  // ---------- süper güç ----------
  function chargeUlt(v) {
    if (S.state !== 'play') return;
    var was = S.ult < 1; S.ult = Math.min(1, S.ult + v);
    if (was && S.ult >= 1) float(W / 2, H * 0.5, 'SÜPER GÜÇ HAZIR!', '#00e5ff', 1.4);
  }
  function ultBtn() { var r = U * 0.085; return { x: W - r * 2.35, y: H * 0.56 - r, w: r * 2, h: r * 2, r: r }; }
  function fireUlt() {
    if (S.ult < 1 || S.state !== 'play' || S.choice) return;
    S.ult = 0; S.wave = 0.01; S.shake = 0.7; S.inv = Math.max(S.inv, 1);
    var rs = S.rocks; S.rocks = [];
    rs.forEach(function (m) { burst(m.x, m.y, m.plasma ? '#ff80ab' : '#ffab40', 8, 0.5); if (!m.plasma) { S.score += 5 * S.level; gainXp(1); } });
    S.enemies.forEach(function (e) { burst(e.x, e.y, '#ff4081', 20, 0.8); S.score += 20 * S.level; });
    S.enemies = [];
    if (S.boss) damageBoss(S.boss.max * 0.3);
    float(W / 2, H * 0.42, 'SÜPER GÜÇ!', '#00e5ff', 1.2);
  }
  function spawnBoss() {
    var hp = 25 + 12 * S.level;
    S.boss = { x: W / 2, y: -U * 0.2, r: U * 0.16, hp: hp, max: hp, t: 0, shoot: 2, flash: 0, mad: false };
    float(W / 2, H * 0.3, 'PATRON GELİYOR!', '#ff5252', 1.8);
    S.shake = 0.5;
  }

  // ---------- güç kartı ----------
  function rollPerks() {
    var pool = PERKS.filter(function (p) {
      return perk(p.id) < p.max && (p.id !== 'heal' || S.lives < 3 || (S.mode === 'istasyon' && S.stHp < STATION_HP)) &&
        (S.mode !== 'kalkan' || KALKAN_PERKS.indexOf(p.id) >= 0); // kalkan modunda ateş yok: silah gücü çıkmaz
    });
    var out = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return out;
  }
  function gainXp(n) {
    if (S.state !== 'play') return;
    S.xp += n;
    if (S.xp >= S.need && !S.choice) {
      S.xp -= S.need; S.need += 6;
      var ch = rollPerks();
      // bütün güçler dolu ve can tamsa seçim ekranı açılmaz (boş ekranda oyun donardı): puan verilir
      if (ch.length) { S.choice = ch; S.choiceT = 0; } else { var bonus = 50 * S.level; S.score += bonus; float(W / 2, H * 0.4, 'GÜÇLER DOLU +' + bonus, '#ffd740', 1.2); }
    }
  }
  function choose(p) {
    S.perks[p.id] = perk(p.id) + 1;
    if (p.id === 'heal') { S.lives = Math.min(3, S.lives + 1); if (S.mode === 'istasyon') repairStation(3); }
    S.choice = null; S.inv = Math.max(S.inv, 0.8);
    float(W / 2, H * 0.45, p.t.toLocaleUpperCase('tr-TR'), p.col, 1.2);
    burst(S.ship.x, shipY(), p.col, 24, 0.8);
  }
  function perkCard(i) {
    var w = Math.min(W * 0.88, U * 0.9), h = U * 0.2;
    return { x: (W - w) / 2, y: H * 0.34 + i * (h + U * 0.04), w: w, h: h };
  }

  // ---------- puan ----------
  function kill(x, y, base, col) {
    S.streak++; S.streakT = 1.2;
    var mult = 1 + Math.min(S.streak, 20) / 10;
    var g = Math.round(base * S.level * mult);
    S.score += g; float(x, y, '+' + g, col || '#ffffffaa', 0.7);
    if (S.streak > 0 && S.streak % 10 === 0) float(W / 2, H * 0.4, 'SERİ x' + S.streak + '!', '#ff9100', 1);
  }
  function destroyRock(m) {
    burst(m.x, m.y, '#ffab40', 12, 0.6);
    if (!m.child && m.r > U * 0.07) {
      for (var s = -1; s <= 1; s += 2) {
        var r = m.r * 0.55, shape = []; for (var i = 0; i < 9; i++) shape.push(rnd(0.78, 1));
        S.rocks.push({ x: m.x + s * r, y: m.y, r: r, vx: s * 90, vy: m.vy * 0.9, a: 0, spin: s, shape: shape, hp: m.hp * 0.0 + 1 * Math.pow(1.13, S.level - 1), flash: 0, child: true, plasma: false });
      }
    }
    kill(m.x, m.y, 5, '#ffcc80');
    gainXp(1); chargeUlt(0.025);
  }

  function hit() {
    if (S.inv > 0) return;
    if (S.shieldT > 0) { S.shieldT = 0; S.inv = 0.6; burst(S.ship.x, shipY(), '#90caf9', 20, 0.7); return; }
    S.lives--; S.inv = 1.6; S.shake = 0.6; S.streak = 0;
    burst(S.ship.x, shipY(), '#ff5252', 30, 0.9);
    if (S.lives <= 0) endGame();
  }

  // ---------- güncelle ----------
  function update(dt) {
    S.t += dt;
    if (S.shake > 0) S.shake -= dt;
    for (var i = S.parts.length - 1; i >= 0; i--) { var p = S.parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt; if (p.life <= 0) S.parts.splice(i, 1); }
    for (i = S.texts.length - 1; i >= 0; i--) { var tx = S.texts[i]; tx.y -= U * 0.08 * dt; tx.life -= dt; if (tx.life <= 0) S.texts.splice(i, 1); }
    if (S.state === 'over') { S.overT += dt; return; }
    if (S.state !== 'play') return;
    if (S.choice) { S.choiceT += dt; return; }

    S.play += dt;
    if (S.wave > 0) { S.wave += dt; if (S.wave > 0.8) S.wave = 0; }
    S.saveT += dt; if (S.saveT > 3) { S.saveT = 0; saveRun(); }
    if (S.rushWon) { endGame(); return; } // patron yarışı kazanıldı (döngü dışında bitir)
    if (S.mode === 'patron' && !S.boss && S.rushNext > 0) { S.rushNext -= dt; if (S.rushNext <= 0) { S.level += 2; spawnBoss(); } }
    if (S.mode === 'kalkan') S.shE = Math.min(1, S.shE + 0.04 * dt);
    if (S.stFlash > 0) S.stFlash -= dt;
    var lv = S.mode === 'patron' ? S.level : 1 + Math.floor(S.play / 15);
    if (lv > S.level) {
      S.level = lv;
      if (S.mode === 'kule') { var rw = 40 * lv; S.score += rw; float(W / 2, H * 0.24, 'KAT ' + lv + '  +' + rw, '#b388ff', 1.4); }
      else float(W / 2, H * 0.24, 'SEVİYE ' + lv, '#80d8ff', 1.2);
      if (lv % 5 === 0 && !S.boss && S.mode !== 'kalkan') spawnBoss(); // kalkan modunda vuracak silah yok
    }
    if (S.inv > 0) S.inv -= dt;
    if (S.streakT > 0) { S.streakT -= dt; if (S.streakT <= 0) S.streak = 0; }

    // gemi parmağı izler
    var sx = S.ship;
    sx.x += (sx.tx - sx.x) * Math.min(1, dt * 14);
    sx.x = Math.max(shipR(), Math.min(W - shipR(), sx.x));
    var sy = shipY(), sr = shipR();

    // kalkan
    if (S.shieldT > 0) S.shieldT -= dt;
    if (perk('shield') > 0) { S.regen -= dt; if (S.regen <= 0) { S.shieldT = 4; S.regen = 20 - 5 * perk('shield'); } }

    // ateş
    S.fire -= dt;
    if (S.fire <= 0 && S.mode !== 'kalkan') {
      S.fire = 0.16 / (1 + 0.3 * perk('rate'));
      var n = 1 + perk('multi'), dmg = 0.55 * (1 + 0.5 * perk('power'));
      for (var k = 0; k < n; k++) {
        var off = (k - (n - 1) / 2), ang = -Math.PI / 2 + off * 0.09;
        S.bullets.push({ x: sx.x + off * sr * 0.45, y: sy - sr, vx: Math.cos(ang) * 1.15 * H, vy: Math.sin(ang) * 1.15 * H, dmg: dmg, dead: false });
      }
    }

    // doğurma
    if (!S.boss) {
      S.spawn -= dt;
      if (S.spawn <= 0) { spawnRock(rng() < 0.18 + S.level * 0.01); S.spawn = Math.max(0.28, 1.05 - S.level * 0.06) * srnd(0.7, 1.3); }
      if (S.level >= 3 && S.mode !== 'kalkan') { S.enemyT -= dt; if (S.enemyT <= 0) { spawnEnemy(); S.enemyT = Math.max(3.5, 10 - (S.level - 3) * 0.7) * srnd(0.7, 1.3); } }
    }
    S.starT -= dt;
    if (S.starT <= 0) { S.starT = srnd(0.9, 1.8); S.stars.push({ x: srnd(U * 0.05, W - U * 0.05), y: -U * 0.03, r: U * 0.03, vy: H * 0.22, ph: rnd(0, 6) }); }

    // mermiler
    for (i = S.bullets.length - 1; i >= 0; i--) {
      var b = S.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < -U * 0.1) { S.bullets.splice(i, 1); continue; }
      if (S.boss && d2(b.x, b.y, S.boss.x, S.boss.y) < Math.pow(S.boss.r * 1.1, 2)) { damageBoss(b.dmg); S.bullets.splice(i, 1); continue; }
      for (var e = 0; e < S.enemies.length && !b.dead; e++) {
        var en = S.enemies[e];
        if (d2(b.x, b.y, en.x, en.y) < Math.pow(en.r * 1.1, 2)) {
          hurtEnemy(en, b.dmg); en.flash = 0.08; b.dead = true;
          if (en.hp <= 0) { S.enemies.splice(e, 1); killEnemy(en); }
        }
      }
      for (var m = 0; m < S.rocks.length && !b.dead; m++) {
        var rk = S.rocks[m];
        if (rk.plasma || rk.y < -rk.r) continue;
        if (d2(b.x, b.y, rk.x, rk.y) < Math.pow(rk.r * 1.05, 2)) {
          rk.hp -= b.dmg; rk.flash = 0.08; b.dead = true;
          if (rk.hp <= 0) { S.rocks.splice(m, 1); destroyRock(rk); }
        }
      }
      if (b.dead) S.bullets.splice(i, 1);
    }

    // yörünge topları
    var orbs = orbitPos();
    for (k = 0; k < orbs.length; k++) {
      for (m = S.rocks.length - 1; m >= 0; m--) {
        rk = S.rocks[m];
        if (d2(orbs[k][0], orbs[k][1], rk.x, rk.y) < Math.pow(rk.r + U * 0.022, 2)) {
          if (rk.plasma) { S.rocks.splice(m, 1); burst(rk.x, rk.y, '#ffd740', 6, 0.3); continue; }
          rk.hp -= 4.4 * dt * (1 + 0.5 * perk('power')); rk.flash = 0.05;
          if (rk.hp <= 0) { S.rocks.splice(m, 1); destroyRock(rk); }
        }
      }
    }

    // göktaşları ve plazma
    for (i = S.rocks.length - 1; i >= 0; i--) {
      rk = S.rocks[i];
      rk.x += rk.vx * dt; rk.y += rk.vy * dt; rk.a += rk.spin * dt; if (rk.flash > 0) rk.flash -= dt;
      if (rk.y - rk.r > H || rk.x < -rk.r * 3 || rk.x > W + rk.r * 3 || rk.y < -H) {
        var escaped = S.mode === 'istasyon' && !rk.plasma && rk.y - rk.r > H;
        S.rocks.splice(i, 1);
        if (escaped) {
          S.stHp--; S.stFlash = 0.3; S.shake = Math.max(S.shake, 0.3);
          float(Math.max(W * 0.1, Math.min(W * 0.9, rk.x)), H * 0.9, 'İSTASYON -1', '#ff5252', 0.8);
          if (S.stHp <= 0) { endGame(); return; }
        }
        continue;
      }
      if (d2(rk.x, rk.y, sx.x, sy) < Math.pow(rk.r * 0.85 + sr * 0.75, 2)) {
        if (S.mode === 'kalkan' && S.shE >= 0.25) { // kalkanla çarp ve kır
          S.rocks.splice(i, 1);
          if (rk.plasma) { S.shE -= 0.125; burst(rk.x, rk.y, '#80d8ff', 8, 0.4); } else { S.shE -= 0.25 * (rk.r > U * 0.06 ? 1.5 : 1); destroyRock(rk); }
          continue;
        }
        if (S.inv <= 0 || S.shieldT > 0) { S.rocks.splice(i, 1); burst(rk.x, rk.y, '#ff6d00', 16, 0.6); hit(); if (S.state !== 'play') return; }
      }
    }

    // yıldızlar
    for (i = S.stars.length - 1; i >= 0; i--) {
      var st = S.stars[i]; st.y += st.vy * dt; st.ph += dt * 3;
      if (st.y > H + st.r) { S.stars.splice(i, 1); continue; }
      if (d2(st.x, st.y, sx.x, sy) < Math.pow(st.r + sr * 1.2, 2)) {
        S.stars.splice(i, 1); if (S.mode === 'kalkan') S.shE = Math.min(1, S.shE + 0.12); if (S.mode === 'istasyon' && ++S.stStars % 8 === 0) repairStation(1); S.score += 10 * S.level; burst(st.x, st.y, '#ffd740', 10, 0.5); float(st.x, st.y, '+' + 10 * S.level, '#ffe57f', 0.6); gainXp(2);
      }
    }

    // düşmanlar
    for (i = S.enemies.length - 1; i >= 0; i--) {
      en = S.enemies[i]; en.t += dt; if (en.flash > 0) en.flash -= dt;
      if (en.kind === 'kamikaze') {
        if (en.dash) { en.x += en.dvx * dt; en.y += en.dvy * dt; }
        else if (en.lock > 0) { en.lock -= dt; if (en.lock <= 0) { var kdx = sx.x - en.x, kdy = sy - en.y, kd = Math.max(1, Math.sqrt(kdx * kdx + kdy * kdy)); en.dvx = kdx / kd * H * 0.9; en.dvy = kdy / kd * H * 0.9; en.dash = true; } }
        else { en.y += 0.38 * H * dt; if (en.y >= H * 0.22) { en.y = H * 0.22; en.lock = 0.8; } }
        if (en.y - en.r > H || en.x < -en.r * 3 || en.x > W + en.r * 3) { S.enemies.splice(i, 1); continue; }
        if (d2(en.x, en.y, sx.x, sy) < Math.pow(en.r * 0.8 + sr * 0.8, 2)) { S.enemies.splice(i, 1); burst(en.x, en.y, '#ff1744', 20, 0.7); hit(); if (S.state !== 'play') return; }
        continue;
      }
      en.y += 0.055 * H * dt;
      en.x = Math.max(en.r, Math.min(W - en.r, en.bx + Math.sin(en.t * 1.8) * W * 0.25));
      if (en.y - en.r > H) { S.enemies.splice(i, 1); continue; }
      en.shoot -= dt;
      if (en.shoot <= 0 && en.y > 0 && en.y < sy - sr * 4) {
        en.shoot = Math.max(1.2, 3.2 - (S.level - 3) * 0.15);
        plasma(en.x, en.y + en.r, Math.atan2(sy - en.y, sx.x - en.x), 0.2 * H + S.level * 5);
      }
      if (d2(en.x, en.y, sx.x, sy) < Math.pow(en.r * 0.8 + sr * 0.8, 2)) { S.enemies.splice(i, 1); burst(en.x, en.y, '#ff4081', 20, 0.7); hit(); if (S.state !== 'play') return; }
    }

    // patron
    var bs = S.boss;
    if (bs) {
      bs.t += dt; if (bs.flash > 0) bs.flash -= dt;
      var ty = H * 0.2;
      if (bs.y < ty) bs.y = Math.min(ty, bs.y + H * 0.25 * dt);
      bs.x = W / 2 + Math.sin(bs.t * (bs.mad ? 0.85 : 0.55)) * (W / 2 - bs.r * 1.1);
      bs.shoot -= dt;
      if (bs.shoot <= 0 && bs.y >= ty) {
        var aim = Math.atan2(sy - bs.y, sx.x - bs.x), sp = 0.22 * H;
        var z = S.bossesDown % 3;
        if (z === 0) { bs.shoot = 1.5; for (k = -1; k <= 1; k++) plasma(bs.x, bs.y + bs.r * 0.8, aim + k * 0.28, sp); }
        else if (z === 1) { bs.shoot = 0.18; plasma(bs.x, bs.y + bs.r * 0.8, Math.PI / 2 + Math.sin(bs.t * 2.2) * 1.1, sp * 0.85); }
        else { bs.shoot = 2; for (k = -3; k <= 3; k++) plasma(bs.x, bs.y + bs.r * 0.8, Math.PI / 2 + k * 0.2, sp * 0.9); }
        if (bs.mad) { bs.shoot *= 0.65; plasma(bs.x, bs.y, aim - 0.12, sp * 1.15); plasma(bs.x, bs.y, aim + 0.12, sp * 1.15); }
      }
    }
  }

  function damageBoss(dmg) {
    var b = S.boss; if (!b) return;
    b.hp -= dmg; b.flash = 0.06;
    if (!b.mad && b.hp <= b.max / 2) { b.mad = true; S.shake = 0.6; burst(b.x, b.y, '#ff1744', 40, 1); float(W / 2, b.y + b.r * 1.4, 'ÖFKELENDİ!', '#ff5252', 1.5); }
    if (b.hp <= 0) {
      burst(b.x, b.y, '#ffab00', 60, 1.3); burst(b.x, b.y, '#ffffff', 30, 1);
      var g = 150 * S.level; S.score += g; float(W / 2, H * 0.3, 'PATRON YENİLDİ! +' + g, '#ffd740', 2);
      for (var k = 0; k < 3; k++) S.stars.push({ x: b.x + (k - 1) * b.r * 0.6, y: b.y, r: U * 0.035, vy: H * 0.22, ph: k });
      S.boss = null; S.bossesDown++; S.shake = 0.8; gainXp(8); chargeUlt(0.3);
      if (S.mode === 'patron') {
        S.rushN++;
        if (S.rushN >= RUSH_BOSSES) { S.rushWon = true; float(W / 2, H * 0.42, 'YARIŞ BİTTİ: ' + S.play.toFixed(1) + ' sn', '#ffd54f', 3); }
        else { S.rushNext = 2.5; float(W / 2, H * 0.45, S.rushN + '/' + RUSH_BOSSES, '#ff8a65', 1.5); }
      }
      float(W / 2, H * 0.36, 'BÖLGE: ' + zone().name, zone().n1, 2.2);
    }
  }

  function orbitPos() {
    var n = perk('orbit'); if (!n || S.state !== 'play') return [];
    var out = [], rr = shipR() * 2.7;
    for (var k = 0; k < n + 1; k++) { var a = S.t * 3.2 + k * 6.283 / (n + 1); out.push([S.ship.x + Math.cos(a) * rr, shipY() + Math.sin(a) * rr]); }
    return out;
  }

  // ---------- çizim ----------
  var farStars = [];
  for (var i0 = 0; i0 < 120; i0++) farStars.push({ x: Math.random(), y: Math.random(), z: Math.random() });

  function drawBg() {
    var z = S.state === 'menu' ? ZONES[0] : zone(), zi = ZONES.indexOf(z);
    if (!bg || bgZone !== zi) {
      bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, z.top); bg.addColorStop(1, z.bot); bgZone = zi;
    }
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    glow(W * (0.2 + 0.08 * Math.sin(S.t * 0.05)), H * 0.25, U * 0.9, z.n1, 0.2);
    glow(W * 0.85, H * (0.55 + 0.06 * Math.sin(S.t * 0.03)), U * 0.8, z.n2, 0.15);
    var speed = S.state === 'play' && !S.choice ? 1 : 0.25;
    for (var i = 0; i < farStars.length; i++) {
      var s = farStars[i];
      s.y += (0.02 + s.z * 0.12) * speed / 60; if (s.y > 1) { s.y = 0; s.x = Math.random(); }
      var r = 0.4 + s.z * 1.4, tw = 0.5 + 0.5 * Math.sin(S.t * (1 + s.z * 3) + i);
      c.fillStyle = 'rgba(255,255,255,' + (0.3 + 0.6 * tw * s.z).toFixed(2) + ')';
      if (s.z > 0.85 && speed === 1) c.fillRect(s.x * W - r / 2, s.y * H - r * 6, r, r * 6);
      else { c.beginPath(); c.arc(s.x * W, s.y * H, r, 0, 6.283); c.fill(); }
    }
  }

  function drawShip(x, y, r) {
    glow(x, y + r * 0.9, r * 1.3, '#ff9800', 0.5);
    glow(x, y, r * 3, '#00e5ff', 0.22);
    var fl = r * (0.9 + 0.35 * Math.sin(S.t * 40));
    c.fillStyle = '#ff9800'; c.beginPath(); c.moveTo(x - r * 0.38, y + r * 0.7); c.lineTo(x, y + r * 0.7 + fl); c.lineTo(x + r * 0.38, y + r * 0.7); c.fill();
    c.fillStyle = '#fff59d'; c.beginPath(); c.moveTo(x - r * 0.2, y + r * 0.7); c.lineTo(x, y + r * 0.7 + fl * 0.6); c.lineTo(x + r * 0.2, y + r * 0.7); c.fill();
    var g = c.createLinearGradient(x - r, y, x + r, y); g.addColorStop(0, '#4dd0e1'); g.addColorStop(0.5, '#e0f7fa'); g.addColorStop(1, '#26a69a');
    c.fillStyle = g; c.beginPath();
    c.moveTo(x, y - r * 1.2); c.lineTo(x + r * 0.45, y + r * 0.1); c.lineTo(x + r * 1.05, y + r * 0.75); c.lineTo(x + r * 0.35, y + r * 0.75);
    c.lineTo(x, y + r * 0.55); c.lineTo(x - r * 0.35, y + r * 0.75); c.lineTo(x - r * 1.05, y + r * 0.75); c.lineTo(x - r * 0.45, y + r * 0.1); c.closePath(); c.fill();
    c.strokeStyle = '#0b5a52'; c.lineWidth = r * 0.08; c.stroke();
    c.fillStyle = '#1a237e'; c.beginPath(); c.ellipse(x, y - r * 0.25, r * 0.18, r * 0.3, 0, 0, 6.283); c.fill();
  }

  function drawRock(m) {
    if (m.plasma) { glow(m.x, m.y, m.r * 4, '#ff4081', 0.8); c.fillStyle = '#ffe4ef'; c.beginPath(); c.arc(m.x, m.y, m.r * 0.6, 0, 6.283); c.fill(); return; }
    glow(m.x, m.y, m.r * 1.9, '#ff6d00', 0.15);
    c.beginPath();
    for (var i = 0; i < m.shape.length; i++) { var a = m.a + i * 6.283 / m.shape.length, rr = m.r * m.shape[i]; if (i) c.lineTo(m.x + Math.cos(a) * rr, m.y + Math.sin(a) * rr); else c.moveTo(m.x + Math.cos(a) * rr, m.y + Math.sin(a) * rr); }
    c.closePath();
    var g = c.createRadialGradient(m.x - m.r * 0.35, m.y - m.r * 0.35, m.r * 0.1, m.x, m.y, m.r * 1.1);
    g.addColorStop(0, m.flash > 0 ? '#ffffff' : '#a1887f'); g.addColorStop(1, '#3e2723');
    c.fillStyle = g; c.fill(); c.strokeStyle = '#2b1b17'; c.lineWidth = m.r * 0.08; c.stroke();
    c.fillStyle = 'rgba(40,25,20,.55)'; c.beginPath(); c.arc(m.x + m.r * 0.25, m.y + m.r * 0.15, m.r * 0.18, 0, 6.283); c.fill();
  }

  function drawStar(s) {
    glow(s.x, s.y, s.r * 2.4, '#ffd740', 0.45);
    c.save(); c.translate(s.x, s.y); c.rotate(Math.sin(s.ph) * 0.3); c.fillStyle = '#ffd740'; c.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? s.r * 0.45 : s.r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    c.closePath(); c.fill(); c.strokeStyle = '#ff8f00'; c.lineWidth = s.r * 0.1; c.stroke(); c.restore();
  }

  function drawEnemy(e) {
    var r = e.r;
    if (e.kind === 'kamikaze') {
      if (e.lock > 0) { c.strokeStyle = (S.t * 16 | 0) % 2 ? 'rgba(255,23,68,.8)' : 'rgba(255,23,68,.35)'; c.lineWidth = U * 0.004; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(S.ship.x, shipY()); c.stroke(); }
      var ang = e.dash ? Math.atan2(e.dvy, e.dvx) : Math.atan2(shipY() - e.y, S.ship.x - e.x);
      glow(e.x, e.y, r * 2.2, '#ff1744', 0.4);
      c.save(); c.translate(e.x, e.y); c.rotate(ang);
      c.fillStyle = e.flash > 0 ? '#fff' : '#d50000'; c.beginPath(); c.moveTo(r * 1.2, 0); c.lineTo(-r * 0.8, -r * 0.75); c.lineTo(-r * 0.4, 0); c.lineTo(-r * 0.8, r * 0.75); c.closePath(); c.fill();
      c.fillStyle = '#ffea00'; c.beginPath(); c.arc(r * 0.15, 0, r * 0.16, 0, 6.283); c.fill(); c.restore();
      return;
    }
    glow(e.x, e.y, r * 2.6, '#ff4081', 0.35);
    c.fillStyle = 'rgba(128,216,255,.67)'; c.beginPath(); c.ellipse(e.x, e.y - r * 0.32, r * 0.45, r * 0.42, 0, 0, 6.283); c.fill();
    var g = c.createLinearGradient(0, e.y - r * 0.32, 0, e.y + r * 0.42); g.addColorStop(0, '#b0bec5'); g.addColorStop(1, '#37474f');
    c.fillStyle = e.flash > 0 ? '#ffffff' : g; c.beginPath(); c.ellipse(e.x, e.y + r * 0.05, r, r * 0.37, 0, 0, 6.283); c.fill();
    c.strokeStyle = '#ff4081'; c.lineWidth = r * 0.07; c.stroke();
    for (var k = 0; k < 4; k++) { var a = e.t * 5 + k * 1.57; if (Math.sin(a) < -0.2) continue; c.fillStyle = k % 2 ? '#00e5ff' : '#ffea00'; c.beginPath(); c.arc(e.x + Math.cos(a) * r * 0.7, e.y + r * 0.05, r * 0.09, 0, 6.283); c.fill(); }
    c.fillStyle = '#76ff03'; c.beginPath(); c.arc(e.x, e.y - r * 0.35, r * 0.14, 0, 6.283); c.fill();
    if (e.sh > 0) { var f = Math.min(1, e.sh / (e.max * 1.2)); c.fillStyle = 'rgba(64,196,255,' + (0.15 + 0.25 * f).toFixed(2) + ')'; c.beginPath(); c.arc(e.x, e.y, r * 1.35, 0, 6.283); c.fill();
      c.strokeStyle = '#80d8ff'; c.lineWidth = r * (0.05 + 0.1 * f); c.stroke(); }
  }

  function drawBoss(b) {
    var r = b.r, z = zone();
    glow(b.x, b.y, r * (b.mad ? 2.9 : 2.4), b.mad ? '#ff1744' : z.n1, b.mad ? 0.5 + 0.2 * Math.sin(S.t * 14) : 0.35);
    c.beginPath();
    for (var i = 0; i < 6; i++) { var a = b.t * 0.3 + i * 1.047; c.lineTo(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r); }
    c.closePath();
    var g = c.createRadialGradient(b.x, b.y, r * 0.1, b.x, b.y, r); g.addColorStop(0, '#5d4037'); g.addColorStop(1, '#1b0f0b');
    c.fillStyle = b.flash > 0 ? '#ffffff' : g; c.fill();
    c.strokeStyle = b.mad ? ((S.t * 10 | 0) % 2 ? '#ffea00' : '#ff1744') : z.n2; c.lineWidth = r * 0.05; c.stroke();
    for (i = 0; i < 6; i++) { a = b.t * 0.3 + i * 1.047 + 0.5; c.beginPath(); c.moveTo(b.x + Math.cos(a) * r * 0.25, b.y + Math.sin(a) * r * 0.25); c.lineTo(b.x + Math.cos(a) * r * 0.85, b.y + Math.sin(a) * r * 0.85); c.stroke(); }
    glow(b.x, b.y, r * 0.5, '#ffea00', 0.8);
    c.fillStyle = '#ffea00'; c.beginPath(); c.arc(b.x, b.y, r * (b.mad ? 0.2 : 0.15), 0, 6.283); c.fill();
    c.fillStyle = '#000'; c.beginPath(); c.arc(b.x, b.y, r * 0.07, 0, 6.283); c.fill();
    // can çubuğu
    var bw = Math.min(W * 0.5, U * 0.55), bx = W / 2 - bw / 2, by = U * 0.085 + 12;
    text(z.boss, W / 2, by - 6, U * 0.03, '#ff8a80');
    c.fillStyle = 'rgba(255,255,255,.2)'; roundRect(bx, by, bw, U * 0.022, U * 0.011); c.fill();
    var hg = c.createLinearGradient(bx, 0, bx + bw, 0); hg.addColorStop(0, '#ffea00'); hg.addColorStop(1, '#ff1744');
    c.fillStyle = hg; roundRect(bx, by, Math.max(U * 0.022, bw * Math.max(0, b.hp / b.max)), U * 0.022, U * 0.011); c.fill();
  }

  function button(x, y, w, h, label, col) {
    glow(x + w * 0.3, y + h / 2, h * 1.6, col, 0.3); glow(x + w * 0.7, y + h / 2, h * 1.6, col, 0.3);
    var g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, col); g.addColorStop(1, '#00000099');
    c.fillStyle = col; roundRect(x, y, w, h, h / 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.14)'; roundRect(x + h * 0.3, y + h * 0.08, w - h * 0.6, h * 0.42, h * 0.3); c.fill();
    text(label, x + w / 2, y + h * 0.64, h * 0.42, '#ffffff');
  }
  function pauseBtn() { var s = U * 0.12; return { x: W - s * 1.25, y: 50, w: s, h: s }; } // sağ üstteki "Sayfaya dön" bağlantısının altında
  function resumeBtn() { var w = U * 0.6, h = U * 0.12; return { x: W / 2 - w / 2, y: H * 0.45, w: w, h: h }; }
  function menuBtn() { var w = U * 0.6, h = U * 0.12; return { x: W / 2 - w / 2, y: H * 0.45 + U * 0.16, w: w, h: h }; }
  function contBtn() { var w = U * 0.72, h = U * 0.11; var p = playBtn(); return { x: W / 2 - w / 2, y: p.y - h - U * 0.04, w: w, h: h }; }
  function playBtn() { var w = U * 0.6, h = U * 0.14; return { x: W / 2 - w / 2, y: H * 0.66, w: w, h: h }; }
  function modesBtn() { var p = playBtn(), w = U * 0.6, h = U * 0.1; return { x: W / 2 - w / 2, y: p.y + p.h + U * 0.035, w: w, h: h }; }
  function modeRow(i) { var w = Math.min(W * 0.92, U * 0.95), h = U * 0.19; return { x: W / 2 - w / 2, y: H * 0.16 + i * (h + U * 0.025), w: w, h: h }; }
  function backBtn() { var w = U * 0.5, h = U * 0.11; return { x: W / 2 - w / 2, y: Math.max(modeRow(MODES.length - 1).y + U * 0.2, H * 0.84), w: w, h: h }; }
  function overMenuBtn() { var p = playBtn(), w = U * 0.5, h = U * 0.1; return { x: W / 2 - w / 2, y: p.y + p.h + U * 0.035, w: w, h: h }; }
  function inBox(b, x, y) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }

  function draw() {
    c.save();
    if (S.shake > 0 && S.state === 'play') c.translate(rnd(-1, 1) * S.shake * U * 0.02, rnd(-1, 1) * S.shake * U * 0.02);
    drawBg();
    var i;
    for (i = 0; i < S.stars.length; i++) drawStar(S.stars[i]);
    for (i = 0; i < S.rocks.length; i++) drawRock(S.rocks[i]);
    for (i = 0; i < S.enemies.length; i++) drawEnemy(S.enemies[i]);
    if (S.boss) drawBoss(S.boss);
    c.fillStyle = '#80deea';
    for (i = 0; i < S.bullets.length; i++) { var b = S.bullets[i]; glow(b.x, b.y, U * 0.03, '#00e5ff', 0.5); c.fillRect(b.x - U * 0.004, b.y - U * 0.035, U * 0.008, U * 0.035); }
    var orbs = orbitPos();
    for (i = 0; i < orbs.length; i++) { glow(orbs[i][0], orbs[i][1], U * 0.06, '#ffd740', 0.6); c.fillStyle = '#fff8e1'; c.beginPath(); c.arc(orbs[i][0], orbs[i][1], U * 0.018, 0, 6.283); c.fill(); }
    if (S.state === 'play' && !(S.inv > 0 && (S.t * 12 | 0) % 2 === 0)) drawShip(S.ship.x, shipY(), shipR());
    if (S.state === 'play' && S.shieldT > 0) { c.strokeStyle = 'rgba(144,202,249,.7)'; c.lineWidth = U * 0.006; c.beginPath(); c.arc(S.ship.x, shipY(), shipR() * 1.7, 0, 6.283); c.stroke(); glow(S.ship.x, shipY(), shipR() * 2, '#64b5f6', 0.3); }
    for (i = 0; i < S.parts.length; i++) { var p = S.parts[i]; c.globalAlpha = Math.max(0, p.life / p.max); c.fillStyle = p.col; c.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
    c.globalAlpha = 1;
    for (i = 0; i < S.texts.length; i++) { var t = S.texts[i]; c.globalAlpha = Math.min(1, t.life / t.max * 2); text(t.s, t.x, t.y, U * 0.045, t.col); }
    c.globalAlpha = 1;
    c.restore();

    if (S.state === 'menu') drawMenu();
    else if (S.state === 'play') { drawHud(); if (S.choice) drawChoice(); }
    else if (S.state === 'pause') { drawHud(); drawPause(); }
    else if (S.state === 'over') drawOver();
    else if (S.state === 'modes') drawModes();
  }

  function drawHud() {
    var x = U * 0.05, y = U * 0.05;
    text(String(S.score), x, y + U * 0.07, U * 0.08, '#e0f7fa', 'left', 900);
    text((S.mode === 'normal' ? 'REKOR ' + best : S.mode === 'sira' ? 'SIRAYLA OYNA' : 'MOD REKORU ' + modeBestText(S.mode)) + '   SEVİYE ' + S.level, x, y + U * 0.115, U * 0.032, '#b0bec5', 'left', 700);
    for (var i = 0; i < 3; i++) {
      var hx = x + U * 0.03 + i * U * 0.065, hy = y + U * 0.17;
      c.fillStyle = i < S.lives ? '#ff5252' : 'rgba(255,255,255,.25)';
      c.beginPath(); c.moveTo(hx, hy + U * 0.02);
      c.bezierCurveTo(hx - U * 0.045, hy - U * 0.01, hx - U * 0.02, hy - U * 0.04, hx, hy - U * 0.015);
      c.bezierCurveTo(hx + U * 0.02, hy - U * 0.04, hx + U * 0.045, hy - U * 0.01, hx, hy + U * 0.02); c.fill();
    }
    var bw = U * 0.3, by = y + U * 0.22;
    c.fillStyle = 'rgba(255,255,255,.15)'; roundRect(x, by, bw, U * 0.016, U * 0.008); c.fill();
    c.fillStyle = '#00e5ff'; roundRect(x, by, Math.max(U * 0.016, bw * S.xp / S.need), U * 0.016, U * 0.008); c.fill();
    text('GÜÇ', x + bw + U * 0.015, by + U * 0.016, U * 0.026, '#80deea', 'left');
    drawModeHud(x, by + U * 0.075);
    if (S.streak >= 3) { text('SERİ ' + S.streak, W - U * 0.05, y + U * 0.21, U * 0.05, '#ff9100', 'right', 900); }
    // duraklat düğmesi
    var pb = pauseBtn(); c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(pb.x + pb.w / 2, pb.y + pb.h / 2, pb.w / 2, 0, 6.283); c.fill();
    c.fillStyle = '#fff'; c.fillRect(pb.x + pb.w * 0.34, pb.y + pb.h * 0.3, pb.w * 0.1, pb.h * 0.4); c.fillRect(pb.x + pb.w * 0.56, pb.y + pb.h * 0.3, pb.w * 0.1, pb.h * 0.4);
    // süper güç düğmesi
    var ub = ultBtn(), ucx = ub.x + ub.r, ucy = ub.y + ub.r, ready = S.ult >= 1;
    if (ready) glow(ucx, ucy, ub.r * 2.6, '#00e5ff', 0.5 + 0.25 * Math.sin(S.t * 6));
    c.fillStyle = ready ? '#00b8d4' : 'rgba(255,255,255,.2)'; c.beginPath(); c.arc(ucx, ucy, ub.r, 0, 6.283); c.fill();
    c.strokeStyle = '#00e5ff'; c.lineWidth = ub.r * 0.12; c.beginPath(); c.arc(ucx, ucy, ub.r * 1.05, -Math.PI / 2, -Math.PI / 2 + 6.283 * S.ult); c.stroke();
    text('⚡', ucx, ucy + ub.r * 0.35, ub.r, '#ffffff');
    if (S.wave > 0) { c.strokeStyle = 'rgba(0,229,255,' + (1 - S.wave / 0.8).toFixed(2) + ')'; c.lineWidth = U * 0.02; c.beginPath(); c.arc(S.ship.x, shipY(), S.wave * H * 1.4, 0, 6.283); c.stroke(); }
    if (S.play < 4) {
      c.globalAlpha = Math.min(1, 4 - S.play);
      text('← Parmağını kaydır →', W / 2, H * 0.62, U * 0.05, '#ffffff');
      text('Göktaşlarından kaç, yıldızları topla', W / 2, H * 0.62 + U * 0.07, U * 0.035, '#b0bec5', 'center', 600);
      c.globalAlpha = 1;
    }
  }

  function drawModeHud(x, y) {
    var s = U * 0.036;
    if (S.mode === 'kule') text('KAT ' + S.level, x, y, s, '#b388ff', 'left', 800);
    else if (S.mode === 'patron') text('PATRON ' + S.rushN + '/' + RUSH_BOSSES + '  •  ' + S.play.toFixed(1) + ' sn', x, y, s, '#ff8a65', 'left', 800);
    else if (S.mode === 'sira') text('OYUNCU ' + (duel.turn + 1) + (duel.turn === 1 ? '  •  HEDEF ' + duel.scores[0] : ''), x, y, s, duel.turn ? '#ff5252' : '#40c4ff', 'left', 800);
    else if (S.mode === 'kalkan') {
      var bw = U * 0.3;
      text('KALKAN', x, y, U * 0.028, '#80d8ff', 'left', 800);
      c.fillStyle = 'rgba(255,255,255,.2)'; roundRect(x + U * 0.13, y - U * 0.022, bw, U * 0.022, U * 0.011); c.fill();
      c.fillStyle = S.shE >= 0.25 ? '#40c4ff' : '#ff5252'; roundRect(x + U * 0.13, y - U * 0.022, Math.max(U * 0.022, bw * S.shE), U * 0.022, U * 0.011); c.fill();
      var sr = shipR(); c.strokeStyle = 'rgba(128,216,255,' + (0.3 + 0.6 * S.shE).toFixed(2) + ')'; c.lineWidth = 1 + sr * 0.12 * S.shE;
      c.beginPath(); c.arc(S.ship.x, shipY(), sr * 1.9, 0, 6.283); c.stroke(); glow(S.ship.x, shipY(), sr * 2.2, '#40c4ff', 0.25 * S.shE);
    } else if (S.mode === 'istasyon') {
      var hy = H - U * 0.05;
      c.fillStyle = S.stFlash > 0 ? '#ff1744' : '#2e7d32'; c.fillRect(0, hy, W, H - hy);
      c.fillStyle = '#69f0ae'; for (var k = 0; k < 8; k++) { c.beginPath(); c.arc(W * (k + 0.5) / 8, hy + U * 0.02, U * 0.008, 0, 6.283); c.fill(); }
      var bars = ''; for (k = 0; k < STATION_HP; k++) bars += k < S.stHp ? '■' : '□';
      text('İSTASYON ' + bars, x, y, s, '#69f0ae', 'left', 800);
    }
  }

  function drawModes() {
    c.fillStyle = 'rgba(4,6,20,.55)'; c.fillRect(0, 0, W, H);
    text('MODLAR', W / 2, H * 0.11, U * 0.09, '#ffd54f', 'center', 900);
    for (var i = 0; i < MODES.length; i++) {
      var m = MODES[i], b = modeRow(i);
      glow(b.x + b.h * 0.4, b.y + b.h / 2, b.h, m.col, 0.3);
      c.fillStyle = 'rgba(26,31,61,.9)'; roundRect(b.x, b.y, b.w, b.h, b.h * 0.2); c.fill();
      c.strokeStyle = m.col; c.lineWidth = U * 0.005; c.stroke();
      text(m.t, b.x + b.h * 0.2, b.y + b.h * 0.33, b.h * 0.21, '#ffffff', 'left', 800);
      text(m.d, b.x + b.h * 0.2, b.y + b.h * 0.6, Math.min(b.h * 0.165, fitSize(m.d, b.w - b.h * 0.35, b.h * 0.165)), '#b0bec5', 'left', 600);
      if (m.id !== 'sira') text('Rekor: ' + modeBestText(m.id), b.x + b.h * 0.2, b.y + b.h * 0.86, b.h * 0.16, m.col, 'left', 700);
    }
    var bb = backBtn(); button(bb.x, bb.y, bb.w, bb.h, 'GERİ', '#546e7a');
  }
  function fitSize(s, maxW, size) { c.font = '600 ' + size + 'px system-ui, sans-serif'; var w = c.measureText(s).width; return w > maxW ? size * maxW / w : size; }

  function drawChoice() {
    c.fillStyle = 'rgba(4,6,20,' + Math.min(0.75, S.choiceT * 2.5).toFixed(2) + ')'; c.fillRect(0, 0, W, H);
    text('SEVİYE ATLADIN!', W / 2, H * 0.24, U * 0.08, '#ffd54f', 'center', 900);
    text('Bir güç seç', W / 2, H * 0.24 + U * 0.065, U * 0.04, '#cfd8dc', 'center', 600);
    for (var i = 0; i < S.choice.length; i++) {
      var p = S.choice[i], b = perkCard(i), slide = (1 - Math.min(1, Math.max(0, S.choiceT - i * 0.07) / 0.3)) * W;
      var x = b.x + slide, h = b.h;
      glow(x + h * 0.5, b.y + h / 2, h * 0.9, p.col, 0.4);
      c.fillStyle = 'rgba(26,31,61,.92)'; roundRect(x, b.y, b.w, h, h * 0.18); c.fill();
      c.strokeStyle = p.col; c.lineWidth = U * 0.005; c.stroke();
      c.fillStyle = p.col; c.beginPath(); c.arc(x + h * 0.5, b.y + h / 2, h * 0.3, 0, 6.283); c.fill();
      text(p.g, x + h * 0.5, b.y + h * 0.61, h * 0.32, '#0d1030', 'center', 900);
      text(p.t, x + h, b.y + h * 0.43, h * 0.24, '#ffffff', 'left', 800);
      text(p.d, x + h, b.y + h * 0.72, h * 0.16, '#b0bec5', 'left', 600);
      if (p.id !== 'heal') for (var k = 0; k < p.max; k++) {
        c.fillStyle = k < perk(p.id) ? p.col : (k === perk(p.id) ? '#ffffff' : 'rgba(255,255,255,.27)');
        c.beginPath(); c.arc(x + b.w - h * 0.2 - (p.max - 1 - k) * h * 0.13, b.y + h * 0.3, h * 0.045, 0, 6.283); c.fill();
      }
    }
  }

  function drawPause() {
    c.fillStyle = 'rgba(4,6,20,.7)'; c.fillRect(0, 0, W, H);
    text('DURAKLATILDI', W / 2, H * 0.34, U * 0.1, '#ffffff', 'center', 900);
    text(S.mode === 'sira' || S.mode === 'patron' ? 'Bu modda kayıt yok, menüye çıkarsan oyun biter' : 'Oyun kaydedildi, sonra da devam edebilirsin', W / 2, H * 0.34 + U * 0.06, U * 0.035, '#b0bec5', 'center', 600);
    var a = resumeBtn(); button(a.x, a.y, a.w, a.h, 'DEVAM', '#00acc1');
    var b = menuBtn(); button(b.x, b.y, b.w, b.h, 'MENÜ', '#5e35b1');
  }

  function drawMenu() {
    var y = H * 0.2;
    c.save(); c.shadowColor = '#ffab00'; c.shadowBlur = U * 0.04;
    text('YILDIZ', W / 2, y, U * 0.15, '#ffd54f', 'center', 900);
    c.shadowColor = '#7c4dff';
    text('KAÇIŞI', W / 2, y + U * 0.15, U * 0.15, '#b388ff', 'center', 900);
    c.restore();
    drawShip(W / 2, y + U * 0.33 + Math.sin(S.t * 2) * U * 0.015, U * 0.065);
    text('Web sürümü · kısa demo', W / 2, y + U * 0.5, U * 0.038, '#b0bec5', 'center', 600);
    text('⚡ süper güç: sağdaki düğme ya da boşluk tuşu', W / 2, y + U * 0.56, U * 0.03, '#80deea', 'center', 600);
    var b = playBtn(), pulse = 1 + 0.03 * Math.sin(S.t * 4);
    if (hasSave()) { var cb = contBtn(); button(cb.x, cb.y, cb.w, cb.h, '▶ DEVAM ET (' + savedInfo() + ')', '#2e7d32'); }
    button(b.x - b.w * (pulse - 1) / 2, b.y, b.w * pulse, b.h, 'OYNA', '#00acc1');
    var mb = modesBtn(); button(mb.x, mb.y, mb.w, mb.h, 'MODLAR', '#7c4dff');
    text('REKOR: ' + best, W / 2, mb.y + mb.h + U * 0.075, U * 0.045, '#ffd54f');
    text('Tam sürüm (hikâye, 8 gemi, atölye) Android\'de', W / 2, H * 0.93, U * 0.032, '#90a4ae', 'center', 600);
  }

  function drawOver() {
    c.fillStyle = 'rgba(4,6,20,.6)'; c.fillRect(0, 0, W, H);
    c.save(); c.shadowColor = '#ff1744'; c.shadowBlur = U * 0.04;
    text('OYUN BİTTİ', W / 2, H * 0.3, U * 0.12, '#ff6e40', 'center', 900); c.restore();
    text('PUAN', W / 2, H * 0.4, U * 0.05, '#b0bec5');
    var shown = Math.round(S.score * Math.min(1, S.overT / 0.9));
    c.save(); c.shadowColor = '#00e5ff'; c.shadowBlur = U * 0.03; text(String(shown), W / 2, H * 0.4 + U * 0.17, U * 0.16, '#ffffff', 'center', 900); c.restore();
    var mi = modeInfo(S.mode), line;
    if (S.mode === 'normal') line = S.newBest ? '★ YENİ REKOR! ★' : 'REKOR: ' + best;
    else if (S.mode === 'sira') line = duelDone() ? (duel.scores[0] > duel.scores[1] ? 'OYUNCU 1 KAZANDI!' : duel.scores[1] > duel.scores[0] ? 'OYUNCU 2 KAZANDI!' : 'BERABERE!') : 'Sıra OYUNCU 2\'de: ' + duel.scores[0] + ' puanı geç';
    else if (S.mode === 'patron' && !S.rushWon) line = 'Yarış yarım kaldı (' + S.rushN + '/' + RUSH_BOSSES + ')  •  Rekor: ' + modeBestText('patron');
    else line = (S.newModeBest ? '★ YENİ MOD REKORU: ' : mi.t + ' rekoru: ') + modeBestText(S.mode);
    text(line, W / 2, H * 0.4 + U * 0.27, Math.min(U * 0.05, fitSize(line, W * 0.92, U * 0.05)), '#ffd54f');
    var sub = S.mode === 'sira' && duelDone() ? 'Oyuncu 1: ' + duel.scores[0] + '  •  Oyuncu 2: ' + duel.scores[1] : (mi ? mi.t + '  •  ' : '') + 'Seviye ' + S.level + '  •  ' + S.bossesDown + ' patron';
    text(sub, W / 2, H * 0.4 + U * 0.35, Math.min(U * 0.04, fitSize(sub, W * 0.92, U * 0.04)), '#b0bec5', 'center', 600);
    if (S.overT > 1) {
      var b = playBtn();
      button(b.x, b.y, b.w, b.h, S.mode === 'sira' && !duelDone() ? 'OYUNCU 2 BAŞLA' : 'TEKRAR OYNA', '#00acc1');
      var ob = overMenuBtn(); button(ob.x, ob.y, ob.w, ob.h, 'MENÜ', '#5e35b1');
    }
  }

  // ---------- girdi ----------
  function pos(ev) { var r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }
  cv.addEventListener('pointerdown', function (ev) {
    var p = pos(ev);
    // yalnızca OYNA / TEKRAR OYNA düğmesi oyunu başlatır
    if (S.state === 'menu') {
      if (hasSave() && inBox(contBtn(), p.x, p.y)) { resumeRun(); return; }
      if (inBox(playBtn(), p.x, p.y)) { start(); dragLock = true; return; }
      if (inBox(modesBtn(), p.x, p.y)) S.state = 'modes';
      return;
    }
    if (S.state === 'modes') {
      for (var mi = 0; mi < MODES.length; mi++) if (inBox(modeRow(mi), p.x, p.y)) { start(MODES[mi].id); dragLock = true; return; }
      if (inBox(backBtn(), p.x, p.y)) S.state = 'menu';
      return;
    }
    if (S.state === 'pause') {
      if (inBox(resumeBtn(), p.x, p.y)) { S.state = 'play'; dragLock = true; }
      else if (inBox(menuBtn(), p.x, p.y)) { saveRun(); S.state = 'menu'; S.rocks = []; S.enemies = []; S.boss = null; S.bullets = []; S.stars = []; }
      return;
    }
    if (S.state === 'over') {
      if (S.overT > 1 && inBox(playBtn(), p.x, p.y)) { start(S.mode); dragLock = true; }
      else if (S.overT > 1 && inBox(overMenuBtn(), p.x, p.y)) S.state = 'menu';
      return;
    }
    dragLock = false;
    if (S.state === 'play' && !S.choice && inBox(pauseBtn(), p.x, p.y)) { pauseGame(); return; }
    if (S.state === 'play' && !S.choice && inBox(ultBtn(), p.x, p.y)) { fireUlt(); dragLock = true; return; }
    if (S.state === 'play' && !S.choice && ev.isPrimary === false) { fireUlt(); return; } // ikinci parmak
    if (S.choice) {
      dragLock = true; // kart seçtikten sonra parmak kaysa da gemi oraya gitmesin
      if (S.choiceT < 0.45) return;
      for (var i = 0; i < S.choice.length; i++) { var b = perkCard(i); if (inBox(b, p.x, p.y)) { choose(S.choice[i]); return; } }
      return;
    }
    S.ship.tx = p.x;
  });
  var dragLock = false;
  cv.addEventListener('pointermove', function (ev) {
    if (S.state !== 'play' || S.choice) return;
    if (ev.pointerType === 'mouse') { if (!ev.buttons) dragLock = false; if (!dragLock) S.ship.tx = pos(ev).x; return; }
    if (ev.buttons && !dragLock) S.ship.tx = pos(ev).x;
  });
  window.addEventListener('keydown', function (ev) {
    if (S.state === 'pause') { if (ev.key === 'Escape' || ev.key === 'p' || ev.key === 'Enter') S.state = 'play'; return; }
    if (S.state === 'modes') { if (ev.key === 'Escape') S.state = 'menu'; return; }
    if (S.state !== 'play') { if ((ev.key === 'Enter' || ev.key === ' ') && (S.state === 'menu' || (S.state === 'over' && S.overT > 1))) start(S.state === 'over' ? S.mode : 'normal'); return; }
    if (ev.key === 'Escape' || ev.key === 'p') { pauseGame(); return; }
    if (ev.key === ' ') { ev.preventDefault(); fireUlt(); return; }
    if (S.choice && ev.key >= '1' && ev.key <= '3') { var p = S.choice[+ev.key - 1]; if (p && S.choiceT > 0.45) choose(p); return; }
    if (ev.key === 'ArrowLeft') S.ship.tx = S.ship.x - U * 0.25;
    if (ev.key === 'ArrowRight') S.ship.tx = S.ship.x + U * 0.25;
  });

  // ---------- döngü ----------
  resize(); reset();
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    try { update(dt); draw(); }
    catch (err) { // bir hata oyunu dondurmasın: duraklat ve oyunu kaydet
      if (window.console) console.error(err);
      try { S.choice = null; pauseGame(); draw(); } catch (e2) { }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // test kancası (yalnızca otomatik kontrol için)
  window.__yk = { state: function () { return S; }, start: start, pause: pauseGame, duel: function () { return duel; }, modeBest: modeBest, gainXp: gainXp, resume: resumeRun, hasSave: hasSave, fireUlt: fireUlt };
})();
