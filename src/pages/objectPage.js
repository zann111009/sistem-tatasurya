import * as THREE from "three";
import { loadImageTexture } from "../planets/Textures.js";
import { OBJEK, META, byId, NAMA_INDUK, fmt, esc, texUrl, revealSections, buildStars } from "./katalog/shared.js";

const AU_KM = 149597870.7;

/* ---- noise sederhana (deterministik) untuk bentuk tak beraturan ---- */
function hash3(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  let r = 0;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return L(
    L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v),
    L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w) + r;
}

function buildBodyGeometry(o) {
  const geo = new THREE.SphereGeometry(1, 96, 64);
  if (o.bentuk === "tak-beraturan") {
    const p = geo.attributes.position, v = new THREE.Vector3();
    const seed = o.id.length * 3.7;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = vnoise(v.x * 1.6 + seed, v.y * 1.6, v.z * 1.6) * 0.6 + vnoise(v.x * 4 + seed, v.y * 4, v.z * 4) * 0.25;
      v.multiplyScalar(0.84 + 0.3 * n);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
  }
  return geo;
}

function ring(r, color, opacity = 0.5, seg = 128) {
  const pts = [];
  for (let i = 0; i <= seg; i++) pts.push(new THREE.Vector3(Math.cos((i / seg) * Math.PI * 2) * r, 0, Math.sin((i / seg) * Math.PI * 2) * r));
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
}

/** Visual skematis wilayah: tidak berskala; hanya memberi gambaran letak dan bentuk. */
function buildRegion(o) {
  const g = new THREE.Group();
  const col = new THREE.Color(o.warnaAksen);
  const pts = (n, fn) => {
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const p = fn(); a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(a, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ size: 2.2, color: col, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false }));
  };
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffc766 }));
  const rnd = (a, b) => a + Math.random() * (b - a);
  if (o.id === "sabuk-asteroid") {
    // gambar: orbit Mars (1,5 SA), sabuk 2,1-3,3 SA, orbit Jupiter (5,2 SA); skala 1 SA = 1 unit
    g.add(sun, ring(1.52, 0xc1440e, 0.55), ring(5.2, 0xc9a37a, 0.55));
    g.add(pts(5000, () => { const r = rnd(2.1, 3.3), t = Math.random() * 6.283; return [Math.cos(t) * r, rnd(-0.18, 0.18), Math.sin(t) * r]; }));
    g.userData = { dist: 12, label: "Skema: orbit Mars 1,5 SA · sabuk 2,1–3,3 SA · orbit Jupiter 5,2 SA (skala jarak benar; jumlah titik tidak mewakili jumlah asteroid)" };
  } else if (o.id === "sabuk-kuiper") {
    g.add(sun, ring(30.1, 0x4a6fff, 0.7));
    g.add(pts(7000, () => { const r = rnd(39, 48) * (Math.random() < 0.35 ? rnd(0.78, 1) : 1), t = Math.random() * 6.283; return [Math.cos(t) * r, rnd(-4, 4), Math.sin(t) * r]; }));
    g.userData = { dist: 95, label: "Skema: orbit Neptunus 30 SA · sabuk sekitar 30–50 SA (skala jarak benar; titik tidak mewakili jumlah benda)" };
  } else {
    // Awan Oort: kulit bola hipotetis; skala logaritmis sangat dimampatkan
    g.add(sun);
    g.add(pts(9000, () => {
      const u = Math.random() * 2 - 1, t = Math.random() * 6.283, s = Math.sqrt(1 - u * u), r = rnd(6, 14);
      return [r * s * Math.cos(t), r * u, r * s * Math.sin(t)];
    }));
    g.add(ring(1.6, 0x4a6fff, 0.6));
    g.userData = { dist: 34, label: "Skema hipotetis, TIDAK berskala: awan ini belum pernah teramati langsung; jarak sebenarnya ribuan hingga puluhan ribu SA" };
  }
  return g;
}

export class ObjectPage {
  constructor({ id, scene3d, onBack }) {
    this.id = id;
    this.onBack = onBack;
    this.renderer = scene3d.renderer;
    this.o = byId(id);
    this.t = 0;
    if (!this.o) { onBack("katalog"); return; }
    this._html();
    this._three();
    this._stopReveal = revealSections();
    document.querySelectorAll("#app section.hero").forEach((s) => s.classList.add("lihat"));
    this._nav();
  }

  _html() {
    const o = this.o;
    const sama = OBJEK.filter((x) => x.kategori === o.kategori);
    const i = sama.findIndex((x) => x.id === o.id);
    const prev = sama[i - 1], next = sama[i + 1];
    const indukTxt = o.kategori === "wilayah" ? "" : ` · induk: ${NAMA_INDUK[o.induk] || o.induk}`;

    const rows = [];
    if (o.orbitInduk) {
      const oi = o.orbitInduk;
      if (oi.jarakKm != null) rows.push(`<tr><th>Jarak rata-rata dari ${NAMA_INDUK[o.induk] || o.induk}</th><td><span class="nilai">${fmt(oi.jarakKm)}</span><span class="satuan">km</span></td><td class="sumber"></td></tr>`);
      if (oi.periodeHari != null) rows.push(`<tr><th>Periode orbit</th><td><span class="nilai">${fmt(oi.periodeHari)}</span><span class="satuan">hari</span></td><td class="sumber"></td></tr>`);
    }
    for (const d of o.data) {
      rows.push(`<tr><th>${esc(d.label)}</th><td><span class="nilai">${esc(fmt(d.nilai))}</span><span class="satuan">${esc(d.satuan)}</span></td><td class="sumber">${d.sumber?.url ? `<a href="${esc(d.sumber.url)}" target="_blank" rel="noopener">sumber</a>` : ""}</td></tr>`);
    }
    const tabel = rows.length ? `<section class="kat-tabel"><h2 class="label-ringkas">Lembar data</h2><table class="tabel-data"><thead><tr><th>Data</th><th>Nilai</th><th>Sumber</th></tr></thead><tbody>${rows.join("")}</tbody></table>${o.orbitInduk?.catatan ? `<p class="catatan">${esc(o.orbitInduk.catatan)}</p>` : ""}<p class="catatan">Nilai yang tidak dapat diverifikasi dari sumber resmi sengaja tidak ditampilkan.</p></section>` : "";
    const fakta = o.fakta?.length ? `<section><h2 class="label-ringkas">Fakta penting</h2><ul class="kat-fakta">${o.fakta.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></section>` : "";
    const misi = o.misi?.length ? `<section><h2 class="label-ringkas">Misi eksplorasi</h2><ul class="misi-list">${o.misi.map((m) => `<li class="misi-item"><b>${esc(m.tahun ?? "—")}</b><span>${esc(m.nama)}</span><span style="margin-left:auto;color:var(--text-dim2)">${esc(m.badan)}</span></li>`).join("")}</ul></section>` : "";
    const tampil = o.tampilan ? `<section><h2 class="label-ringkas">Tampilan &amp; model</h2><p>${esc(o.tampilan)}</p><p class="catatan">Model 3D di atas adalah gambaran prosedural: tekstur bukan foto, dan ${o.bentuk === "bola" ? "bentuknya dibulatkan" : "bentuknya perkiraan"}.${o.catatanBentuk ? " " + esc(o.catatanBentuk) : ""}</p></section>` : "";
    const ver = o.catatanVerifikasi ? `<section><details class="kat-detail"><summary class="label-ringkas">Catatan data &amp; verifikasi</summary><p class="catatan">${esc(o.catatanVerifikasi)}</p></details></section>` : "";
    const sumber = `<section class="sumber"><h2 class="sumber-h">Sumber</h2><p class="sumber-cat">Angka merujuk pada halaman sumber di bawah dan pada tautan di tiap baris tabel. Data diperiksa pada ${esc(META.tanggalRiset)}; hasil pengamatan dan status misi dapat berubah.</p><ol class="sumber-list">${(o.sumber || []).map((x, k) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${k + 1}. ${esc(x.nama)}</a></li>`).join("")}</ol></section>`;
    const d0 = o.ditemukan;
    const dit = d0 ? `<p class="catatan">Penemuan: ${esc(typeof d0 === "string" ? d0 : [d0.tahun, d0.oleh].filter((x) => x != null).join(" · "))}</p>` : "";

    document.getElementById("app").innerHTML = `
<section class="hero h-hero obj-hero">
  <div class="obj-teks">
    <span class="label-ringkas">${esc(o.tipe)}${esc(indukTxt)}</span>
    <h1 class="nama-besar">${esc(o.nama)}</h1>
    <p class="sub-satu">${esc(o.faktaRingkas)}</p>
    ${dit}
    ${o.kategori === "wilayah" ? `<p class="catatan" id="obj-skema"></p>` : ""}
  </div>
</section>
${tabel}${fakta}${tampil}${misi}${ver}${sumber}
<nav class="nav-bawah">
  <button class="tombol-nav" id="btn-kat">← Katalog</button>
  <div>
    ${prev ? `<button class="tombol-nav" id="btn-prev">← ${esc(prev.nama)}</button>` : ""}
    ${next ? `<button class="tombol-nav" id="btn-next">${esc(next.nama)} →</button>` : ""}
    ${o.induk && o.induk !== "matahari" && NAMA_INDUK[o.induk] ? `<button class="tombol-nav" id="btn-induk">${esc(NAMA_INDUK[o.induk])} →</button>` : ""}
  </div>
</nav>
<div class="progres-bar" id="progres"></div>`;
    this._prev = prev; this._next = next;
  }

  _nav() {
    const b = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    b("btn-kat", () => this.onBack("katalog"));
    b("btn-prev", () => this.onBack("katalog/" + this._prev.id));
    b("btn-next", () => this.onBack("katalog/" + this._next.id));
    b("btn-induk", () => this.onBack(this.o.induk === "pluto" ? "katalog/pluto" : this.o.induk));
  }

  _three() {
    const o = this.o;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070d);
    this.camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 2000);
    this.stars = buildStars();
    this.scene.add(this.stars);
    const sun = new THREE.DirectionalLight(0xfff2d8, 2.2);
    sun.position.set(-15, 25, 15);
    this.scene.add(sun, new THREE.AmbientLight(0xffffff, 0.3));

    this.region = o.kategori === "wilayah";
    if (this.region) {
      this.obj = buildRegion(o);
      this.dist = this.obj.userData.dist;
      this.camera.position.set(0, this.dist * 0.55, this.dist);
      this.camera.lookAt(0, 0, 0);
      const el = document.getElementById("obj-skema");
      if (el) el.textContent = this.obj.userData.label;
      this.scene.add(this.obj);
    } else {
      const geo = buildBodyGeometry(o);
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(o.warnaAksen), roughness: 0.95, metalness: 0 });
      this.mesh = new THREE.Mesh(geo, mat);
      const rel = o.radiiRel || [1, 1, 1];
      this.R = 4.4;
      this.mesh.scale.set(rel[0] * this.R, rel[2] * this.R, rel[1] * this.R); // sumbu terpanjang di X, terpendek di Y
      this.obj = new THREE.Group();
      this.obj.add(this.mesh);
      this.obj.rotation.z = 0.25;
      this.scene.add(this.obj);
      this.dist = 22;
      this.camera.position.set(0, 3, this.dist);
      this.camera.lookAt(0, 0, 0);
      const url = texUrl(o);
      if (url) loadImageTexture(url).then((t) => {
        if (!t || !this.mesh) return;
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        mat.map = t; mat.color.set(0xffffff); mat.needsUpdate = true;
      });
    }
    this._place();
    this._onResize = () => { this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix(); this._place(); };
    window.addEventListener("resize", this._onResize);
    this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix();
  }

  /** Benda di sisi kanan layar (atau atas pada layar sempit) dan ikut tergulung bersama halaman. */
  _place() {
    const aspect = window.innerWidth / window.innerHeight;
    const vh = 2 * this.dist * Math.tan((35 * Math.PI) / 360);
    this._vh = vh;
    this._wide = aspect > 1.05;
    this._bx = this._wide ? 0.5 * vh * aspect * 0.56 : 0;
    this._by0 = this._wide ? 0 : vh * (this.region ? 0.3 : 0.22);
    const s = this._wide ? 0.85 : Math.min(1, aspect * 0.95);
    this._scale = this.region ? 1 : s;
  }

  tick(dt) {
    this.t += dt;
    this.stars.rotation.y += dt * 0.004;
    if (!this.obj) return;
    const sc = window.scrollY / window.innerHeight;
    this.obj.position.set(this._bx * (this.region ? 0.85 : 1), this._by0 + sc * this._vh, 0);
    this.obj.visible = sc < 1.6;
    if (this.region) { this.obj.rotation.y += dt * 0.03; this.obj.scale.setScalar(this._wide ? 0.42 : 0.34); }
    else {
      this.mesh.rotation.y += dt * (this.o.bentuk === "tak-beraturan" ? 0.25 : 0.1);
      this.obj.scale.setScalar(this._scale);
    }
  }

  render() { this.renderer.render(this.scene, this.camera); }

  dispose() {
    window.removeEventListener("resize", this._onResize);
    if (this._stopReveal) this._stopReveal();
    if (this.scene) this.scene.traverse((x) => {
      if (x.geometry) x.geometry.dispose();
      if (x.material) { if (x.material.map) x.material.map.dispose(); x.material.dispose(); }
    });
    document.getElementById("app").innerHTML = "";
  }
}
