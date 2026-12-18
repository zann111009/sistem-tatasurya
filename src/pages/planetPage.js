import * as THREE from "three";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { loadTexture, loadImageTexture } from "../planets/Textures.js";
import { PlanetMesh } from "../planets/PlanetMesh.js";
import { renderSources } from "../data/sources.js";
import data from "../data/planets.json";
import { OBJEK as KATALOG } from "./katalog/shared.js";
import { SunMesh } from "../planets/SunMesh.js";
import { SUN_R, TEXTURE_FILES, RING_TEXTURE } from "../core/layout.js";
import { EarthCutaway, earthStageHtml } from "./earth/EarthCutaway.js";
import { BodyCutaway, BODY_CONFIG, bodyStageHtml } from "./stage/BodyCutaway.js";

gsap.registerPlugin(ScrollTrigger);

const FMT = new Intl.NumberFormat("id-ID");
function n(v) {
  return v == null ? "—" : FMT.format(v);
}
const IDS = ["matahari", "merkurius", "venus", "bumi", "mars", "jupiter", "saturnus", "uranus", "neptunus"];

export class PlanetPage {
  constructor({ canvas, id, onBack, scene3d }) {
    this.canvas = canvas;
    this.renderer = scene3d.renderer; // renderer bersama; jangan membuat renderer kedua pada canvas yang sama
    this.sunObj = null;
    this.id = id;
    this.onBack = onBack;
    this.planetData = null;
    this.scene = null;
    this.camera = null;
    this.planetObj = null;
    this.sunMesh = null;
    this.ringMesh = null;
    this.earth = null; // halaman Bumi: bola terbelah mengikuti scroll
    this.stars = null;
    this.triggers = [];
    this._boundResize = null;
    this._boundScroll = null;
    this._init();
  }

  _init() {
    this._renderHTML();
    this._buildScene();
    this._bindNav();
    this._bindResizeScroll();
    this._sequences();
  }

  _renderHTML() {
    const src = this.id === "matahari" ? data.sun : data.planets.find((p) => p.id === this.id);
    if (!src) return;
    this.planetData = src;
    const isSun = this.id === "matahari";
    const prev = IDS[IDS.indexOf(this.id) - 1];
    const next = IDS[IDS.indexOf(this.id) + 1];

    // Helper: safe section render
    const renderSection = (title, content, condition = true) => {
      if (!condition || !content) return "";
      try {
        return `<section><h2 class="label-ringkas">${title}</h2>${content}</section>`;
      } catch {
        return `<section><h2 class="label-ringkas">${title}</h2><p class="catatan">Data tidak tersedia.</p></section>`;
      }
    };

    // Hero
    let heroHtml = "";
    try {
      if (this.id === "bumi") throw new Error("stage-stage"); // Bumi memakai tahap sendiri (lihat setelah blok ini)
      const ring = src.cincin ? '<p class="catatan">Sistem cincin: tertera pada lembar data di bawah.</p>' : "";
      const bulanHtml = src.bulan?.jumlah
        ? `<p class="catatan">Bulan: ${src.bulan.jumlah} — ${src.bulan.catatan}</p>`
        : (isSun ? "" : `<p class="catatan">Tidak ada bulan tercatat (per 13 November 2026).</p>`);
      heroHtml = `
<section class="hero h-hero">
  <div class="canvas-wrap" id="hero-canvas"></div>
  <div>
    <span class="label-ringkas">${isSun ? "Bintang tata surya" : src.tipe} · Urutan ${isSun ? "pusat" : src.urutan} dari Matahari</span>
    <h1 class="nama-besar">${src.nama}</h1>
    <p class="sub-satu">${src.faktaRingkas}</p>
    ${ring}
    ${bulanHtml}
  </div>
</section>`;
    } catch {
      heroHtml = `<section class="hero h-hero"><div class="canvas-wrap" id="hero-canvas"></div></section>`;
    }
    if (this.id === "bumi") heroHtml = earthStageHtml(src);
    else if (BODY_CONFIG[this.id]) heroHtml = bodyStageHtml(this.id, src); // Matahari dan 7 planet lain: tahap yang sama dengan Bumi

    // Data fisik
    let rows = "";
    try {
      rows = (src.data || []).map((d) => `
<tr>
  <th>${d.label}</th>
  <td><span class="nilai">${n(d.nilai)}</span><span class="satuan">${d.satuan}</span></td>
  <td class="sumber"><a href="${d.sumber?.url}" target="_blank" rel="noopener">sumber</a></td>
</tr>`).join("");
    } catch {
      rows = "";
    }
    const dataSection = renderSection("Lembar data fisik", rows ? `<table class="tabel-data"><thead><tr><th>Data</th><th>Nilai</th><th>Sumber</th></tr></thead><tbody>${rows}</tbody></table>` : "", rows);

    // Struktur
    let struktur = "";
    try {
      struktur = (src.struktur || []).map((s) => `
<li class="struktur-item">
  <div class="kedalaman">${s.kedalaman}</div>
  <div class="nama">${s.nama}</div>
  <div class="catatan">${s.catatan}</div>
</li>`).join("");
    } catch {
      struktur = "";
    }
    const strukturSection = renderSection("Struktur dalam &amp; atmosfer", struktur ? `<ul class="struktur-list">${struktur}</ul>` : "", struktur);

    // Satelit / cincin (only for planets with data)
    let satelitHtml = "";
    if (!isSun) {
      try {
        if (src.bulan?.jumlah) {
          satelitHtml = `<p class="catatan">Bulan: ${src.bulan.jumlah} — ${src.bulan.catatan}</p>`;
        } else if (src.cincin) {
          satelitHtml = '<p class="catatan">Sistem cincin: tertera pada lembar data di bawah.</p>';
        }
      } catch {
        satelitHtml = "";
      }
    }
    const kid = KATALOG.filter((x) => x.induk === this.id && x.kategori === "bulan");
    if (kid.length) {
      satelitHtml += `<p class="catatan">Bulan yang punya halaman di Katalog:</p><div class="kat-chips">${kid.map((x) => `<a class="kat-chip" href="#/katalog/${x.id}">${x.nama}</a>`).join("")}</div>`;
    }
    const satelitSection = renderSection("Satelit / cincin", satelitHtml ? `<div id="satelit-box">${satelitHtml}</div>` : "", satelitHtml);

    // Misi
    let misi = "";
    try {
      misi = (src.misi || []).map((m) => `
<li class="misi-item">
  <b>${m.tahun}</b>
  <span>${m.nama}</span>
  <span style="margin-left:auto;color:var(--text-dim2)">${m.badan}</span>
</li>`).join("");
    } catch {
      misi = "";
    }
    const misiSection = renderSection("Misi eksplorasi", misi ? `<ul class="misi-list">${misi}</ul>` : "", misi);

    // Sumber
    const sourcesHtml = renderSources([
      { nama: "NASA Planetary Fact Sheet", url: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/" },
      isSun ? { nama: "NSSDCA Sun Fact Sheet", url: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html" } : null,
    ].filter(Boolean));

    // Nav
    const navHtml = `
<nav class="nav-bawah">
  <button class="tombol-nav" id="btn-back">← Tata Surya</button>
  <div>
    <button class="tombol-nav" id="btn-katalog">Katalog</button>
    ${prev ? `<button class="tombol-nav" id="btn-prev">← ${data.planets.find((p) => p.id === prev)?.nama}</button>` : ""}
    ${next ? `<button class="tombol-nav" id="btn-next">${data.planets.find((p) => p.id === next)?.nama} →</button>` : ""}
  </div>
</nav>
<div class="progres-bar" id="progres"></div>`;

    document.getElementById("app").innerHTML = heroHtml + dataSection + strukturSection + satelitSection + misiSection + sourcesHtml + navHtml;
  }

  _buildScene() {
    const isSun = this.id === "matahari";

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070d);

    // Camera: PerspectiveCamera fov 35
    // Camera distance chosen so planet diameter ≈ 64% of hero height (350px)
    // At distance d, visible height = 2 * d * tan(35°/2) = 2 * d * tan(17.5°) ≈ 0.63 * d
    // Planet diameter = 0.64 * visible_height = 0.4 * d
    // For d = 22, radius = 4.4
    const cameraDistance = isSun ? 28 : 22;
    const planetRadius = isSun ? 5.6 : 4.4;
    this._radius = planetRadius;

    this.camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(0, isSun ? 0 : 4, cameraDistance);
    this.camera.lookAt(0, 0, 0);

    // Lighting: DirectionalLight from top-left + AmbientLight 0.25
    const dirLight = new THREE.DirectionalLight(0xfff2d8, 2.0);
    dirLight.position.set(-15, 25, 15);
    this.scene.add(dirLight);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.25);
    this.scene.add(ambientLight);

    // Starfield
    this.stars = this._buildStars();
    this.scene.add(this.stars);

    // Planet at (0,0,0) - use PlanetMesh class
    if (this.id === "bumi") {
      this.earth = new EarthCutaway({ scene: this.scene, renderer: this.renderer, camera: this.camera, radius: planetRadius });
      this.earth.setSunDirection(dirLight.position);
      this.earth.load(import.meta.env.BASE_URL + "assets/textures/");
    } else if (BODY_CONFIG[this.id]) {
      this.earth = new BodyCutaway({ id: this.id, src: this.planetData, scene: this.scene, renderer: this.renderer, camera: this.camera, radius: planetRadius });
      this.earth.load(import.meta.env.BASE_URL + "assets/textures/");
    } else if (isSun) {
      // Sun uses its own shader material
      const sun = new SunMesh();
      sun.group.scale.setScalar(planetRadius / SUN_R); // SunMesh dibuat berjari-jari SUN_R (skala beranda)
      this.sunObj = sun;
      this.sunMesh = sun.mesh;
      this.scene.add(sun.group);
      loadTexture(import.meta.env.BASE_URL + "assets/textures/" + TEXTURE_FILES.matahari, "sun")
        .then((m) => this.sunObj && m && this.sunObj.setTexture(m))
        .catch(() => {});
    } else {
      this.planetObj = new PlanetMesh({
        id: this.id,
        data: this.planetData,
        radius: planetRadius,
        orbitR: 0,
        angle0: 0,
        orbitSpeed: 0,
      });
      this.scene.add(this.planetObj.group);
      this.planetMesh = this.planetObj.mesh;
      if (this.id === "saturnus") {
        const base = import.meta.env.BASE_URL + "assets/textures/";
        loadImageTexture(base + RING_TEXTURE).then((t) => this.planetObj?.setRingTexture(t));
      }

      // Load texture
      this._loadTexture(this.planetMesh, this.planetData);

      // Sun reference (small)
      const sunGeo = new THREE.SphereGeometry(1.5, 32, 32);
      const sunMat = new THREE.MeshBasicMaterial({ color: 0xffb84a });
      this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
      this.sunMesh.position.set(-20, 8, -12);
      this.sunMesh.visible = false; // hanya penanda arah cahaya; terlihat seperti noda setelah kamera mendekat
      this.scene.add(this.sunMesh);

      // Saturn rings (handled by PlanetMesh)
      // Ring is already added in PlanetMesh constructor for saturnus
    }

    // Initial view offset
    this._updateViewOffset();
  }

  _buildStars() {
    const count = 3500;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = 80 + Math.random() * 400;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1); // sebaran merata di bola
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);
      const m = Math.random();
      const bright = m < 0.05 ? 1 : m < 0.15 ? 0.8 : 0.55;
      col[i * 3] = bright;
      col[i * 3 + 1] = bright;
      col[i * 3 + 2] = bright;
      size[i] = m < 0.05 ? 2.5 : m < 0.15 ? 1.8 : 1.2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 1.5,
      vertexColors: true,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });
    return new THREE.Points(geo, mat);
  }

  async _loadTexture(mesh, planetData) {
    const base = import.meta.env.BASE_URL + "assets/textures/";
    const map = await loadTexture(base + (TEXTURE_FILES[planetData.id] || planetData.id + ".jpg"), planetData.id).catch(() => null);
    if (map) {
      map.colorSpace = THREE.SRGBColorSpace;
      mesh.material.map = map;
      mesh.material.color.set(0xffffff); // warna dasar (BASE_COLORS) dikalikan ke tekstur dan menutup detailnya
      mesh.material.needsUpdate = true;
    }
    if (planetData.id === "bumi" || planetData.id === "earth") {
      const night = await loadTexture(base + "earth_nightmap.jpg", "earth-night").catch(() => null);
      if (night) {
        night.colorSpace = THREE.SRGBColorSpace;
        mesh.material.emissiveMap = night;
        mesh.material.emissiveIntensity = 0.5;
        mesh.material.needsUpdate = true;
      }
    }
  }

  _bindNav() {
    const b = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.onclick = fn;
    };
    b("btn-back", () => this.onBack());
    b("btn-katalog", () => this.onBack("katalog"));
    b("btn-prev", () => {
      const i = IDS.indexOf(this.id);
      if (i > 0) this.onBack(IDS[i - 1]);
    });
    b("btn-next", () => {
      const i = IDS.indexOf(this.id);
      if (i < IDS.length - 1) this.onBack(IDS[i + 1]);
    });
  }

  _bindResizeScroll() {
    this._boundResize = () => this._updateViewOffset();
    this._boundScroll = () => this._updateViewOffset();
    window.addEventListener("resize", this._boundResize);
    window.addEventListener("scroll", this._boundScroll, { passive: true });
  }

  _updateViewOffset() {
    if (this.earth) {
      this.earth.frame();
      return;
    }
    const box = document.getElementById("hero-canvas");
    if (!box || !this.camera) return;
    const rect = box.getBoundingClientRect();
    {
      // Jarak kamera dihitung agar diameter benda = 64% tinggi kotak hero (rancangan awal), bukan tetap.
      const fovTan = Math.tan((this.camera.fov * Math.PI) / 360);
      const target = Math.max(rect.height * 0.64, 120);
      this._dist = ((this._radius || 4.4) * window.innerHeight) / (target * fovTan);
      if (!this._orbited) {
        this.camera.position.set(0, this.id === "matahari" ? 0 : 4, this._dist);
        this.camera.lookAt(0, 0, 0);
      }
    }
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const innerW = window.innerWidth;
    const innerH = window.innerHeight;
    this.camera.aspect = innerW / innerH;
    const offsetX = innerW / 2 - cx;
    const offsetY = innerH / 2 - cy;
    this.camera.setViewOffset(innerW, innerH, offsetX, offsetY, innerW, innerH);
    this.camera.updateProjectionMatrix();
  }

  _sequences() {
    document.querySelectorAll("section").forEach((sec) => {
      this.triggers.push(
        ScrollTrigger.create({
          trigger: sec,
          start: "top 82%",
          end: "bottom 60%",
          toggleClass: { className: "lihat", targets: sec },
          once: true,
        })
      );
    });

    this.triggers.push(
      ScrollTrigger.create({
        trigger: "body",
        start: "top top",
        end: "bottom bottom",
        scrub: 0.4,
        onUpdate: (self) => {
          const t = self.progress;
          const bar = document.getElementById("progres");
          if (bar) bar.style.transform = `scaleX(${t})`;
          this._orbitSequence(t);
        },
      })
    );
  }

  _orbitSequence(t) {
    if (this.earth) return; // tahap bola terbelah mengatur kamera sendiri
    const p = this.planetData;
    if (!p) return;
    const isSun = this.id === "matahari";
    const baseR = isSun ? 0 : this._dist || 22;
    this._orbited = true;
    const angle = t * Math.PI * 2;
    let camX, camY, camZ;

    if (isSun) {
      const zoom = (this._dist || 28) * (1 - t * 0.28);
      camX = 0;
      camY = 0;
      camZ = zoom;
    } else {
      const mesh = this.planetObj?.mesh;
      if (!mesh) return;
      mesh.rotation.y += 0.006;

      if (p.id === "uranus") {
        mesh.rotation.z = ((97.8 * Math.PI) / 180) * t;
        camX = Math.cos(angle) * baseR;
        camZ = Math.sin(angle) * baseR;
        camY = 4;
      } else if (p.id === "neptunus") {
        const triton = t * Math.PI * 4;
        camX = Math.cos(angle) * baseR * 1.1;
        camZ = Math.sin(angle) * baseR * 1.1;
        camY = Math.sin(triton) * 5 + 3;
      } else if (p.id === "venus") {
        camX = Math.cos(angle) * baseR;
        camZ = Math.sin(angle) * baseR;
        camY = Math.sin(t * Math.PI) * 6;
      } else if (p.id === "mars") {
        camX = Math.cos(angle) * baseR;
        camZ = Math.sin(angle) * baseR;
        camY = Math.cos(t * Math.PI) * 4 + 2;
      } else if (p.id === "jupiter") {
        camX = Math.cos(angle) * baseR;
        camZ = Math.sin(angle) * baseR;
        camY = Math.sin(angle * 0.5) * 5;
      } else if (p.id === "saturnus") {
        camX = Math.cos(angle) * baseR;
        camZ = Math.sin(angle) * baseR;
        camY = Math.sin(t * Math.PI) * 8;
      } else if (p.id === "merkurius") {
        camX = Math.cos(angle) * baseR * 0.9;
        camZ = Math.sin(angle) * baseR * 0.9;
        camY = Math.cos(angle) * 3;
      } else {
        camX = Math.cos(angle) * baseR;
        camZ = Math.sin(angle) * baseR;
        camY = Math.sin(angle * 0.8) * 4;
      }
    }
    this.camera.position.set(camX, camY + 4, camZ);
    this.camera.lookAt(0, 0, 0);
    if (this.sunMesh) this.sunMesh.rotation.y += 0.005;
  }

  tick(dt) {
    if (this.sunObj) this.sunObj.tick(dt);
    const mesh = this.planetObj?.mesh;
    if (mesh) {
      mesh.rotation.y += dt * 0.02;
    }
    if (this.sunMesh) {
      this.sunMesh.rotation.y += dt * 0.01;
    }
    if (this.stars) {
      this.stars.rotation.y += dt * 0.002;
    }
    if (this.earth) this._tickEarth(dt);
  }

  // Progres tahap Bumi (0..1) dari posisi scroll bingkai lengket; kamera dan label disusun ulang tiap frame.
  _tickEarth(dt) {
    const stage = document.getElementById("stage-stage");
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const span = Math.max(1, rect.height - window.innerHeight);
    const p = Math.min(1, Math.max(0, -rect.top / span));
    this.earth.tick(dt);
    this.earth.setProgress(p);
    this.earth.frame();
    this.earth.updateOverlay();
  }

  render() {
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    this.triggers.forEach((t) => t.kill());
    ScrollTrigger.getAll().forEach((s) => s.kill());
    window.removeEventListener("resize", this._boundResize);
    window.removeEventListener("scroll", this._boundScroll);
    if (this.earth) {
      this.earth.dispose();
      this.earth = null;
    }
    if (this.camera) {
      this.camera.clearViewOffset();
    }
    // Dispose three objects
    if (this.scene) {
      this.scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const m = obj.material;
          if (Array.isArray(m)) m.forEach((x) => x.dispose());
          else m.dispose();
        }
      });
    }
    document.getElementById("app").innerHTML = "";
  }
}