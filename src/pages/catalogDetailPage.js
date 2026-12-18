import * as THREE from "three";
import catalogData from "../data/catalog.json";
import planetsData from "../data/planets.json";
import { renderSources } from "../data/sources.js";

const FMT = new Intl.NumberFormat("id-ID");
function n(v) {
  return v == null ? "—" : typeof v === "number" ? FMT.format(v) : v;
}

export class CatalogDetailPage {
  constructor({ id, onBackCatalog, onGoToHome, onSelectObject }) {
    this.id = id;
    this.onBackCatalog = onBackCatalog;
    this.onGoToHome = onGoToHome;
    this.onSelectObject = onSelectObject;
    this.itemData = catalogData.items.find((it) => it.id === id);
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.mesh = null;
    this.ringMesh = null;
    this._rafId = null;
    this._isDragging = false;
    this._previousMousePosition = { x: 0, y: 0 };
    this._renderHTML();
    this._build3DScene();
    this._bindEvents();
  }

  _renderHTML() {
    if (!this.itemData) {
      document.getElementById("app").innerHTML = `
        <section style="padding: 4rem 1rem; text-align: center;">
          <h2>Objek tidak ditemukan</h2>
          <p>Objek dengan ID "${this.id}" tidak ada dalam katalog.</p>
          <button class="tombol-nav" id="btn-err-back">← Kembali ke Katalog</button>
        </section>
      `;
      return;
    }

    const src = this.itemData;
    const items = catalogData.items;
    const currentIndex = items.findIndex((it) => it.id === this.id);
    const prevItem = items[currentIndex - 1];
    const nextItem = items[currentIndex + 1];

    let parentNavHtml = "";
    if (src.indukId) {
      const parentName = src.indukId.charAt(0).toUpperCase() + src.indukId.slice(1);
      parentNavHtml = `<a href="#/${src.indukId}" style="display: inline-flex; align-items: center; gap: 6px; font-size: 0.85rem; color: var(--accent); background: var(--panel-2); padding: 4px 12px; border-radius: 4px; border: 1px solid var(--border);">🪐 Halaman Utama ${parentName} →</a>`;
    }

    // Table data fisik
    let rowsHtml = "";
    if (src.data && src.data.length > 0) {
      rowsHtml = src.data.map((d) => `
        <tr>
          <th>${d.label}</th>
          <td><span class="nilai">${n(d.nilai)}</span> <span class="satuan">${d.satuan || ""}</span></td>
          <td class="sumber"><a href="${d.sumber?.url || '#'}" target="_blank" rel="noopener">${d.sumber?.nama || "sumber"}</a></td>
        </tr>
      `).join("");
    }

    // Struktur
    let strukturHtml = "";
    if (src.struktur && src.struktur.length > 0) {
      strukturHtml = src.struktur.map((s) => `
        <li class="struktur-item">
          <div class="kedalaman">${s.kedalaman}</div>
          <div class="nama">${s.nama}</div>
          <div class="catatan">${s.catatan}</div>
        </li>
      `).join("");
    }

    // Misi
    let misiHtml = "";
    if (src.misi && src.misi.length > 0) {
      misiHtml = src.misi.map((m) => `
        <li class="misi-item" style="display: flex; flex-direction: column; gap: 4px; padding: 0.75rem 0; border-bottom: 1px solid rgba(255,255,255,0.05);">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <b style="color: var(--accent);">${m.nama} (${m.tahun})</b>
            <span style="font-size: 0.8rem; color: var(--text-dim2);">${m.badan}</span>
          </div>
          ${m.catatan ? `<div style="font-size: 0.88rem; color: var(--text-dim);">${m.catatan}</div>` : ""}
        </li>
      `).join("");
    }

    const sourcesHtml = renderSources(catalogData.meta.sumber);

    const html = `
<nav class="nav-bawah" style="position: sticky; top: 0; z-index: 100; backdrop-filter: blur(12px); background: rgba(5,7,13,0.85); border-bottom: 1px solid var(--border);">
  <button class="tombol-nav" id="btn-det-back">← Katalog</button>
  <button class="tombol-nav" id="btn-det-home">Beranda</button>
  <div>
    ${parentNavHtml}
  </div>
</nav>

<section class="hero h-hero" style="min-height: auto; padding-top: 2rem; padding-bottom: 2rem;">
  <div style="display: flex; flex-direction: column; align-items: center; text-align: center; gap: 1rem;">
    <div class="canvas-wrap" id="detail-canvas-wrap" style="width: 100%; max-width: 500px; height: 320px; border: 1px solid var(--border); border-radius: 6px; background: #030408; position: relative; cursor: grab;">
      <div style="position: absolute; bottom: 8px; right: 12px; font-size: 0.75rem; color: var(--text-dim2); pointer-events: none; background: rgba(0,0,0,0.5); padding: 2px 8px; border-radius: 4px;">
        💡 Geser kursor / layar untuk memutar 3D
      </div>
    </div>

    <div>
      <span class="label-ringkas" style="display: inline-block; padding: 2px 10px; background: var(--accent-soft); color: var(--accent); border-radius: 3px; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.5rem;">
        ${src.tipe}
      </span>
      <h1 class="nama-besar">${src.nama}</h1>
      <p class="sub-satu" style="max-width: 54ch; margin: 0.75rem auto 0 auto;">${src.faktaRingkas}</p>
    </div>
  </div>
</section>

${rowsHtml ? `
<section>
  <h2 class="label-ringkas">Lembar Data Fisik</h2>
  <table class="tabel-data">
    <thead>
      <tr><th>Parameter</th><th>Nilai</th><th>Sumber</th></tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
</section>` : ""}

${strukturHtml ? `
<section>
  <h2 class="label-ringkas">Struktur &amp; Geologi</h2>
  <ul class="struktur-list">${strukturHtml}</ul>
</section>` : ""}

${misiHtml ? `
<section>
  <h2 class="label-ringkas">Misi Eksplorasi Utama</h2>
  <ul class="misi-list" style="list-style: none; padding: 0;">${misiHtml}</ul>
</section>` : ""}

${sourcesHtml}

<nav class="nav-bawah" style="margin-top: 2rem;">
  ${prevItem ? `<button class="tombol-nav" id="btn-prev-item">← ${prevItem.nama}</button>` : "<div></div>"}
  ${nextItem ? `<button class="tombol-nav" id="btn-next-item">${nextItem.nama} →</button>` : "<div></div>"}
</nav>
`;

    document.getElementById("app").innerHTML = html;
  }

  _build3DScene() {
    if (!this.itemData) return;
    const container = document.getElementById("detail-canvas-wrap");
    if (!container) return;

    const width = container.clientWidth || 500;
    const height = container.clientHeight || 320;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030408);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    this.camera.position.set(0, 0, 10);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    // Lights
    const dirLight = new THREE.DirectionalLight(0xffffff, 2.2);
    dirLight.position.set(5, 5, 5);
    this.scene.add(dirLight);

    const backLight = new THREE.DirectionalLight(0x406080, 0.6);
    backLight.position.set(-5, -3, -5);
    this.scene.add(backLight);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
    this.scene.add(ambientLight);

    // Stars background
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(300 * 3);
    for (let i = 0; i < 300 * 3; i += 3) {
      starPos[i] = (Math.random() - 0.5) * 40;
      starPos[i + 1] = (Math.random() - 0.5) * 40;
      starPos[i + 2] = (Math.random() - 0.5) * 40;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0x8899bb, size: 0.1, transparent: true, opacity: 0.7 });
    const stars = new THREE.Points(starGeo, starMat);
    this.scene.add(stars);

    // Generate procedural texture for 3D sphere
    const texture = this._generateTexture(this.itemData);

    // Geometry based on shape type
    let geom;
    const accentHex = parseInt(this.itemData.warnaAksen ? this.itemData.warnaAksen.replace("#", "0x") : "0x999999", 16);

    if (this.id === "haumea") {
      geom = new THREE.SphereGeometry(2.8, 48, 48);
      geom.scale(1.5, 1.0, 0.7); // Ellipsoid shape
    } else if (this.id === "phobos" || this.id === "deimos" || this.id === "bennu" || this.id === "comet67p") {
      geom = new THREE.IcosahedronGeometry(2.5, 3);
      // Displace vertices for irregular asteroid / comet look
      const pos = geom.attributes.position;
      const vec = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        vec.fromBufferAttribute(pos, i);
        const noise = Math.sin(vec.x * 2) * Math.cos(vec.y * 2) * Math.sin(vec.z * 2) * 0.35;
        vec.multiplyScalar(1 + noise);
        pos.setXYZ(i, vec.x, vec.y, vec.z);
      }
      geom.computeVertexNormals();
    } else if (this.itemData.kategori === "wilayah") {
      // Ring particle cloud for asteroid belt, kuiper belt, oort cloud
      geom = new THREE.TorusGeometry(3.2, 0.8, 16, 100);
    } else {
      geom = new THREE.SphereGeometry(2.8, 48, 48);
    }

    const mat = new THREE.MeshStandardMaterial({
      map: texture,
      color: 0xffffff,
      roughness: 0.8,
      metalness: 0.1
    });

    this.mesh = new THREE.Mesh(geom, mat);
    this.scene.add(this.mesh);

    // Add ring for Haumea or Charon if applicable
    if (this.id === "haumea") {
      const ringGeo = new THREE.RingGeometry(4.2, 4.6, 64);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xc2bebd, side: THREE.DoubleSide, transparent: true, opacity: 0.6 });
      this.ringMesh = new THREE.Mesh(ringGeo, ringMat);
      this.ringMesh.rotation.x = Math.PI / 2;
      this.scene.add(this.ringMesh);
    }

    // Animation loop
    const animate = () => {
      this._rafId = requestAnimationFrame(animate);
      if (this.mesh && !this._isDragging) {
        this.mesh.rotation.y += 0.005;
      }
      if (this.ringMesh && !this._isDragging) {
        this.ringMesh.rotation.z += 0.003;
      }
      if (this.renderer && this.scene && this.camera) {
        this.renderer.render(this.scene, this.camera);
      }
    };
    animate();

    // Mouse drag interaction
    const dom = this.renderer.domElement;
    dom.addEventListener("mousedown", (e) => {
      this._isDragging = true;
      this._previousMousePosition = { x: e.clientX, y: e.clientY };
      dom.style.cursor = "grabbing";
    });
    window.addEventListener("mouseup", () => {
      this._isDragging = false;
      if (dom) dom.style.cursor = "grab";
    });
    dom.addEventListener("mousemove", (e) => {
      if (!this._isDragging || !this.mesh) return;
      const deltaX = e.clientX - this._previousMousePosition.x;
      const deltaY = e.clientY - this._previousMousePosition.y;
      this.mesh.rotation.y += deltaX * 0.01;
      this.mesh.rotation.x += deltaY * 0.01;
      this._previousMousePosition = { x: e.clientX, y: e.clientY };
    });
    // Touch support
    dom.addEventListener("touchstart", (e) => {
      if (e.touches.length === 1) {
        this._isDragging = true;
        this._previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    });
    window.addEventListener("touchend", () => { this._isDragging = false; });
    dom.addEventListener("touchmove", (e) => {
      if (!this._isDragging || !this.mesh || e.touches.length !== 1) return;
      const deltaX = e.touches[0].clientX - this._previousMousePosition.x;
      const deltaY = e.touches[0].clientY - this._previousMousePosition.y;
      this.mesh.rotation.y += deltaX * 0.01;
      this.mesh.rotation.x += deltaY * 0.01;
      this._previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    });
  }

  _generateTexture(item) {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    const baseColor = item.warnaAksen || "#999999";
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, size, size);

    // Add noise, craters, and bands depending on type
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;

    const rgb = new THREE.Color(baseColor);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const noise = (Math.sin(x / 12) * Math.cos(y / 12) + Math.sin(x / 4) * Math.sin(y / 8)) * 30;
        data[i] = Math.min(255, Math.max(0, Math.round(rgb.r * 255 + noise)));
        data[i + 1] = Math.min(255, Math.max(0, Math.round(rgb.g * 255 + noise)));
        data[i + 2] = Math.min(255, Math.max(0, Math.round(rgb.b * 255 + noise)));
      }
    }
    ctx.putImageData(imgData, 0, 0);

    // Draw crater overlays for rocky/cratered moons & dwarf planets
    if (item.id === "bulan" || item.id === "ceres" || item.id === "callisto" || item.id === "mimas" || item.id === "phobos" || item.id === "vesta") {
      ctx.fillStyle = "rgba(0,0,0,0.15)";
      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.lineWidth = 2;
      for (let c = 0; c < 24; c++) {
        const cx = (Math.sin(c * 17) * 0.5 + 0.5) * size;
        const cy = (Math.cos(c * 23) * 0.5 + 0.5) * size;
        const cr = 8 + (Math.sin(c * 3) * 0.5 + 0.5) * 35;
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (item.id === "io") {
      // Yellow/orange volcanic spots
      for (let v = 0; v < 18; v++) {
        const vx = (Math.sin(v * 19) * 0.5 + 0.5) * size;
        const vy = (Math.cos(v * 31) * 0.5 + 0.5) * size;
        const vr = 10 + Math.random() * 20;
        ctx.fillStyle = v % 2 === 0 ? "rgba(200, 30, 0, 0.6)" : "rgba(40, 30, 10, 0.8)";
        ctx.beginPath();
        ctx.arc(vx, vy, vr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (item.id === "europa" || item.id === "enceladus") {
      // Ice cracks (lineae)
      ctx.strokeStyle = item.id === "europa" ? "rgba(180, 50, 30, 0.6)" : "rgba(100, 160, 220, 0.5)";
      ctx.lineWidth = 3;
      for (let l = 0; l < 12; l++) {
        ctx.beginPath();
        ctx.moveTo(Math.random() * size, Math.random() * size);
        ctx.lineTo(Math.random() * size, Math.random() * size);
        ctx.stroke();
      }
    } else if (item.id === "pluto") {
      // Heart-shaped bright region (Sputnik Planitia)
      ctx.fillStyle = "rgba(255, 240, 220, 0.5)";
      ctx.beginPath();
      ctx.arc(size * 0.45, size * 0.5, 80, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  _bindEvents() {
    const btnBackCat = document.getElementById("btn-det-back");
    if (btnBackCat) btnBackCat.addEventListener("click", () => this.onBackCatalog());

    const btnErrBack = document.getElementById("btn-err-back");
    if (btnErrBack) btnErrBack.addEventListener("click", () => this.onBackCatalog());

    const btnHome = document.getElementById("btn-det-home");
    if (btnHome) btnHome.addEventListener("click", () => this.onGoToHome());

    const btnPrev = document.getElementById("btn-prev-item");
    if (btnPrev && this.onSelectObject) {
      const items = catalogData.items;
      const idx = items.findIndex((it) => it.id === this.id);
      if (idx > 0) btnPrev.addEventListener("click", () => this.onSelectObject(items[idx - 1].id));
    }

    const btnNext = document.getElementById("btn-next-item");
    if (btnNext && this.onSelectObject) {
      const items = catalogData.items;
      const idx = items.findIndex((it) => it.id === this.id);
      if (idx >= 0 && idx < items.length - 1) btnNext.addEventListener("click", () => this.onSelectObject(items[idx + 1].id));
    }
  }

  dispose() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    }
  }
}
