// © 2026 Serkan A. Tüm hakları saklıdır.
// Döndürülebilir 3D sahne: stüdyo ışığı, yumuşak gölge, renkli ve tek renk görünüm.
// three.js sitede tek kopya dursun diye deneme/lib klasöründen kullanılır.
import * as THREE from "../deneme/lib/three.module.js";
import { OrbitControls } from "../deneme/lib/OrbitControls.js";

const PARLAK = { goz: 0.12, bebek: 0.1, iris: 0.25, baret: 0.3, "y-dis": 0.28, sirit: 0.25, kanat: 0.38, kalkan: 0.36, ten: 0.44, yuz: 0.42, isilti: 0.05, tas: 0.15, "y-top": 0.35, "y-besgen": 0.35 };
const METAL = { "#c4ccd2": 0.85, "#aeb7be": 0.85, "#8b949b": 0.8, "#c9cfd4": 0.7, "#c9d0d5": 0.8, "#e8b92e": 0.75, "#d9b13b": 0.75 };

export class Sahne {
  constructor(tuval, { saydam = false } = {}) {
    this.tuval = tuval;
    const r = this.r = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, alpha: true, preserveDrawingBuffer: saydam });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02;
    const s = this.s = new THREE.Scene();
    this.k = new THREE.PerspectiveCamera(27, 1, 10, 1500);
    this.k.up.set(0, 0, 1); this.k.position.set(70, -285, 118);
    s.environment = this.studyo(); s.environmentIntensity = 0.62;
    const g = new THREE.DirectionalLight("#fff1de", 2.3); g.position.set(-70, -120, 230); g.castShadow = true;
    g.shadow.mapSize.set(2048, 2048); g.shadow.radius = 5; g.shadow.bias = -0.0004; g.shadow.normalBias = 0.35;
    Object.assign(g.shadow.camera, { left: -85, right: 85, top: 95, bottom: -75, near: 40, far: 460 }); g.target.position.set(0, 0, 45);
    const arka = new THREE.DirectionalLight("#9fd8ff", 0.9); arka.position.set(120, 150, 110);
    const sirt = new THREE.DirectionalLight("#fff0dc", 1.5); sirt.position.set(-90, 200, 120);
    const dolgu = new THREE.DirectionalLight("#ffd9a8", 0.45); dolgu.position.set(160, -120, 40);
    s.add(g, g.target, arka, sirt, dolgu);
    const yer = new THREE.Mesh(new THREE.CircleGeometry(260, 64), new THREE.ShadowMaterial({ opacity: 0.42 })); yer.receiveShadow = true; yer.position.z = 1.55; s.add(yer); this.yer = yer;
    this.grup = new THREE.Group(); s.add(this.grup);
    this.orta = tuval.parentElement && tuval.parentElement.clientHeight < 480 ? 42 : 48; this.agac = new Map(); this.tek = null; this.kirli = true;
    if (!saydam) {
      const c = this.c = new OrbitControls(this.k, tuval);
      c.target.set(0, -2, this.orta); c.enableDamping = true; c.dampingFactor = 0.08; c.enablePan = false; c.minDistance = 90; c.maxDistance = 420; c.maxPolarAngle = Math.PI * 0.53;
      c.autoRotateSpeed = 1.6; c.addEventListener("change", () => { this.kirli = true; });
      const dongu = () => { requestAnimationFrame(dongu); if (document.hidden) return; c.update(); if (this.canli || this.kirli) { this.kirli = false; this.canlandir(); r.render(s, this.k); } };
      requestAnimationFrame(dongu);
      new ResizeObserver(() => this.boyut()).observe(tuval.parentElement); this.boyut();
    }
  }
  studyo() {
    // Dış resim olmadan yumuşak kutulu stüdyo yansıması
    const o = new THREE.Scene(); o.background = new THREE.Color("#30343d");
    const kutu = (renk, g, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(renk).multiplyScalar(g), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); o.add(m); };
    kutu("#ffffff", 7, -6, -6, 8, 7, 5); kutu("#ffe2bd", 3.4, 9, -4, 2, 4, 7); kutu("#a9dcff", 3, 3, 9, 4, 8, 4); kutu("#ffffff", 2.4, 0, 0, 11, 10, 10); kutu("#6b5a48", 1, 0, 0, -8, 20, 20);
    const p = new THREE.PMREMGenerator(this.r), t = p.fromScene(o, 0.03).texture; p.dispose(); return t;
  }
  boyut() {
    const e = this.tuval.parentElement, w = e.clientWidth, h = e.clientHeight; if (!w || !h) return;
    this.r.setSize(w, h, false); this.k.aspect = w / h;
    this.k.fov = w / h < 0.85 ? Math.min(44, 27 * 0.85 / (w / h)) : 27; this.k.updateProjectionMatrix(); this.kirli = true;
  }
  malzeme(id, renk) {
    const t = this.tek || renk;
    return new THREE.MeshPhysicalMaterial({ color: t, roughness: this.tek ? 0.5 : METAL[renk] ? 0.28 : PARLAK[id] ?? 0.62, metalness: this.tek ? 0 : METAL[renk] || 0, clearcoat: this.tek ? 0.15 : /goz|bebek|dis|kanat|kalkan|yuz|ten/.test(id) ? 0.45 : 0, clearcoatRoughness: 0.3 });
  }
  liste(l) {
    const kalan = new Set(l.map((k) => k.id));
    for (const [id, m] of this.agac) if (!kalan.has(id)) { this.grup.remove(m); m.geometry.dispose(); m.material.dispose(); this.agac.delete(id); }
    for (const k of l) { const m = this.agac.get(k.id); if (m && m.userData.renk !== k.renk) this.boya(m, k.renk); }
    this.kirli = true;
  }
  boya(m, renk) { m.userData.renk = renk; m.material.dispose(); m.material = this.malzeme(m.name, renk); this.kirli = true; }
  ag(id, renk, p, n, t, anahtar) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.BufferAttribute(n, 3)); g.setIndex(new THREE.BufferAttribute(t, 1));
    let m = this.agac.get(id);
    if (m) { m.geometry.dispose(); m.geometry = g; } else {
      m = new THREE.Mesh(g, this.malzeme(id, renk)); m.name = id; m.castShadow = m.receiveShadow = true; m.userData.renk = renk; this.agac.set(id, m); this.grup.add(m);
    }
    m.userData.anahtar = anahtar; this.kirli = true;
  }
  // Tak-çıkar görünümü: her parça ayrı ağ; "ayir" 0..1 arası parçaları takma yönünde açar
  parcalar(l) {
    this.parcaSil(); this.pg = new THREE.Group(); this.pg.name = "parcalar"; this.s.add(this.pg); this.grup.visible = false;
    for (const q of l) {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(q.p, 3)); g.setIndex(new THREE.BufferAttribute(q.t, 1)); g.computeVertexNormals();
      const r = q.renkler.map((k) => new THREE.Color(k)), c = new Float32Array(q.p.length);
      q.renk.forEach((a, i) => { c[3 * i] = r[a].r; c[3 * i + 1] = r[a].g; c[3 * i + 2] = r[a].b; });
      g.setAttribute("color", new THREE.BufferAttribute(c, 3));
      const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: !this.tek, color: this.tek || "#ffffff", roughness: 0.55, clearcoat: 0.12, clearcoatRoughness: 0.4 }));
      m.castShadow = m.receiveShadow = true; m.userData.ayir = q.ayir; m.name = q.ad; this.pg.add(m);
    }
    this.ayir(this.ayirma || 0);
  }
  yakinlik(f) { this.k.zoom = 1 / (1 + 0.45 * f); this.k.updateProjectionMatrix(); if (this.c) this.c.target.z = this.orta - 10 * f; }
  parcaSil() { if (!this.pg) return; this.yakinlik(0); for (const m of this.pg.children) { m.geometry.dispose(); m.material.dispose(); } this.s.remove(this.pg); this.pg = null; this.grup.visible = true; this.yer.position.z = 1.55; this.kirli = true; }
  ayir(f) { this.ayirma = f; this.yakinlik(this.pg ? f : 0); if (this.pg) for (const m of this.pg.children) m.position.set(...m.userData.ayir.map((v) => v * f)); if (this.pg) { this.pg.visible = f > 0.001; this.grup.visible = !this.pg.visible; this.yer.position.z = 1.55 + Math.min(0, ...this.pg.children.map((m) => m.position.z)); } this.kirli = true; }
  tekRenk(renk) { if (this.pg) for (const m of this.pg.children) { m.material.vertexColors = !renk; m.material.color.set(renk || "#ffffff"); m.material.needsUpdate = true; }
    this.tek = renk; for (const m of this.agac.values()) this.boya(m, m.userData.renk); }
  sekme() { this.t0 = performance.now(); this.canli = true; }
  canlandir() {
    if (!this.t0) return;
    const t = (performance.now() - this.t0) / 420;
    if (t >= 1) { this.t0 = 0; this.canli = false; this.grup.scale.set(1, 1, 1); this.kirli = true; return; }
    const e = Math.sin(t * Math.PI * 2.5) * (1 - t) * 0.045; this.grup.scale.set(1 - e * 0.6, 1 - e * 0.6, 1 + e);
  }
  bak(ad) {
    const v = { on: [0, -290, 85], sag: [250, -150, 100], arka: [-70, 285, 110], yuz: [22, -165, 92] }[ad];
    if (!v) return; this.c.target.set(0, -2, ad === "yuz" ? 70 : this.orta); this.k.position.set(...v); this.kirli = true;
  }
  resim(w = 1600, h = 1600, zemin = null) {
    const eski = new THREE.Vector2(), a = this.k.aspect, f = this.k.fov, pr = this.r.getPixelRatio(); this.r.getSize(eski);
    this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.k.aspect = w / h; this.k.fov = 27; this.k.updateProjectionMatrix();
    this.s.background = zemin ? new THREE.Color(zemin) : null; this.r.render(this.s, this.k);
    const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(this.tuval, 0, 0);
    this.s.background = null; this.r.setPixelRatio(pr); this.r.setSize(eski.x, eski.y, false); this.k.aspect = a; this.k.fov = f; this.k.updateProjectionMatrix(); this.kirli = true;
    return c;
  }
}
