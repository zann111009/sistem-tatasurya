import * as THREE from "three";
import katalog from "../../data/katalog.json";

export const OBJEK = katalog.objek;
export const META = katalog.meta;
export const byId = (id) => OBJEK.find((o) => o.id === id);

export const KATEGORI = [
  { id: "planet-kerdil", nama: "Planet kerdil", ket: "Bulat karena gravitasinya sendiri, tetapi belum membersihkan jalur orbitnya." },
  { id: "bulan", nama: "Bulan (satelit alami)", ket: "Benda yang mengorbit planet atau planet kerdil." },
  { id: "asteroid", nama: "Asteroid", ket: "Sisa batuan pembentukan tata surya." },
  { id: "komet", nama: "Komet", ket: "Benda es yang menyemburkan gas dan debu saat mendekati Matahari." },
  { id: "wilayah", nama: "Wilayah tata surya", ket: "Sabuk dan awan tempat jutaan benda kecil berada." },
];

export const NAMA_INDUK = {
  matahari: "Matahari", merkurius: "Merkurius", venus: "Venus", bumi: "Bumi", mars: "Mars",
  jupiter: "Jupiter", saturnus: "Saturnus", uranus: "Uranus", neptunus: "Neptunus", pluto: "Pluto",
};

const FMT = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 4 });
export function fmt(v) {
  return typeof v === "number" ? FMT.format(v) : String(v);
}
export function esc(s) {
  return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
export const texUrl = (o) => (o.tekstur ? import.meta.env.BASE_URL + "assets/textures/" + o.tekstur : null);

/** Munculkan <section> saat masuk layar (CSS .lihat), sama seperti halaman planet. */
export function revealSections(root = document) {
  const secs = root.querySelectorAll("section");
  if (!("IntersectionObserver" in window)) { secs.forEach((s) => s.classList.add("lihat")); return () => {}; }
  const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add("lihat")), { threshold: 0.05 });
  secs.forEach((s) => io.observe(s));
  return () => io.disconnect();
}

/** Latar bintang sederhana untuk halaman tanpa objek 3D (daftar Katalog). */
export function buildStars(count = 2500) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 80 + Math.random() * 400, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
    pos[i * 3 + 2] = r * Math.cos(ph);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.4, color: 0xdde6ff, sizeAttenuation: false, transparent: true, opacity: 0.75, depthWrite: false }));
}
