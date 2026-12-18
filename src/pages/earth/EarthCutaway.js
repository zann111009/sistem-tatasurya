import * as THREE from "three";
import { fbm, loadImageTexture } from "../../planets/Textures.js";

// ---- Struktur dalam Bumi (jari-jari relatif terhadap jari-jari Bumi 6.371 km) ----
// Batas mantel/inti luar (2.890 km kedalaman -> r = 3.480 km) dan inti luar/dalam (r = 1.220 km)
// digambar sesuai skala. Kerak aslinya hanya ~0,5% jari-jari, jadi DIPERBESAR agar terlihat.
const R_KM = 6371;
const F_CRUST = 0.955;
const F_MANTLE = 3480 / R_KM;
const F_OUTER = 1220 / R_KM;
const BOUNDS = [F_CRUST, F_MANTLE, F_OUTER]; // batas dalam kerak, mantel, inti luar

const OPEN_ANGLE = (70 * Math.PI) / 180; // belahan berputar sampai bidang potongnya hampir menghadap kamera
const OPEN_GAP = 1.25; // geser tiap belahan (kelipatan jari-jari)
const R_FRAC = 0.19; // jari-jari bola di layar = 19% tinggi jendela
const REVEAL_AT = [0.52, 0.6, 0.68, 0.76]; // progres scroll saat tiap label mulai muncul
const ANCHOR_ANGLE = [52, 20, -12, -42]; // sudut titik penunjuk pada bidang potong (derajat dari kanan)
const ANCHOR_FRAC = [0.978, 0.75, 0.38, 0.09]; // jarak titik penunjuk dari pusat (kelipatan jari-jari)

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smooth = (a, b, t) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------------------------------------------------------------- HTML tahap ----
export function earthStageHtml(src) {
  const daftar = src.lapisan?.daftar || [];
  const labels = daftar
    .map(
      (l, i) => `
<li class="stage-label" id="stage-label-${i}">
  <span class="no">${String(i + 1).padStart(2, "0")}</span>
  <h3>${l.nama}</h3>
  <p class="tebal">Tebal <b>${l.ketebalan}</b></p>
  <p class="suhu">Suhu <b>${l.suhu}</b></p>
  <p class="ciri">${l.ciri}</p>
</li>`
    )
    .join("");
  const lines = daftar.map((_, i) => `<line class="leader" id="stage-ln-${i}"/><circle class="dot" id="stage-dt-${i}" r="3.2"/>`).join("");
  const bounds = BOUNDS.map((_, i) => `<ellipse class="batas" id="stage-bt-${i}"/>`).join("");
  return `
<div class="stage-stage" id="stage-stage">
  <div class="stage-sticky" id="stage-sticky">
    <div class="stage-hero" id="stage-hero">
      <span class="label-ringkas">${src.tipe} · Urutan ${src.urutan} dari Matahari</span>
      <h1 class="nama-besar">${src.nama}</h1>
      <p class="sub-satu">${src.faktaRingkas}</p>
      <p class="stage-hint">Gulir untuk membelah planet ↓</p>
    </div>
    <svg class="stage-svg" id="stage-svg" aria-hidden="true">${bounds}${lines}</svg>
    <ol class="stage-labels" aria-label="Lapisan dalam Bumi">${labels}</ol>
    <p class="stage-skala" id="stage-skala">${src.lapisan?.catatanSkala || ""}<br>${src.lapisan?.catatanData || ""}</p>
  </div>
</div>`;
}

// ------------------------------------------------------ tekstur bidang potong ----
function makeCutFaceTexture(size = 768) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const half = size / 2;
  const aa = 1.6 / half; // lebar anti-alias pada batas lapisan
  const mix = (a, b, t) => a + (b - a) * t;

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
      let R, G, B;
      if (r > F_CRUST) {
        // kerak: strata batuan berlapis
        const ang = Math.atan2(ny, nx);
        const n = fbm(ang * 11, r * 80, 4) * 0.5 + 0.5;
        const band = 0.5 + 0.5 * Math.sin(r * 340 + n * 5);
        const t = 0.55 * n + 0.45 * band;
        R = mix(0.2, 0.55, t); G = mix(0.17, 0.45, t); B = mix(0.14, 0.32, t);
      } else if (r > F_MANTLE) {
        // mantel: batuan panas, dari merah tua di atas ke jingga di bawah, dengan pola aliran konveksi
        const t = (F_CRUST - r) / (F_CRUST - F_MANTLE);
        const m = fbm(nx * 4.2 + 3.1, ny * 4.2, 5) * 0.5 + 0.5;
        const m2 = fbm(nx * 11, ny * 11 + 7, 3) * 0.5 + 0.5;
        const k = 0.72 + 0.55 * m + 0.14 * m2;
        R = mix(0.5, 0.98, Math.pow(t, 0.8)) * k;
        G = mix(0.16, 0.46, Math.pow(t, 0.8)) * k;
        B = mix(0.06, 0.1, t) * k;
      } else if (r > F_OUTER) {
        // inti luar: logam cair, pusaran halus
        const t = (F_MANTLE - r) / (F_MANTLE - F_OUTER);
        const w = fbm(nx * 9, ny * 9, 3);
        const n = fbm(nx * 16 + w * 2.2, ny * 16 - w * 2.2, 5) * 0.5 + 0.5;
        const k = 0.8 + 0.32 * n;
        R = mix(1.0, 1.0, t) * k; G = mix(0.6, 0.84, t) * k; B = mix(0.16, 0.38, t) * k;
      } else {
        // inti dalam: padat, hampir putih-kuning
        const n = fbm(nx * 34, ny * 34, 3) * 0.5 + 0.5;
        const k = 0.93 + 0.1 * n;
        R = 1.0 * k; G = 0.95 * k; B = 0.78 * k;
      }
      // garis batas tipis antar lapisan
      let line = 0;
      for (const b of BOUNDS) line = Math.max(line, Math.exp(-(((r - b) / 0.0045) ** 2)));
      const rim = smooth(0.985, 1.0, r) * 0.45;
      const dark = 1 - Math.max(line * 0.55, rim);
      R *= dark; G *= dark; B *= dark;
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

// ----------------------------------------------------------------- atmosfer ----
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

// Belahan bola: UV dipetakan ulang ke seluruh lingkar bujur agar peta ekuirektangular tidak teregang dua kali.
function halfSphere(radius, phiStart) {
  const g = new THREE.SphereGeometry(radius, 96, 64, phiStart, Math.PI);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (phiStart + uv.getX(i) * Math.PI) / (2 * Math.PI));
  uv.needsUpdate = true;
  return g;
}

export class EarthCutaway {
  constructor({ scene, renderer, camera, radius = 4.4 }) {
    this.scene = scene;
    this.renderer = renderer;
    this.camera = camera;
    this.R = radius;
    this.p = 0;
    this.open = 0;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.sunDirView = { value: new THREE.Vector3(-0.5, 0.7, 0.5) };
    this.sunDirWorld = new THREE.Vector3(-0.5, 0.7, 0.5).normalize();
    this.maps = []; // peta bumi yang ikut berputar (offset UV)
    this.cloudMaps = [];
    this.textures = [];

    this.shellMat = new THREE.MeshPhongMaterial({ color: 0x1d4f91, shininess: 26, specular: new THREE.Color(0x335577) });
    this.shellMat.emissive = new THREE.Color(0xffffff);
    this.shellMat.emissiveIntensity = 0; // dinyalakan setelah peta lampu kota termuat
    const sunDir = this.sunDirView;
    this.shellMat.onBeforeCompile = (shader) => {
      shader.uniforms.uSunDirView = sunDir;
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uSunDirView;")
        // lampu kota hanya menyala di sisi malam
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= smoothstep(0.12, -0.12, dot(normalize(normal), normalize(uSunDirView)));");
    };
    this.cloudMat = new THREE.MeshPhongMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, depthWrite: false, shininess: 5 });
    this.atmosMat = new THREE.ShaderMaterial({
      vertexShader: ATMOS_VERT,
      fragmentShader: ATMOS_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0x6fa8ff) }, uIntensity: { value: 0.4 } },
    });
    this.faceMat = new THREE.MeshBasicMaterial({ color: 0x884422, transparent: true, toneMapped: false });

    this.halves = [-1, 1].map((side) => this._buildHalf(side));
    this.left = this.halves[0];
    this.right = this.halves[1];
    this.setProgress(0);
  }

  _buildHalf(side) {
    const phiStart = side < 0 ? -Math.PI / 2 : Math.PI / 2; // kiri: x<=0, kanan: x>=0
    const g = new THREE.Group();
    g.add(new THREE.Mesh(halfSphere(this.R, phiStart), this.shellMat));
    const cloud = new THREE.Mesh(halfSphere(this.R * 1.012, phiStart), this.cloudMat);
    g.add(cloud);
    g.add(new THREE.Mesh(halfSphere(this.R * 1.035, phiStart), this.atmosMat));
    const face = new THREE.Mesh(new THREE.CircleGeometry(this.R, 128), this.faceMat);
    face.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; // normal bidang potong menghadap keluar dari belahan
    face.visible = false;
    g.add(face);
    g.userData.face = face;
    this.root.add(g);
    return g;
  }

  setSunDirection(v) {
    this.sunDirWorld.copy(v).normalize();
  }

  async load(base) {
    // Bidang potong digambar setelah frame pertama supaya halaman tidak tertahan.
    await new Promise((r) => setTimeout(r, 0));
    this.faceTex = makeCutFaceTexture(768);
    this.faceMat.map = this.faceTex;
    this.faceMat.color.set(0xffffff);
    this.faceMat.needsUpdate = true;

    const maxAniso = this.renderer?.capabilities?.getMaxAnisotropy?.() || 4;
    const prep = (t, srgb) => {
      if (!t) return null;
      t.wrapS = THREE.RepeatWrapping;
      t.anisotropy = maxAniso;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      this.textures.push(t);
      return t;
    };
    const [day, night, normal, spec, clouds] = await Promise.all([
      loadImageTexture(base + "earth_daymap.jpg"),
      loadImageTexture(base + "earth_nightmap.jpg"),
      loadImageTexture(base + "earth_normal_map.jpg"),
      loadImageTexture(base + "earth_specular_map.jpg"),
      loadImageTexture(base + "earth_clouds.jpg"),
    ]);
    const m = this.shellMat;
    if (prep(day, true)) { m.map = day; m.color.set(0xffffff); this.maps.push(day); }
    if (prep(normal, false)) { m.normalMap = normal; m.normalScale = new THREE.Vector2(0.7, 0.7); this.maps.push(normal); }
    if (prep(spec, false)) { m.specularMap = spec; this.maps.push(spec); }
    if (prep(night, true)) { m.emissiveMap = night; m.emissiveIntensity = 1.0; this.maps.push(night); }
    m.needsUpdate = true;
    if (prep(clouds, true)) {
      this.cloudMat.map = clouds;
      this.cloudMat.alphaMap = clouds; // kerapatan awan = kanal hijau
      this.cloudMat.needsUpdate = true;
      this.cloudMaps.push(clouds);
    }
  }

  setProgress(p) {
    this.p = p;
    const open = easeInOut(clamp01((p - 0.14) / 0.38));
    this.open = open;
    const th = open * OPEN_ANGLE;
    const gap = open * OPEN_GAP * this.R;
    this.left.rotation.y = -th;
    this.left.position.x = -gap;
    this.right.rotation.y = th;
    this.right.position.x = gap;
    const showFace = open > 0.004;
    this.left.userData.face.visible = showFace;
    this.right.userData.face.visible = showFace;
    this.atmosMat.uniforms.uIntensity.value = 0.4 * (1 - open * 0.85);
  }

  tick(dt) {
    // Bumi berputar ke timur: isi peta bergeser ke kanan di sisi yang menghadap kamera.
    const s = dt * 0.006;
    for (const t of this.maps) t.offset.x -= s;
    for (const t of this.cloudMaps) t.offset.x -= s * 1.35;
  }

  // Menata kamera: bola berjari-jari R_FRAC tinggi layar, pusatnya mengikuti bingkai lengket di layar.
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
    cam.position.set(0, 0, d);
    cam.lookAt(0, 0, 0);
    const cx = rect.left + rect.width * (mobile ? 0.5 : 0.43);
    const cy = rect.top + rect.height * (mobile ? 0.36 : 0.5);
    cam.aspect = W / H;
    cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    this.sunDirView.value.copy(this.sunDirWorld).transformDirection(cam.matrixWorldInverse);
  }

  _toScreen(v) {
    const p = v.clone().project(this.camera);
    return { x: ((p.x + 1) / 2) * window.innerWidth, y: ((1 - p.y) / 2) * window.innerHeight };
  }

  // Label, garis penunjuk, dan elips batas lapisan mengikuti progres scroll.
  updateOverlay() {
    const rect = this._rect;
    if (!rect) return;
    const W = rect.width;
    const H = rect.height;
    const mobile = W < 800;
    const p = this.p;
    const set = (id, attrs) => {
      const el = document.getElementById(id);
      if (!el) return;
      for (const k in attrs) {
        // opasitas lewat style: aturan CSS kelas menimpa atribut presentasi SVG
        if (k === "opacity") el.style.opacity = attrs[k];
        else el.setAttribute(k, attrs[k]);
      }
    };

    // sinkron dengan kamera ke ruang bingkai lengket
    this.camera.updateMatrixWorld(true);
    this.right.updateMatrixWorld(true);
    const toBox = (v) => {
      const s = this._toScreen(v);
      return { x: s.x - rect.left, y: s.y - rect.top };
    };
    const R = this.R;
    const origin = toBox(this.right.localToWorld(new THREE.Vector3(0, 0, 0)));

    // teks perkenalan memudar saat bola mulai terbelah
    const hero = document.getElementById("stage-hero");
    if (hero) {
      const f = 1 - smooth(0.02, 0.13, p);
      hero.style.opacity = f.toFixed(3);
      hero.style.transform = `translateY(${(-(1 - f) * 24).toFixed(1)}px)`;
    }
    const skala = document.getElementById("stage-skala");
    if (skala) skala.style.opacity = smooth(0.5, 0.62, p).toFixed(3);

    for (let i = 0; i < REVEAL_AT.length; i++) {
      const rv = smooth(REVEAL_AT[i], REVEAL_AT[i] + 0.06, p);
      const label = document.getElementById("stage-label-" + i);
      if (!label) continue;
      const lw = mobile ? W - 32 : Math.min(W * 0.245, 340);
      const lx = mobile ? 16 : W * 0.735;
      const ly = mobile ? H * 0.6 + i * H * 0.098 : H * (0.1 + i * 0.215);
      label.style.left = lx + "px";
      label.style.top = ly + "px";
      label.style.width = lw + "px";
      label.style.opacity = rv.toFixed(3);
      label.style.transform = `translateX(${((1 - rv) * 16).toFixed(1)}px)`;

      // titik penunjuk di bidang potong belahan kanan (sumbu lokal z = kanan layar, y = atas)
      const a = (ANCHOR_ANGLE[i] * Math.PI) / 180;
      const loc = new THREE.Vector3(0, Math.sin(a) * ANCHOR_FRAC[i] * R, Math.cos(a) * ANCHOR_FRAC[i] * R);
      const an = toBox(this.right.localToWorld(loc));
      const show = this.open > 0.9 && !mobile;
      const tx = lx - 12;
      const ty = ly + 16;
      set("stage-ln-" + i, {
        x1: an.x, y1: an.y,
        x2: an.x + (tx - an.x) * rv, y2: an.y + (ty - an.y) * rv,
        opacity: show ? 1 : 0,
      });
      set("stage-dt-" + i, { cx: an.x, cy: an.y, opacity: show ? rv : 0 });
    }

    // elips batas dalam tiap lapisan (kerak, mantel, inti luar), digambar saat label lapisannya muncul
    for (let i = 0; i < BOUNDS.length; i++) {
      const rv = smooth(REVEAL_AT[i], REVEAL_AT[i] + 0.06, p);
      const rb = BOUNDS[i] * R;
      const pz = toBox(this.right.localToWorld(new THREE.Vector3(0, 0, rb)));
      const py = toBox(this.right.localToWorld(new THREE.Vector3(0, rb, 0)));
      set("stage-bt-" + i, {
        cx: origin.x, cy: origin.y,
        rx: Math.abs(pz.x - origin.x), ry: Math.abs(py.y - origin.y),
        opacity: this.open > 0.9 ? rv * 0.6 : 0,
      });
    }
  }

  dispose() {
    this.scene.remove(this.root);
    this.root.traverse((o) => o.geometry && o.geometry.dispose());
    [this.shellMat, this.cloudMat, this.atmosMat, this.faceMat].forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    if (this.faceTex) this.faceTex.dispose();
    this.camera.clearViewOffset();
  }
}
