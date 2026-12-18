import * as THREE from "three";
import { OBJEK, KATEGORI, NAMA_INDUK, META, esc, texUrl, revealSections, buildStars } from "./katalog/shared.js";

const PLANET_NAMA = { matahari: "Matahari", merkurius: "Merkurius", venus: "Venus", bumi: "Bumi", mars: "Mars", jupiter: "Jupiter", saturnus: "Saturnus", uranus: "Uranus", neptunus: "Neptunus" };

function thumb(o) {
  const t = texUrl(o);
  if (t) return `<span class="kat-thumb" style="background-image:url('${t}');--aksen:${o.warnaAksen}"></span>`;
  return `<span class="kat-thumb kat-thumb-wilayah" style="--aksen:${o.warnaAksen}"></span>`;
}

function kartu(o) {
  const induk = o.kategori === "wilayah" ? "" : ` · ${NAMA_INDUK[o.induk] || o.induk}`;
  return `
<a class="kat-kartu" href="#/katalog/${o.id}" data-id="${o.id}">
  ${thumb(o)}
  <span class="kat-teks">
    <span class="kat-nama">${esc(o.nama)}</span>
    <span class="kat-tipe">${esc(o.tipe)}${esc(induk)}</span>
    <span class="kat-tip">${esc(o.tooltip)}</span>
  </span>
</a>`;
}

export class KatalogPage {
  constructor({ onBack, scene3d }) {
    this.onBack = onBack;
    this.renderer = scene3d.renderer;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070d);
    this.stars = buildStars();
    this.scene.add(this.stars);
    this.camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 1000);
    this._onResize = () => { this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix(); };
    window.addEventListener("resize", this._onResize);
    this._stop = null;
    const planetChips = Object.entries(PLANET_NAMA)
      .map(([id, n]) => `<a class="kat-chip" href="#/${id}">${n}</a>`).join("");
    const groups = KATEGORI.map((k) => {
      const items = OBJEK.filter((o) => o.kategori === k.id);
      if (!items.length) return "";
      return `
<section class="kat-grup" data-kat="${k.id}">
  <h2 class="label-ringkas">${k.nama} · ${items.length}</h2>
  <p class="catatan">${k.ket}</p>
  <div class="kat-grid">${items.map(kartu).join("")}</div>
</section>`;
    }).join("");

    document.getElementById("app").innerHTML = `
<section class="hero h-hero">
  <span class="label-ringkas">Katalog · ${OBJEK.length} objek tambahan</span>
  <h1 class="nama-besar">Isi Tata Surya</h1>
  <p class="sub-satu">Selain Matahari dan delapan planet, tata surya punya planet kerdil, ratusan bulan, jutaan asteroid, dan komet. Pilih satu objek untuk melihat modelnya dan data dari sumber resmi.</p>
  <div class="kat-chips" aria-label="Matahari dan planet utama">${planetChips}</div>
</section>
${groups}
<section>
  <h2 class="label-ringkas">Tentang data</h2>
  <p class="catatan">${esc(META.catatan)}</p>
  <p class="catatan">Model 3D dan teksturnya dibuat secara prosedural: warna dan pola hanya menggambarkan ciri umum, bukan foto atau peta resmi. Bentuk benda tak beraturan juga perkiraan.</p>
</section>
<nav class="nav-bawah">
  <button class="tombol-nav" id="btn-back">← Tata Surya</button>
</nav>
<div class="progres-bar" id="progres"></div>`;
    document.getElementById("btn-back").onclick = () => this.onBack();
    this._stop = revealSections();
    document.querySelectorAll("#app section").forEach((s) => s.classList.add("lihat"));
  }
  tick(dt) { this.stars.rotation.y += dt * 0.004; }
  render() { this.renderer.render(this.scene, this.camera); }
  dispose() {
    if (this._stop) this._stop();
    window.removeEventListener("resize", this._onResize);
    this.stars.geometry.dispose();
    this.stars.material.dispose();
    document.getElementById("app").innerHTML = "";
  }
}
