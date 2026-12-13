import * as THREE from "three";

const loader = new THREE.TextureLoader();
const cache = new Map();

export function fbm(x, y, octaves = 6, lacunarity = 2.0, gain = 0.5) {
  let v = 0;
  let amp = 1;
  let freq = 1;
  for (let o = 0; o < octaves; o++) {
    v += amp * noise(x * freq, y * freq);
    amp *= gain;
    freq *= lacunarity;
  }
  return v;
}

function noise(x, y) {
  const X = Math.floor(x) & 255;
  const Y = Math.floor(y) & 255;
  x -= Math.floor(x);
  y -= Math.floor(y);
  const u = fade(x);
  const v = fade(y);
  const p = PERM;
  const aa = p[p[X] + Y];
  const ab = p[p[X] + Y + 1];
  const ba = p[p[X + 1] + Y];
  const bb = p[p[X + 1] + Y + 1];
  return lerp(
    lerp(grad(aa, x, y), grad(ba, x - 1, y), u),
    lerp(grad(ab, x, y - 1), grad(bb, x - 1, y - 1), u),
    v
  );
}

function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
function lerp(a, b, t) { return a + t * (b - a); }
function grad(h, x, y) {
  const g = h & 7;
  return (g === 0 ? x + y : g === 1 ? -x + y : g === 2 ? x - y : g === 3 ? -x - y : g === 4 ? x : g === 5 ? -x : g === 6 ? y : -y);
}
const PERM = (() => {
  const p = new Uint8Array(512);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 256; i++) p[256 + i] = p[i];
  return p;
})();

function procedural(kind, colorA, colorB, size = 512) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const ca = new THREE.Color(colorA);
  const cb = new THREE.Color(colorB);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = (fbm(x / 64, y / 64) + 1) / 2;
      const i = (y * size + x) * 4;
      d[i] = Math.round(ca.r * 255 * (1 - n) + cb.r * 255 * n);
      d[i + 1] = Math.round(ca.g * 255 * (1 - n) + cb.g * 255 * n);
      d[i + 2] = Math.round(ca.b * 255 * (1 - n) + cb.b * 255 * n);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
}

const PROC = {
  sun: { map: ["#1a0d00", "#ff8c1a"] },
  mercury: { map: ["#7a7a70", "#9a9a8a"] },
  venus: { map: ["#d9a05b", "#e8b97c"] },
  earth: { map: ["#1f4e79", "#5aa06e"] },
  mars: { map: ["#9c4a25", "#c16a3f"] },
  jupiter: { map: ["#d8ca9b", "#b8a066"] },
  saturnus: { map: ["#d2b48c", "#b89050"] },
  uranus: { map: ["#bbe1e4", "#9fc5cb"] },
  neptunus: { map: ["#3a5a8a", "#5a7aa0"] },
  stars: { map: ["#06080c", "#ffffff"] },
};
PROC.matahari = PROC.sun;
PROC.merkurius = PROC.mercury;
PROC.bumi = PROC.earth;

export async function loadTexture(url, kind) {
  if (cache.has(url)) return cache.get(url);
  const load = () =>
    new Promise((res, rej) =>
      loader.load(url, (t) => { cache.set(url, t); res(t); }, undefined, rej)
    );
  try {
    return await load();
  } catch (_) {
    const p = PROC[kind] || PROC.earth;
    const t = procedural(kind, p.map[0], p.map[1]);
    cache.set(url, t);
    return t;
  }
}

// Muat tekstur apa adanya; kembalikan null jika file tidak ada (tanpa tekstur prosedural pengganti).
export function loadImageTexture(url) {
  return new Promise((res) => loader.load(url, (t) => res(t), undefined, () => res(null)));
}
