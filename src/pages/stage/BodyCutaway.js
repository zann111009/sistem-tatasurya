import * as THREE from "three";
import { fbm, loadTexture, loadImageTexture } from "../../planets/Textures.js";
import { SunMesh } from "../../planets/SunMesh.js";
import { SUN_R, SATURN_RING, TEXTURE_FILES, RING_TEXTURE, getPlanetRadius } from "../../core/layout.js";

// Tahap "bola terbelah" untuk Matahari dan planet selain Bumi (Bumi punya EarthCutaway sendiri
// karena data jari-jari lapisannya lengkap). Tata letak, scroll, label, dan garis penunjuk sama dengan halaman Bumi.
//
// Ketebalan tiap lapisan adalah SKEMA ILUSTRATIF, kecuali yang tertulis di catatan skala:
//  - Matahari: zona konveksi 0,7-1,0 R, zona radiatif 0,25-0,7 R, inti 0-0,25 R (nilai baku astrofisika); fotosfer digambar lebih tebal.
//  - Merkurius: inti ±85% radius, Mars: inti ±setengah radius, Uranus: inti ±setengah radius (sesuai planets.json).

const rgb = (r, g, b) => [r, g, b];

export const BODY_CONFIG = {
  matahari: {
    elev: 0,
    atmos: null,
    skala: "Skema ilustratif. Batas zona konveksi, zona radiatif, dan inti sesuai skala; fotosfer (tebal aslinya hanya ±500 km) digambar lebih tebal.",
    layers: [
      { key: "Fotosfer", outer: 1.0, inner: 0.955, c0: rgb(1.0, 0.86, 0.5), c1: rgb(1.0, 0.7, 0.28), strata: false },
      { key: "Zona konveksi", outer: 0.955, inner: 0.7, c0: rgb(0.96, 0.5, 0.1), c1: rgb(1.0, 0.72, 0.24), strata: false },
      { key: "Zona radiatif", outer: 0.7, inner: 0.25, c0: rgb(1.0, 0.8, 0.36), c1: rgb(1.0, 0.92, 0.62), strata: false },
      { key: "Inti", outer: 0.25, inner: 0, c0: rgb(1.0, 0.96, 0.8), c1: rgb(1.0, 1.0, 0.94), strata: false },
    ],
  },
  merkurius: {
    elev: 0,
    atmos: null,
    skala: "Skema ilustratif. Inti ±85% radius sesuai data; ketebalan kerak digambar lebih tebal dari aslinya.",
    layers: [
      { key: "Kerak", outer: 1.0, inner: 0.95, c0: rgb(0.42, 0.38, 0.34), c1: rgb(0.55, 0.49, 0.42), strata: true },
      { key: "Mantel", outer: 0.95, inner: 0.85, c0: rgb(0.5, 0.24, 0.14), c1: rgb(0.78, 0.38, 0.18), strata: false },
      { key: "Inti besi", outer: 0.85, inner: 0, c0: rgb(1.0, 0.66, 0.26), c1: rgb(1.0, 0.88, 0.58), strata: false },
    ],
  },
  venus: {
    elev: 0,
    atmos: { color: 0xf0c978, intensity: 0.55 },
    skala: "Skema ilustratif: ketebalan awan, kerak, mantel, dan inti tidak sesuai skala.",
    layers: [
      { key: "Atmosfer awan asam", outer: 1.0, inner: 0.94, c0: rgb(0.95, 0.82, 0.5), c1: rgb(0.86, 0.66, 0.34), strata: false },
      { key: "Kerak", outer: 0.94, inner: 0.9, c0: rgb(0.3, 0.17, 0.1), c1: rgb(0.42, 0.24, 0.13), strata: true },
      { key: "Mantel", outer: 0.9, inner: 0.5, c0: rgb(0.6, 0.24, 0.09), c1: rgb(0.96, 0.46, 0.14), strata: false },
      { key: "Inti", outer: 0.5, inner: 0, c0: rgb(1.0, 0.72, 0.32), c1: rgb(1.0, 0.9, 0.6), strata: false },
    ],
  },
  mars: {
    elev: 0,
    atmos: { color: 0xe69a6a, intensity: 0.22 },
    skala: "Skema ilustratif. Inti ±setengah radius sesuai data; ketebalan kerak digambar lebih tebal dari aslinya.",
    layers: [
      { key: "Kerak", outer: 1.0, inner: 0.94, c0: rgb(0.5, 0.25, 0.14), c1: rgb(0.62, 0.32, 0.17), strata: true },
      { key: "Mantel", outer: 0.94, inner: 0.54, c0: rgb(0.55, 0.2, 0.1), c1: rgb(0.86, 0.4, 0.15), strata: false },
      { key: "Inti", outer: 0.54, inner: 0, c0: rgb(0.95, 0.62, 0.3), c1: rgb(1.0, 0.85, 0.55), strata: false },
    ],
  },
  jupiter: {
    elev: 0,
    atmos: { color: 0xeed7ac, intensity: 0.3 },
    skala: "Skema ilustratif: planet gas tidak punya batas tegas antarlapisan, dan ukuran inti belum pasti.",
    layers: [
      { key: "Awan luar", outer: 1.0, inner: 0.95, c0: rgb(0.86, 0.68, 0.46), c1: rgb(0.74, 0.5, 0.32), strata: false },
      { key: "Lapisan gas", outer: 0.95, inner: 0.2, c0: rgb(0.72, 0.46, 0.28), c1: rgb(0.5, 0.26, 0.2), strata: false },
      { key: "Inti", outer: 0.2, inner: 0, c0: rgb(0.92, 0.72, 0.5), c1: rgb(1.0, 0.88, 0.7), strata: false },
    ],
  },
  saturnus: {
    elev: 0.32,
    atmos: { color: 0xf2dca0, intensity: 0.3 },
    skala: "Skema ilustratif: planet gas tidak punya batas tegas antarlapisan, dan ukuran inti belum pasti.",
    layers: [
      { key: "Awan", outer: 1.0, inner: 0.95, c0: rgb(0.92, 0.82, 0.58), c1: rgb(0.8, 0.68, 0.44), strata: false },
      { key: "Gas", outer: 0.95, inner: 0.2, c0: rgb(0.78, 0.64, 0.42), c1: rgb(0.52, 0.38, 0.28), strata: false },
      { key: "Inti", outer: 0.2, inner: 0, c0: rgb(0.88, 0.72, 0.52), c1: rgb(1.0, 0.9, 0.72), strata: false },
    ],
  },
  uranus: {
    elev: 0,
    atmos: { color: 0x9fe4ea, intensity: 0.5 },
    skala: "Skema ilustratif. Inti ±setengah radius sesuai data; ketebalan lapisan awan digambar lebih tebal dari aslinya.",
    layers: [
      { key: "Awan metana", outer: 1.0, inner: 0.93, c0: rgb(0.62, 0.88, 0.9), c1: rgb(0.45, 0.76, 0.84), strata: false },
      { key: "Es", outer: 0.93, inner: 0.5, c0: rgb(0.36, 0.66, 0.82), c1: rgb(0.18, 0.4, 0.66), strata: false },
      { key: "Inti", outer: 0.5, inner: 0, c0: rgb(0.78, 0.84, 0.92), c1: rgb(0.94, 0.97, 1.0), strata: false },
    ],
  },
  neptunus: {
    elev: 0,
    atmos: { color: 0x4f7bff, intensity: 0.5 },
    skala: "Skema ilustratif: ketebalan lapisan dan ukuran inti tidak sesuai skala.",
    layers: [
      { key: "Awan metana", outer: 1.0, inner: 0.93, c0: rgb(0.34, 0.5, 0.95), c1: rgb(0.22, 0.36, 0.86), strata: false },
      { key: "Es", outer: 0.93, inner: 0.4, c0: rgb(0.2, 0.32, 0.78), c1: rgb(0.1, 0.16, 0.5), strata: false },
      { key: "Inti", outer: 0.4, inner: 0, c0: rgb(0.7, 0.76, 0.96), c1: rgb(0.92, 0.95, 1.0), strata: false },
    ],
  },
};

const OPEN_ANGLE = (70 * Math.PI) / 180;
const OPEN_GAP = 1.25;
const R_FRAC = 0.19;

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smooth = (a, b, t) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = (a, b, t) => a + (b - a) * t;

// Label tiap lapisan: nama + catatan diambil dari planets.json (struktur) agar teksnya satu sumber.
export function bodyLayers(id, src) {
  const cfg = BODY_CONFIG[id];
  if (!cfg) return [];
  return cfg.layers.map((l) => {
    const s = (src.struktur || []).find((x) => x.nama === l.key);
    return { ...l, nama: l.key, catatan: s ? s.catatan : "" };
  });
}

// --------------------------------------------------------------- HTML tahap ----
export function bodyStageHtml(id, src) {
  const layers = bodyLayers(id, src);
  const cfg = BODY_CONFIG[id];
  const isSun = id === "matahari";
  const tilt = src.sumbuDerajat;
  const jam = src.putar?.jam;
  const fmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
  const spin =
    tilt != null && jam
      ? `<p class="stage-spin">Kemiringan sumbu <b>${fmt.format(tilt)}°</b> · satu putaran <b>${fmt.format(Math.abs(jam))} jam</b> · arah ${src.putar.arah}</p>`
      : "";
  const labels = layers
    .map(
      (l, i) => `
<li class="stage-label" id="stage-label-${i}">
  <span class="no">${String(i + 1).padStart(2, "0")}</span>
  <h3>${l.nama}</h3>
  <p class="ciri">${l.catatan}</p>
</li>`
    )
    .join("");
  const lines = layers.map((_, i) => `<line class="leader" id="stage-ln-${i}"/><circle class="dot" id="stage-dt-${i}" r="3.2"/>`).join("");
  const bounds = layers
    .slice(0, -1)
    .map((_, i) => `<ellipse class="batas" id="stage-bt-${i}"/>`)
    .join("");
  const kicker = isSun ? `${src.tipe} · pusat tata surya` : `${src.tipe} · Urutan ${src.urutan} dari Matahari`;
  return `
<div class="stage-stage" id="stage-stage">
  <div class="stage-sticky" id="stage-sticky">
    <div class="stage-hero" id="stage-hero">
      <span class="label-ringkas">${kicker}</span>
      <h1 class="nama-besar">${src.nama}</h1>
      <p class="sub-satu">${src.faktaRingkas}</p>
      ${spin}
      <p class="stage-hint">Gulir untuk membelah ${isSun ? "Matahari" : "planet"} ↓</p>
    </div>
    <svg class="stage-svg" id="stage-svg" aria-hidden="true">${bounds}${lines}</svg>
    <ol class="stage-labels" aria-label="Lapisan dalam ${src.nama}">${labels}</ol>
    <p class="stage-skala" id="stage-skala">${cfg.skala}</p>
  </div>
</div>`;
}

// ------------------------------------------------------ tekstur bidang potong ----
function makeCutFaceTexture(layers, size = 768) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const half = size / 2;
  const aa = 1.6 / half;
  const bounds = layers.slice(0, -1).map((l) => l.inner);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5 - half) / half;
      const ny = (half - (y + 0.5)) / half;
      const r = Math.hypot(nx, ny);
      const i = (y * size + x) * 4;
      if (r > 1 + aa) {
        d[i + 3] = 0;
        continue;
      }
      const L = layers.find((l) => r <= l.outer && r > l.inner) || layers[layers.length - 1];
      const t = clamp01((L.outer - r) / (L.outer - L.inner));
      let k;
      if (L.strata) {
        const ang = Math.atan2(ny, nx);
        const n = fbm(ang * 11, r * 80, 4) * 0.5 + 0.5;
        k = 0.55 * n + 0.45 * (0.5 + 0.5 * Math.sin(r * 340 + n * 5));
        k = 0.7 + 0.6 * k;
      } else {
        const w = fbm(nx * 8, ny * 8, 3);
        const n = fbm(nx * 13 + w * 2, ny * 13 - w * 2, 5) * 0.5 + 0.5;
        const m2 = fbm(nx * 30, ny * 30 + 7, 3) * 0.5 + 0.5;
        k = 0.74 + 0.5 * n + 0.1 * m2;
      }
      const tt = Math.pow(t, 0.8);
      let R = mix(L.c0[0], L.c1[0], tt) * k;
      let G = mix(L.c0[1], L.c1[1], tt) * k;
      let B = mix(L.c0[2], L.c1[2], tt) * k;
      let line = 0;
      for (const b of bounds) line = Math.max(line, Math.exp(-(((r - b) / 0.0045) ** 2)));
      const rim = smooth(0.985, 1.0, r) * 0.45;
      const dark = 1 - Math.max(line * 0.55, rim);
      R *= dark;
      G *= dark;
      B *= dark;
      d[i] = Math.min(255, R * 255);
      d[i + 1] = Math.min(255, G * 255);
      d[i + 2] = Math.min(255, B * 255);
      d[i + 3] = 255 * (1 - smooth(1.0, 1 + aa, r));
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const ATMOS_VERT = `
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vNormal = normalize(normalMatrix * normal);
  vView = -normalize((modelViewMatrix * vec4(position, 1.0)).xyz);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const ATMOS_FRAG = `
uniform vec3 uColor;
uniform float uIntensity;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  float rim = pow(1.0 - max(0.0, dot(vNormal, vView)), 3.0);
  gl_FragColor = vec4(uColor, rim * uIntensity);
}`;

function halfSphere(radius, phiStart) {
  const g = new THREE.SphereGeometry(radius, 96, 64, phiStart, Math.PI);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (phiStart + uv.getX(i) * Math.PI) / (2 * Math.PI));
  uv.needsUpdate = true;
  return g;
}

export class BodyCutaway {
  constructor({ id, src, scene, renderer, camera, radius = 4.4 }) {
    this.id = id;
    this.src = src;
    this.cfg = BODY_CONFIG[id];
    this.layers = bodyLayers(id, src);
    this.scene = scene;
    this.renderer = renderer;
    this.camera = camera;
    this.R = radius;
    this.p = 0;
    this.open = 0;
    this.isSun = id === "matahari";
    this.tilt = ((src.sumbuDerajat || 0) * Math.PI) / 180;
    // laju putar peta: sebanding 1/periode rotasi nyata (Bumi 23,9 jam = 0,006), dibatasi agar tetap terlihat
    const jam = src.putar?.jam || 24;
    const sign = jam < 0 ? -1 : 1;
    this.spin = sign * Math.min(0.05, Math.max(0.0015, 0.006 * (23.9 / Math.abs(jam))));
    this.root = new THREE.Group();
    scene.add(this.root);
    this.maps = [];
    this.textures = [];

    if (this.isSun) {
      // Matahari: shader yang sama dengan SunMesh, dipasang pada dua belahan.
      this.sunObj = new SunMesh();
      this.sunObj.group.scale.setScalar(radius / SUN_R);
      this.sunObj.mesh.visible = false;
      scene.add(this.sunObj.group);
      this.shellMat = this.sunObj.material;
    } else {
      this.shellMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
    }
    const at = this.cfg.atmos;
    this.atmosMat = at
      ? new THREE.ShaderMaterial({
          vertexShader: ATMOS_VERT,
          fragmentShader: ATMOS_FRAG,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { uColor: { value: new THREE.Color(at.color) }, uIntensity: { value: at.intensity } },
        })
      : null;
    this.faceMat = new THREE.MeshBasicMaterial({ color: 0x884422, transparent: true, toneMapped: false });
    this.halves = [-1, 1].map((side) => this._buildHalf(side));
    this.left = this.halves[0];
    this.right = this.halves[1];

    if (id === "saturnus") this._buildRing();
    this.setProgress(0);
  }

  _buildHalf(side) {
    const phiStart = side < 0 ? -Math.PI / 2 : Math.PI / 2;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(halfSphere(this.R, phiStart), this.shellMat));
    if (this.atmosMat) g.add(new THREE.Mesh(halfSphere(this.R * 1.035, phiStart), this.atmosMat));
    const face = new THREE.Mesh(new THREE.CircleGeometry(this.R, 128), this.faceMat);
    face.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    face.visible = false;
    g.add(face);
    g.userData.face = face;
    this.root.add(g);
    return g;
  }

  _buildRing() {
    const k = this.R / getPlanetRadius("saturnus");
    const geo = new THREE.RingGeometry(SATURN_RING.inner * k, SATURN_RING.outer * k, 128);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: SATURN_RING.color,
      transparent: true,
      opacity: SATURN_RING.opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ring = new THREE.Mesh(geo, this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.root.add(this.ring);
    this.ringGeo = geo;
    this.ringK = k;
  }

  async load(base) {
    await new Promise((r) => setTimeout(r, 0)); // bidang potong digambar setelah frame pertama
    this.faceTex = makeCutFaceTexture(this.layers, 768);
    this.faceMat.map = this.faceTex;
    this.faceMat.color.set(0xffffff);
    this.faceMat.needsUpdate = true;

    const map = await loadTexture(base + (TEXTURE_FILES[this.id] || this.id + ".jpg"), this.id).catch(() => null);
    if (map) {
      map.wrapS = THREE.RepeatWrapping;
      map.anisotropy = this.renderer?.capabilities?.getMaxAnisotropy?.() || 4;
      map.offset.x = 0;
      map.colorSpace = THREE.SRGBColorSpace;
      this.maps.push(map);
      if (this.isSun) this.sunObj.setTexture(map);
      else {
        this.shellMat.map = map;
        this.shellMat.needsUpdate = true;
      }
    }
    if (this.ring) {
      const rt = await loadImageTexture(base + RING_TEXTURE);
      if (rt) {
        // peta radial: u = posisi dari tepi dalam ke tepi luar
        const pos = this.ringGeo.attributes.position;
        const uv = this.ringGeo.attributes.uv;
        const inner = SATURN_RING.inner * this.ringK;
        const outer = SATURN_RING.outer * this.ringK;
        for (let i = 0; i < pos.count; i++) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - inner) / (outer - inner), 0.5);
        uv.needsUpdate = true;
        rt.colorSpace = THREE.SRGBColorSpace;
        this.ringMat.map = rt;
        this.ringMat.color.set(0xffffff);
        this.ringMat.opacity = 1;
        this.ringMat.needsUpdate = true;
        this.textures.push(rt);
      }
    }
  }

  setProgress(p) {
    this.p = p;
    const open = easeInOut(clamp01((p - 0.14) / 0.38));
    this.open = open;
    // sumbu miring sesuai data, lalu meluruskan diri sebelum bola terbelah
    this.root.rotation.z = this.tilt * (1 - smooth(0.02, 0.14, p));
    const th = open * OPEN_ANGLE;
    const gap = open * OPEN_GAP * this.R;
    this.left.rotation.y = -th;
    this.left.position.x = -gap;
    this.right.rotation.y = th;
    this.right.position.x = gap;
    const showFace = open > 0.004;
    this.left.userData.face.visible = showFace;
    this.right.userData.face.visible = showFace;
    if (this.atmosMat) this.atmosMat.uniforms.uIntensity.value = this.cfg.atmos.intensity * (1 - open * 0.85);
    if (this.ringMat) {
      this.ring.visible = open < 0.98;
      this.ringMat.opacity = 1 - smooth(0.0, 0.5, open);
    }
    if (this.isSun) this.sunObj.corona.material.opacity = 1 - open * 0.7;
  }

  tick(dt) {
    if (this.isSun) this.sunObj.tick(dt);
    const s = dt * this.spin;
    for (const t of this.maps) t.offset.x -= s;
  }

  frame() {
    const sticky = document.getElementById("stage-sticky");
    if (!sticky) return;
    const rect = sticky.getBoundingClientRect();
    this._rect = rect;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const mobile = W < 800;
    const rpx = Math.min(R_FRAC * H, 0.2 * W);
    const cam = this.camera;
    const tanH = Math.tan((cam.fov * Math.PI) / 360);
    const d = (this.R * H) / (rpx * 2 * tanH);
    const el = this.cfg.elev || 0;
    // kamera sedikit di atas bidang ekuator agar cincin Saturnus terlihat; belahan tetap terbuka ke kiri-kanan
    cam.position.set(0, d * Math.sin(el * (1 - this.open)), d * Math.cos(el * (1 - this.open)));
    cam.lookAt(0, 0, 0);
    const cx = rect.left + rect.width * (mobile ? 0.5 : 0.43);
    const cy = rect.top + rect.height * (mobile ? 0.36 : 0.5);
    cam.aspect = W / H;
    cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  }

  _toScreen(v) {
    const p = v.clone().project(this.camera);
    return { x: ((p.x + 1) / 2) * window.innerWidth, y: ((1 - p.y) / 2) * window.innerHeight };
  }

  updateOverlay() {
    const rect = this._rect;
    if (!rect) return;
    const W = rect.width;
    const H = rect.height;
    const mobile = W < 800;
    const p = this.p;
    const n = this.layers.length;
    const set = (id, attrs) => {
      const el = document.getElementById(id);
      if (!el) return;
      for (const k in attrs) {
        if (k === "opacity") el.style.opacity = attrs[k];
        else el.setAttribute(k, attrs[k]);
      }
    };
    this.camera.updateMatrixWorld(true);
    this.root.updateMatrixWorld(true);
    const toBox = (v) => {
      const s = this._toScreen(v);
      return { x: s.x - rect.left, y: s.y - rect.top };
    };
    const R = this.R;
    const origin = toBox(this.right.localToWorld(new THREE.Vector3(0, 0, 0)));

    const hero = document.getElementById("stage-hero");
    if (hero) {
      const f = 1 - smooth(0.02, 0.13, p);
      hero.style.opacity = f.toFixed(3);
      hero.style.transform = `translateY(${(-(1 - f) * 24).toFixed(1)}px)`;
    }
    const skala = document.getElementById("stage-skala");
    if (skala) skala.style.opacity = smooth(0.5, 0.62, p).toFixed(3);

    const reveal = (i) => 0.52 + (n > 1 ? (i * 0.24) / (n - 1) : 0);
    for (let i = 0; i < n; i++) {
      const rv = smooth(reveal(i), reveal(i) + 0.06, p);
      const label = document.getElementById("stage-label-" + i);
      if (!label) continue;
      const lw = mobile ? W - 32 : Math.min(W * 0.245, 340);
      const lx = mobile ? 16 : W * 0.735;
      const ly = mobile ? H * 0.6 + i * H * 0.098 : H * (0.1 + (n > 1 ? (i * 0.645) / (n - 1) : 0));
      label.style.left = lx + "px";
      label.style.top = ly + "px";
      label.style.width = lw + "px";
      label.style.opacity = rv.toFixed(3);
      label.style.transform = `translateX(${((1 - rv) * 16).toFixed(1)}px)`;

      const L = this.layers[i];
      const a = (((n > 1 ? 52 - (i * 94) / (n - 1) : 20)) * Math.PI) / 180;
      const frac = Math.min(0.975, (L.outer + L.inner) / 2);
      const loc = new THREE.Vector3(0, Math.sin(a) * frac * R, Math.cos(a) * frac * R);
      const an = toBox(this.right.localToWorld(loc));
      const show = this.open > 0.9 && !mobile;
      const tx = lx - 12;
      const ty = ly + 16;
      set("stage-ln-" + i, { x1: an.x, y1: an.y, x2: an.x + (tx - an.x) * rv, y2: an.y + (ty - an.y) * rv, opacity: show ? 1 : 0 });
      set("stage-dt-" + i, { cx: an.x, cy: an.y, opacity: show ? rv : 0 });
    }
    for (let i = 0; i < n - 1; i++) {
      const rv = smooth(reveal(i), reveal(i) + 0.06, p);
      const rb = this.layers[i].inner * R;
      const pz = toBox(this.right.localToWorld(new THREE.Vector3(0, 0, rb)));
      const py = toBox(this.right.localToWorld(new THREE.Vector3(0, rb, 0)));
      set("stage-bt-" + i, {
        cx: origin.x,
        cy: origin.y,
        rx: Math.abs(pz.x - origin.x),
        ry: Math.abs(py.y - origin.y),
        opacity: this.open > 0.9 ? rv * 0.6 : 0,
      });
    }
  }

  dispose() {
    this.scene.remove(this.root);
    if (this.sunObj) {
      this.scene.remove(this.sunObj.group);
      this.sunObj.dispose();
    }
    this.root.traverse((o) => o.geometry && o.geometry.dispose());
    [this.faceMat, this.atmosMat, this.ringMat].forEach((m) => m && m.dispose());
    if (!this.isSun) this.shellMat.dispose();
    this.textures.forEach((t) => t.dispose());
    if (this.faceTex) this.faceTex.dispose();
    this.camera.clearViewOffset();
  }
}
