import * as THREE from "three";
import { ORBIT_R } from "../core/layout.js";

// Sabuk asteroid antara orbit Mars dan Jupiter.
// Posisi orbit mengikuti hukum Kepler (T = a^1.5 tahun), dengan a = 2,2 - 3,2 SA dipetakan ke
// jari-jari dunia di antara orbit Mars dan Jupiter. Satu tahun Bumi = EARTH_YEAR_SEC detik, seperti planet.
const EARTH_YEAR_SEC = 20;
const R_IN = ORBIT_R[3] + 26;  // Mars + margin
const R_OUT = ORBIT_R[4] - 26; // Jupiter - margin
const A_IN = 2.2;
const A_OUT = 3.2;

function makeRockGeometry() {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const seen = new Map();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const key = v.x.toFixed(3) + "," + v.y.toFixed(3) + "," + v.z.toFixed(3);
    if (!seen.has(key)) seen.set(key, 0.68 + Math.random() * 0.5); // simpul yang sama digeser sama
    v.multiplyScalar(seen.get(key));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export class AsteroidBelt {
  constructor(count = 900) {
    this.count = count;
    const geo = makeRockGeometry();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, flatShading: true });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.frustumCulled = false;

    this.rocks = [];
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      // kerapatan lebih tinggi di tengah sabuk
      const u = (Math.random() + Math.random()) / 2;
      const r = R_IN + u * (R_OUT - R_IN);
      const a = A_IN + ((r - R_IN) / (R_OUT - R_IN)) * (A_OUT - A_IN);
      const periodYears = Math.pow(a, 1.5);
      const size = 0.9 + Math.pow(Math.random(), 3) * 2.6; // kebanyakan kecil, sedikit besar
      this.rocks.push({
        r,
        theta: Math.random() * Math.PI * 2,
        omega: (2 * Math.PI) / (EARTH_YEAR_SEC * periodYears),
        y: (Math.random() - 0.5) * 2 * (6 + (r - R_IN) * 0.03), // inklinasi kecil
        sx: size * (0.8 + Math.random() * 0.5),
        sy: size * (0.6 + Math.random() * 0.5),
        sz: size * (0.8 + Math.random() * 0.5),
        spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(0.6),
        rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
      });
      const tone = 0.32 + Math.random() * 0.38;
      color.setRGB(tone * 1.0, tone * (0.88 + Math.random() * 0.08), tone * (0.75 + Math.random() * 0.1));
      this.mesh.setColorAt(i, color);
    }
    this.mesh.instanceColor.needsUpdate = true;

    this.group = new THREE.Group();
    this.group.add(this.mesh);

    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._write();
  }

  _write() {
    for (let i = 0; i < this.count; i++) {
      const k = this.rocks[i];
      this._p.set(Math.cos(k.theta) * k.r, k.y, Math.sin(k.theta) * k.r);
      this._q.setFromEuler(k.rot);
      this._s.set(k.sx, k.sy, k.sz);
      this._m.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  tick(dt, timeScale = 1) {
    const d = (Number.isFinite(dt) ? dt : 0) * (Number.isFinite(timeScale) ? timeScale : 1);
    if (d === 0) return;
    for (const k of this.rocks) {
      k.theta += k.omega * d;
      k.rot.x += k.spin.x * d;
      k.rot.y += k.spin.y * d;
      k.rot.z += k.spin.z * d;
    }
    this._write();
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}

// Meteor jatuh: goresan singkat yang melintas di latar secara acak dan jarang.
export class ShootingStars {
  constructor(camera, pool = 3) {
    this.camera = camera;
    this.group = new THREE.Group();
    this.items = [];
    for (let i = 0; i < pool; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
      const mat = new THREE.LineBasicMaterial({ color: 0xece6da, transparent: true, opacity: 0, depthWrite: false });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      this.group.add(line);
      this.items.push({ line, life: 0, dur: 1, from: new THREE.Vector3(), dir: new THREE.Vector3(), len: 0 });
    }
    this.wait = 2 + Math.random() * 3;
  }

  _spawn(it) {
    const cam = this.camera;
    const w = cam.right - cam.left;
    const h = cam.top - cam.bottom;
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    const back = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 2).multiplyScalar(-1);
    // mulai dari sisi atas atau kanan layar, bergerak ke kiri-bawah
    const sx = (Math.random() * 0.8 + 0.1) * w - w / 2;
    const sy = h / 2 * (0.3 + Math.random() * 0.7);
    it.from.set(0, 0, 0).addScaledVector(right, sx).addScaledVector(up, sy).addScaledVector(back, 1800);
    const ang = Math.PI * (1.08 + Math.random() * 0.12); // sekitar 200° (kiri-bawah)
    it.dir.set(0, 0, 0).addScaledVector(right, Math.cos(ang)).addScaledVector(up, Math.sin(ang)).normalize();
    it.len = 90 + Math.random() * 90;
    it.dur = 0.7 + Math.random() * 0.5;
    it.life = it.dur;
    it.travel = 420 + Math.random() * 260;
  }

  tick(dt) {
    this.wait -= dt;
    if (this.wait <= 0) {
      const free = this.items.find((x) => x.life <= 0);
      if (free) this._spawn(free);
      this.wait = 3.5 + Math.random() * 6; // jarang: sekali tiap beberapa detik
    }
    for (const it of this.items) {
      if (it.life <= 0) {
        it.line.material.opacity = 0;
        continue;
      }
      it.life -= dt;
      const p = 1 - Math.max(it.life, 0) / it.dur; // 0..1
      const head = new THREE.Vector3().copy(it.from).addScaledVector(it.dir, it.travel * p);
      const tail = new THREE.Vector3().copy(head).addScaledVector(it.dir, -it.len * Math.min(1, p * 3));
      const a = it.line.geometry.attributes.position;
      a.setXYZ(0, tail.x, tail.y, tail.z);
      a.setXYZ(1, head.x, head.y, head.z);
      a.needsUpdate = true;
      it.line.material.opacity = 0.75 * Math.sin(Math.PI * p);
    }
  }

  dispose() {
    this.items.forEach((it) => {
      it.line.geometry.dispose();
      it.line.material.dispose();
    });
  }
}
