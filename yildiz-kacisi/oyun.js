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
    { name: 'Kızıl Dev', boss: 'LAV DEVİ', top: '#1a0505', bot: '#5a1a05', n1: '#ff3d00', n2: '#ffab00' }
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

  // ---------- oyun durumu ----------
  var S;
  function reset() {
    S = {
      state: 'menu', t: 0, play: 0, score: 0, lives: 3, inv: 0, level: 1, xp: 0, need: 8,
      ship: { x: W / 2, tx: W / 2 }, bullets: [], rocks: [], stars: [], enemies: [], parts: [], texts: [],
      boss: null, bossesDown: 0, perks: {}, choice: null, choiceT: 0, fire: 0.3, spawn: 1, starT: 1.5, enemyT: 10,
      shieldT: 0, regen: 0, shake: 0, overT: 0, newBest: false, streak: 0, streakT: 0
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

  function start() {
    var keep = best; reset(); best = keep;
    S.state = 'play'; S.ship.x = S.ship.tx = W / 2;
  }

  // ---------- doğuranlar ----------
  function spawnRock(big) {
    var r = U * (big ? rnd(0.075, 0.1) : rnd(0.03, 0.065));
    var hp = (1 + (r / U - 0.035) / 0.05 * 2) * Math.pow(1.13, S.level - 1);
    var shape = []; for (var i = 0; i < 9; i++) shape.push(rnd(0.78, 1));
    S.rocks.push({ x: rnd(r, W - r), y: -r, r: r, vx: rnd(-30, 30), vy: (rnd(0.18, 0.3) + S.level * 0.012) * H, a: rnd(0, 6), spin: rnd(-1.5, 1.5),
      shape: shape, hp: hp, flash: 0, child: false, plasma: false });
  }
  function plasma(x, y, a, sp) {
    S.rocks.push({ x: x, y: y, r: U * 0.016, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a: 0, spin: 0, shape: null, hp: 1, flash: 0, child: true, plasma: true });
  }
  function spawnEnemy() {
    var r = U * 0.07, x = rnd(r * 2, W - r * 2);
    S.enemies.push({ x: x, bx: x, y: -r, r: r, hp: 3 * Math.pow(1.15, S.level - 1), max: 3 * Math.pow(1.15, S.level - 1), t: 0, shoot: 1.2, flash: 0 });
  }
  function spawnBoss() {
    var hp = 25 + 12 * S.level;
    S.boss = { x: W / 2, y: -U * 0.2, r: U * 0.16, hp: hp, max: hp, t: 0, shoot: 2, flash: 0, mad: false };
    float(W / 2, H * 0.3, 'PATRON GELİYOR!', '#ff5252', 1.8);
    S.shake = 0.5;
  }

  // ---------- güç kartı ----------
  function rollPerks() {
    var pool = PERKS.filter(function (p) { return perk(p.id) < p.max && (p.id !== 'heal' || S.lives < 3); });
    var out = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return out;
  }
  function gainXp(n) {
    if (S.state !== 'play') return;
    S.xp += n;
    if (S.xp >= S.need && !S.choice) { S.xp -= S.need; S.need += 6; S.choice = rollPerks(); S.choiceT = 0; }
  }
  function choose(p) {
    S.perks[p.id] = perk(p.id) + 1;
    if (p.id === 'heal') S.lives = Math.min(3, S.lives + 1);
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
    gainXp(1);
  }

  function hit() {
    if (S.inv > 0) return;
    if (S.shieldT > 0) { S.shieldT = 0; S.inv = 0.6; burst(S.ship.x, shipY(), '#90caf9', 20, 0.7); return; }
    S.lives--; S.inv = 1.6; S.shake = 0.6; S.streak = 0;
    burst(S.ship.x, shipY(), '#ff5252', 30, 0.9);
    if (S.lives <= 0) {
      S.state = 'over'; S.overT = 0; S.choice = null;
      S.bullets = []; S.enemies.forEach(function (e) { burst(e.x, e.y, '#ff4081', 10, 0.6); }); S.enemies = [];
      if (S.score > best) { best = S.score; S.newBest = true; saveBest(); }
    }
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
    var lv = 1 + Math.floor(S.play / 15);
    if (lv > S.level) { S.level = lv; float(W / 2, H * 0.24, 'SEVİYE ' + lv, '#80d8ff', 1.2); if (lv % 5 === 0 && !S.boss) spawnBoss(); }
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
    if (S.fire <= 0) {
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
      if (S.spawn <= 0) { spawnRock(Math.random() < 0.18 + S.level * 0.01); S.spawn = Math.max(0.28, 1.05 - S.level * 0.06) * rnd(0.7, 1.3); }
      if (S.level >= 3) { S.enemyT -= dt; if (S.enemyT <= 0) { spawnEnemy(); S.enemyT = Math.max(3.5, 10 - (S.level - 3) * 0.7) * rnd(0.7, 1.3); } }
    }
    S.starT -= dt;
    if (S.starT <= 0) { S.starT = rnd(0.9, 1.8); S.stars.push({ x: rnd(U * 0.05, W - U * 0.05), y: -U * 0.03, r: U * 0.03, vy: H * 0.22, ph: rnd(0, 6) }); }

    // mermiler
    for (i = S.bullets.length - 1; i >= 0; i--) {
      var b = S.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < -U * 0.1) { S.bullets.splice(i, 1); continue; }
      if (S.boss && d2(b.x, b.y, S.boss.x, S.boss.y) < Math.pow(S.boss.r * 1.1, 2)) { damageBoss(b.dmg); S.bullets.splice(i, 1); continue; }
      for (var e = 0; e < S.enemies.length && !b.dead; e++) {
        var en = S.enemies[e];
        if (d2(b.x, b.y, en.x, en.y) < Math.pow(en.r * 1.1, 2)) {
          en.hp -= b.dmg; en.flash = 0.08; b.dead = true;
          if (en.hp <= 0) { S.enemies.splice(e, 1); burst(en.x, en.y, '#ff4081', 24, 0.8); kill(en.x, en.y, 20, '#ff80ab'); gainXp(3); if (Math.random() < 0.3) S.stars.push({ x: en.x, y: en.y, r: U * 0.03, vy: H * 0.2, ph: 0 }); }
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
      if (rk.y - rk.r > H || rk.x < -rk.r * 3 || rk.x > W + rk.r * 3 || rk.y < -H) { S.rocks.splice(i, 1); continue; }
      if (d2(rk.x, rk.y, sx.x, sy) < Math.pow(rk.r * 0.85 + sr * 0.75, 2)) {
        if (S.inv <= 0 || S.shieldT > 0) { S.rocks.splice(i, 1); burst(rk.x, rk.y, '#ff6d00', 16, 0.6); hit(); if (S.state !== 'play') return; }
      }
    }

    // yıldızlar
    for (i = S.stars.length - 1; i >= 0; i--) {
      var st = S.stars[i]; st.y += st.vy * dt; st.ph += dt * 3;
      if (st.y > H + st.r) { S.stars.splice(i, 1); continue; }
      if (d2(st.x, st.y, sx.x, sy) < Math.pow(st.r + sr * 1.2, 2)) {
        S.stars.splice(i, 1); S.score += 10 * S.level; burst(st.x, st.y, '#ffd740', 10, 0.5); float(st.x, st.y, '+' + 10 * S.level, '#ffe57f', 0.6); gainXp(2);
      }
    }

    // düşmanlar
    for (i = S.enemies.length - 1; i >= 0; i--) {
      en = S.enemies[i]; en.t += dt; if (en.flash > 0) en.flash -= dt;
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
      S.boss = null; S.bossesDown++; S.shake = 0.8; gainXp(8);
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
    glow(e.x, e.y, r * 2.6, '#ff4081', 0.35);
    c.fillStyle = 'rgba(128,216,255,.67)'; c.beginPath(); c.ellipse(e.x, e.y - r * 0.32, r * 0.45, r * 0.42, 0, 0, 6.283); c.fill();
    var g = c.createLinearGradient(0, e.y - r * 0.32, 0, e.y + r * 0.42); g.addColorStop(0, '#b0bec5'); g.addColorStop(1, '#37474f');
    c.fillStyle = e.flash > 0 ? '#ffffff' : g; c.beginPath(); c.ellipse(e.x, e.y + r * 0.05, r, r * 0.37, 0, 0, 6.283); c.fill();
    c.strokeStyle = '#ff4081'; c.lineWidth = r * 0.07; c.stroke();
    for (var k = 0; k < 4; k++) { var a = e.t * 5 + k * 1.57; if (Math.sin(a) < -0.2) continue; c.fillStyle = k % 2 ? '#00e5ff' : '#ffea00'; c.beginPath(); c.arc(e.x + Math.cos(a) * r * 0.7, e.y + r * 0.05, r * 0.09, 0, 6.283); c.fill(); }
    c.fillStyle = '#76ff03'; c.beginPath(); c.arc(e.x, e.y - r * 0.35, r * 0.14, 0, 6.283); c.fill();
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
  function playBtn() { var w = U * 0.6, h = U * 0.14; return { x: W / 2 - w / 2, y: H * 0.66, w: w, h: h }; }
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
    else if (S.state === 'over') drawOver();
  }

  function drawHud() {
    var x = U * 0.05, y = U * 0.05;
    text(String(S.score), x, y + U * 0.07, U * 0.08, '#e0f7fa', 'left', 900);
    text('REKOR ' + best + '   SEVİYE ' + S.level, x, y + U * 0.115, U * 0.032, '#b0bec5', 'left', 700);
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
    if (S.streak >= 3) { text('SERİ ' + S.streak, W - U * 0.05, y + U * 0.21, U * 0.05, '#ff9100', 'right', 900); }
    if (S.play < 4) {
      c.globalAlpha = Math.min(1, 4 - S.play);
      text('← Parmağını kaydır →', W / 2, H * 0.62, U * 0.05, '#ffffff');
      text('Göktaşlarından kaç, yıldızları topla', W / 2, H * 0.62 + U * 0.07, U * 0.035, '#b0bec5', 'center', 600);
      c.globalAlpha = 1;
    }
  }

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

  function drawMenu() {
    var y = H * 0.2;
    c.save(); c.shadowColor = '#ffab00'; c.shadowBlur = U * 0.04;
    text('YILDIZ', W / 2, y, U * 0.15, '#ffd54f', 'center', 900);
    c.shadowColor = '#7c4dff';
    text('KAÇIŞI', W / 2, y + U * 0.15, U * 0.15, '#b388ff', 'center', 900);
    c.restore();
    drawShip(W / 2, y + U * 0.33 + Math.sin(S.t * 2) * U * 0.015, U * 0.065);
    text('Web sürümü · kısa demo', W / 2, y + U * 0.5, U * 0.038, '#b0bec5', 'center', 600);
    var b = playBtn(), pulse = 1 + 0.03 * Math.sin(S.t * 4);
    button(b.x - b.w * (pulse - 1) / 2, b.y, b.w * pulse, b.h, 'OYNA', '#00acc1');
    text('REKOR: ' + best, W / 2, b.y + b.h + U * 0.09, U * 0.045, '#ffd54f');
    text('Tam sürüm (5 bölge, 5 gemi, görevler, sezon) Android\'de', W / 2, H * 0.93, U * 0.032, '#90a4ae', 'center', 600);
  }

  function drawOver() {
    c.fillStyle = 'rgba(4,6,20,.6)'; c.fillRect(0, 0, W, H);
    c.save(); c.shadowColor = '#ff1744'; c.shadowBlur = U * 0.04;
    text('OYUN BİTTİ', W / 2, H * 0.3, U * 0.12, '#ff6e40', 'center', 900); c.restore();
    text('PUAN', W / 2, H * 0.4, U * 0.05, '#b0bec5');
    var shown = Math.round(S.score * Math.min(1, S.overT / 0.9));
    c.save(); c.shadowColor = '#00e5ff'; c.shadowBlur = U * 0.03; text(String(shown), W / 2, H * 0.4 + U * 0.17, U * 0.16, '#ffffff', 'center', 900); c.restore();
    text(S.newBest ? '★ YENİ REKOR! ★' : 'REKOR: ' + best, W / 2, H * 0.4 + U * 0.27, U * 0.05, '#ffd54f');
    text('Seviye ' + S.level + '  •  ' + S.bossesDown + ' patron', W / 2, H * 0.4 + U * 0.35, U * 0.04, '#b0bec5', 'center', 600);
    if (S.overT > 1) {
      var b = playBtn();
      button(b.x, b.y, b.w, b.h, 'TEKRAR OYNA', '#00acc1');
      text('Tam sürüm yakında', W / 2, H * 0.88, U * 0.032, '#90a4ae', 'center', 600);
    }
  }

  // ---------- girdi ----------
  function pos(ev) { var r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }
  cv.addEventListener('pointerdown', function (ev) {
    var p = pos(ev);
    // yalnızca OYNA / TEKRAR OYNA düğmesi oyunu başlatır
    if (S.state === 'menu') { if (inBox(playBtn(), p.x, p.y)) { start(); dragLock = true; } return; }
    if (S.state === 'over') { if (S.overT > 1 && inBox(playBtn(), p.x, p.y)) { start(); dragLock = true; } return; }
    dragLock = false;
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
    if (S.state !== 'play') { if ((ev.key === 'Enter' || ev.key === ' ') && (S.state === 'menu' || S.overT > 1)) start(); return; }
    if (S.choice && ev.key >= '1' && ev.key <= '3') { var p = S.choice[+ev.key - 1]; if (p && S.choiceT > 0.45) choose(p); return; }
    if (ev.key === 'ArrowLeft') S.ship.tx = S.ship.x - U * 0.25;
    if (ev.key === 'ArrowRight') S.ship.tx = S.ship.x + U * 0.25;
  });

  // ---------- döngü ----------
  resize(); reset();
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // test kancası (yalnızca otomatik kontrol için)
  window.__yk = { state: function () { return S; }, start: start };
})();
