import * as THREE from "three";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { PlanetMesh } from "../planets/PlanetMesh.js";
import { SunMesh } from "../planets/SunMesh.js";
import { OrbitLine } from "../core/Orbits.js";
import { AsteroidBelt, ShootingStars } from "../planets/Asteroids.js";
import { loadTexture, loadImageTexture } from "../planets/Textures.js";
import data from "../data/planets.json";
import { ORBIT_R, PLANET_IDS, SUN_R, TEXTURE_FILES, RING_TEXTURE } from "../core/layout.js";
import { frameCamera } from "../core/Scene.js";

gsap.registerPlugin(ScrollTrigger);

const ID_ORDER = ["matahari", "merkurius", "venus", "bumi", "mars", "jupiter", "saturnus", "uranus", "neptunus"];
const PLANET_BY_ID = {};
data.planets.forEach((p) => (PLANET_BY_ID[p.id] = p));
const OBJ_BY_ID = { ...PLANET_BY_ID, matahari: data.sun };

const FMT = new Intl.NumberFormat("id-ID");

function n(v) {
  return v == null ? "—" : FMT.format(v);
}

const PLANET_HIT_SCALE = 1.25; // area tangkap planet = 1,25 × jari-jari di layar
const PLANET_HIT_MIN_PX = 12;  // planet kecil tetap mudah dituju
const HOVER_SCALE = 1.14;

export class Home {
  constructor({ scene3d, canvas, onGoTo }) {
    this.scene3d = scene3d;
    this.canvas = canvas;
    this.onGoTo = onGoTo;
    this.speed = 1;
    this.paused = false;
    this.showOrbits = true;
    this.showLabels = true;
    this.planets = [];
    this.orbits = [];
    this.labels = {};
    this.tooltip = null;
    this.belt = null;
    this.shooting = null;
    this._mx = null; // posisi kursor terakhir (piksel layar); null = kursor di luar jendela
    this._my = null;
    this._boundPointerMove = null;
    this._boundPointerLeave = null;
    this._boundClick = null;
    this._hoverTarget = null;
    this._labelOpacity = {};
    this._labelWidth = {};
    this._init();
  }

  _init() {
    document.body.classList.add("beranda-aktif");
    this._mount();
    this._buildUI();
    this._bindEvents();
    this._scrub();
  }

  _mount() {
    const { camera } = this.scene3d;
    camera.clearViewOffset();
    frameCamera(camera);
    this.scene3d.resetShared();
    this._buildScene();
    const sunScreen = this._getSunScreenPos();
    console.log("[home] mount sun at", Math.round(sunScreen.x), Math.round(sunScreen.y));
    this._logPlanetPositions();
    setTimeout(() => this._logPlanetPositions(), 1000);
  }

  _logPlanetPositions() {
    const rows = this.planets.map((pm) => {
      const pos = pm.group.position;
      const finite = Number.isFinite(pos.x) && Number.isFinite(pos.y) && Number.isFinite(pos.z);
      return {
        id: pm.id,
        jariJariPlanet: pm.mesh.geometry.parameters.radius,
        orbitR: pm.orbitR,
        theta: pm.angle,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        finite,
      };
    });
    console.table(rows);
    rows.filter((r) => !r.finite).forEach((r) => console.error("[home] posisi invalid", r.id, r));
  }

  _getSunScreenPos() {
    const { camera } = this.scene3d;
    const v = this.sun.group.position.clone().project(camera);
    const x = ((v.x + 1) / 2) * window.innerWidth;
    const y = ((1 - v.y) / 2) * window.innerHeight;
    return { x, y };
  }

  _buildUI() {
    let el = document.getElementById("home-controls");
    if (!el) {
      el = document.createElement("div");
      el.id = "home-controls";
      el.className = "beranda-ui";
      const ids = ["matahari", "merkurius", "venus", "bumi", "mars", "jupiter", "saturnus", "uranus", "neptunus"];
      const names = ["Matahari", "Merkurius", "Venus", "Bumi", "Mars", "Jupiter", "Saturnus", "Uranus", "Neptunus"];
      const indexLinks = ids.map((id, i) => `<li><a href="#/${id}" data-id="${id}">${String(i).padStart(2, "0")} ${names[i]}</a></li>`).join("");
      el.innerHTML = `
<div class="beranda-kiri-atas">
  <div class="beranda-label-kecil">PETA INTERAKTIF</div>
  <h1 class="beranda-judul-utama">Satu bintang,<br>delapan planet.</h1>
  <p class="beranda-deskripsi">Arahkan kursor ke planet untuk fakta singkat. Klik untuk masuk ke halamannya.</p>
</div>
<div class="beranda-kanan-atas">
  <div class="beranda-indeks-label">INDEKS</div>
  <ul class="beranda-indeks-list">${indexLinks}</ul>
</div>
<div class="beranda-kiri-bawah">
  <button id="ctrl-pause" class="beranda-tombol aktif">Jeda</button>
  <button id="ctrl-speed" class="beranda-tombol">Kecepatan 1×</button>
  <button id="ctrl-orbits" class="beranda-tombol aktif">Orbit: tampil</button>
  <button id="ctrl-labels" class="beranda-tombol aktif">Label: tampil</button>
</div>
<div class="beranda-kanan-bawah">Ukuran dan jarak tidak sesuai skala</div>
`;
      document.body.insertBefore(el, document.body.firstChild);
    }
    this.tooltip = document.getElementById("home-tooltip");
    if (!this.tooltip) {
      this.tooltip = document.createElement("div");
      this.tooltip.id = "home-tooltip";
      this.tooltip.className = "tooltip";
      this.tooltip.style.display = "none";
      document.body.appendChild(this.tooltip);
    }

    document.getElementById("ctrl-pause").onclick = () => {
      this.paused = !this.paused;
      document.getElementById("ctrl-pause").textContent = this.paused ? "Putar" : "Jeda";
      document.getElementById("ctrl-pause").classList.toggle("aktif", this.paused);
    };
    document.getElementById("ctrl-speed").onclick = () => {
      const s = (this.speed === 1 ? 3 : this.speed === 3 ? 10 : 1);
      this.speed = s;
      document.getElementById("ctrl-speed").textContent = `Kecepatan ${s}×`;
    };
    document.getElementById("ctrl-orbits").onclick = () => {
      this.showOrbits = !this.showOrbits;
      this.orbits.forEach((o) => o.setVisible(this.showOrbits));
      document.getElementById("ctrl-orbits").classList.toggle("aktif", this.showOrbits);
      document.getElementById("ctrl-orbits").textContent = `Orbit: ${this.showOrbits ? "tampil" : "sembunyi"}`;
    };
    document.getElementById("ctrl-labels").onclick = () => {
      this.showLabels = !this.showLabels;
      Object.values(this.labels).forEach((l) => (l.style.display = this.showLabels ? "" : "none"));
      document.getElementById("ctrl-labels").classList.toggle("aktif", this.showLabels);
      document.getElementById("ctrl-labels").textContent = `Label: ${this.showLabels ? "tampil" : "sembunyi"}`;
    };

    el.querySelectorAll(".beranda-indeks-list a").forEach((a) => {
      a.addEventListener("click", (ev) => {
        ev.preventDefault();
        const id = a.getAttribute("data-id");
        this.onGoTo(id);
      });
    });

    const app = document.getElementById("app");
    if (app && !app.querySelector(".beranda-judul")) {
      app.innerHTML = "";
    }
  }

  _buildScene() {
    const { scene3d } = this;
    this.sun = new SunMesh();
    this.sun.setTexture(null);
    scene3d.addPage(this.sun.group);

    data.planets.forEach((p) => {
      const pm = new PlanetMesh({ id: p.id, data: p });
      scene3d.addPage(pm.group);
      this.planets.push(pm);

      const idx = PLANET_IDS.indexOf(p.id);
      const ol = new OrbitLine({ radius: ORBIT_R[idx] });
      scene3d.addPage(ol.group);
      this.orbits.push(ol);

      this._loadTextures(pm, p);
      this._makeLabel(p);
    });
    this._makeLabel({ id: "matahari", nama: "Matahari" });

    // sabuk asteroid (Mars-Jupiter) dan meteor jatuh di latar
    this.belt = new AsteroidBelt(900);
    scene3d.addPage(this.belt.group);
    this.shooting = new ShootingStars(scene3d.camera, 3);
    scene3d.addPage(this.shooting.group);
  }

  async _loadTextures(pm, p) {
    const base = import.meta.env.BASE_URL + "assets/textures/";
    const map = await loadTexture(base + (TEXTURE_FILES[p.id] || p.id + ".jpg"), p.id).catch(() => null);
    pm.setTexture(map);
    if (p.id === "saturnus") pm.setRingTexture(await loadImageTexture(base + RING_TEXTURE));
  }

  _makeLabel(p) {
    const el = document.createElement("div");
    el.className = "label";
    el.textContent = p.nama.toUpperCase();
    el.style.display = this.showLabels ? "" : "none";
    document.body.appendChild(el);
    this.labels[p.id] = el;
  }

  _bindEvents() {
    this._boundPointerMove = (ev) => this._onPointer(ev);
    this._boundPointerLeave = () => {
      this._mx = this._my = null;
    };
    this._boundClick = (ev) => this._onClick(ev);
    window.addEventListener("pointermove", this._boundPointerMove);
    window.addEventListener("pointerleave", this._boundPointerLeave);
    window.addEventListener("mousedown", this._boundClick);
  }

  _isUIElement(target) {
    return target.closest("button, a, input, select, .ctrl-tombol") !== null;
  }

  // Kursor hanya dicatat di sini; pengujian kena/tidak dikerjakan tiap frame di _updateHover(),
  // supaya tooltip dan pembesaran planet tetap benar saat planet bergerak walau kursor diam.
  _onPointer(ev) {
    if (this._isUIElement(ev.target)) {
      this._mx = this._my = null;
      return;
    }
    this._mx = ev.clientX;
    this._my = ev.clientY;
  }

  // Objek yang bisa di-hover: Matahari + 8 planet, dengan jari-jari di layar (piksel).
  _hoverCandidates() {
    const out = [];
    if (this.sun) {
      out.push({ id: "matahari", group: this.sun.group, R: SUN_R, data: OBJ_BY_ID.matahari, isSun: true });
    }
    this.planets.forEach((pm) => {
      out.push({ id: pm.id, group: pm.group, R: pm.mesh.geometry.parameters.radius, data: pm.data || OBJ_BY_ID[pm.id], isSun: false, pm });
    });
    return out;
  }

  _updateHover() {
    const { camera } = this.scene3d;
    camera.updateMatrixWorld(true);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const cands = this._hoverCandidates();

    let best = null;
    for (const c of cands) {
      const pos = c.group.position;
      const v = pos.clone().project(camera);
      c.sx = ((v.x + 1) / 2) * W;
      c.sy = ((1 - v.y) / 2) * H;
      c.z = v.z;
      c.rpx = this._screenRadius(pos, c.R * c.group.scale.x);
      if (this._mx == null) continue;
      // Matahari: tepat sebesar piringannya. Planet: 1,25x jari-jari, minimal 12 px.
      const hitR = c.isSun ? c.rpx : Math.max(c.rpx * PLANET_HIT_SCALE, PLANET_HIT_MIN_PX);
      const d = Math.hypot(this._mx - c.sx, this._my - c.sy);
      if (d <= hitR) {
        // yang paling dekat kamera menang; jika sama, yang pusatnya lebih dekat ke kursor
        if (!best || c.z < best.z - 1e-4 || (Math.abs(c.z - best.z) <= 1e-4 && d < best.d)) {
          best = c;
          best.d = d;
        }
      }
    }

    // pembesaran planet (1 -> 1,14) dihaluskan tiap frame; seluruh grup (atmosfer, cincin) ikut membesar
    for (const c of cands) {
      if (c.isSun) continue;
      const target = best === c ? HOVER_SCALE : 1;
      const s = c.group.scale.x + (target - c.group.scale.x) * 0.18;
      c.group.scale.setScalar(s);
    }

    if (best && best.data) {
      this.canvas.style.cursor = "pointer";
      const text = best.data.tooltip || best.data.faktaRingkas || "";
      this._showTooltip(best.sx, best.sy - best.rpx - 14, text);
      this._hoverTarget = { id: best.id, group: best.group };
    } else {
      this.canvas.style.cursor = "default";
      this._hideTooltip();
      this._hoverTarget = null;
    }
  }

  _showTooltip(x, y, text) {
    this.tooltip.textContent = text;
    this.tooltip.style.display = "block";
    this.tooltip.style.left = x + "px";
    this.tooltip.style.top = y + "px";
    this.tooltip.style.transform = "translate(-50%, -100%)";
  }

  _hideTooltip() {
    this.tooltip.style.display = "none";
  }

  _onClick(ev) {
    if (this._isUIElement(ev.target)) return;
    if (!this._hoverTarget) return;
    const target = this._hoverTarget;
    const targetId = target.id === "matahari" ? "matahari" : target.id;
    const targetPos = target.group.position.clone();

    let offset = new THREE.Vector3();
    if (targetId === "matahari") {
      offset.set(0, 200, 500);
    } else {
      const idx = PLANET_IDS.indexOf(targetId);
      const r = ORBIT_R[idx] + 80;
      offset.set(r * 0.35, r * 0.55, r);
    }
    const targetCamPos = targetPos.clone().add(offset);

    if (this._flying) return;
    this._flying = true;
    const cam = this.scene3d.camera;
    gsap.to(cam, {
      duration: 0.9,
      ease: "power2.inOut",
      zoom: 3,
      onUpdate: () => cam.updateProjectionMatrix(),
    });
    gsap.to(cam.position, {
      duration: 0.9,
      ease: "power2.inOut",
      x: targetCamPos.x,
      y: targetCamPos.y,
      z: targetCamPos.z,
      onUpdate: () => cam.lookAt(targetPos),
      onComplete: () => this.onGoTo(targetId),
    });
  }

  _scrub() {
    ScrollTrigger.create({
      trigger: "body",
      start: "top top",
      end: "bottom bottom",
      scrub: 0.5,
      onUpdate: (self) => {
        const t = self.progress;
        this.scene3d.pageObjects.forEach((o) => {
          if (o.tick) {
            // scroll menentukan kecepatan simulasi, tidak putaran langah
          }
        });
        this.speed = 0.1 + t * 1.9;
        document.getElementById("ctrl-speed").textContent = `Kecepatan: ${this.speed.toFixed(1)}×`;
      },
    });
  }

  tick(dt) {
    if (!this.paused) {
      this.sun.tick(dt);
      this.planets.forEach((pm) => pm.tick(dt, this.speed));
      if (this.belt) this.belt.tick(dt, this.speed);
    }
    if (this.shooting) this.shooting.tick(dt);
    if (!this._flying) this._updateHover();
    this._layoutLabels();
  }

  // jari-jari objek di layar (piksel), dari proyeksi tepi kanan bola
  _screenRadius(center, R) {
    const { camera } = this.scene3d;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    const a = center.clone().project(camera);
    const b = center.clone().addScaledVector(right, R).project(camera);
    return Math.abs(((b.x - a.x) / 2) * window.innerWidth);
  }

  _layoutLabels() {
    const { camera } = this.scene3d;
    camera.updateMatrixWorld(true);
    const W = window.innerWidth;
    const H = window.innerHeight;
    // Urutan = prioritas: Matahari, lalu planet dari dalam ke luar.
    const items = [
      { id: "matahari", pos: this.sun.group.position, R: SUN_R },
      ...this.planets.map((pm) => ({
        id: pm.id,
        pos: pm.group.position,
        R: pm.mesh.geometry.parameters.radius * pm.group.scale.x,
      })),
    ];
    const boxes = [];
    for (const it of items) {
      const el = this.labels[it.id];
      if (!el) continue;
      const v = it.pos.clone().project(camera);
      if (!this.showLabels || v.z < -1 || v.z > 1) {
        el.style.display = "none";
        continue;
      }
      el.style.display = "";
      const w = this._labelWidth[it.id] || (this._labelWidth[it.id] = el.offsetWidth || 70);
      const x = ((v.x + 1) / 2) * W;
      const y = ((1 - v.y) / 2) * H + this._screenRadius(it.pos, it.R) + 17;
      // Label TIDAK dipindah: posisinya selalu tepat di bawah planetnya.
      el.style.left = x + "px";
      el.style.top = y + "px";
      boxes.push({ id: it.id, el, x0: x - w / 2, x1: x + w / 2, y0: y - 7, y1: y + 7 });
    }
    // Jika dua label saling menimpa, label berprioritas rendah hanya meredup (tanpa bergerak) lalu pulih.
    const faded = new Set();
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        if (a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0) faded.add(b.id);
      }
    }
    for (const b of boxes) {
      const target = faded.has(b.id) ? 0.3 : 1;
      const cur = this._labelOpacity[b.id] ?? 1;
      const next = cur + (target - cur) * 0.2;
      this._labelOpacity[b.id] = next;
      b.el.style.opacity = next.toFixed(2);
    }
  }

  dispose() {
    document.body.classList.remove("beranda-aktif");
    if (this._raf) cancelAnimationFrame(this._raf);
    this.sun.dispose();
    if (this.belt) this.belt.dispose();
    if (this.shooting) this.shooting.dispose();
    this.planets.forEach((p) => p.dispose());
    this.orbits.forEach((o) => o.dispose());
    Object.values(this.labels).forEach((l) => l.remove());
    this.tooltip?.remove();
    document.getElementById("home-controls")?.remove();
    window.removeEventListener("pointermove", this._boundPointerMove);
    window.removeEventListener("pointerleave", this._boundPointerLeave);
    window.removeEventListener("mousedown", this._boundClick);
    ScrollTrigger.getAll().forEach((s) => s.kill());
  }
}
