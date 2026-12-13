import * as THREE from "three";
import {
  CAMERA_DIST,
  CAMERA_NEAR,
  CAMERA_FAR,
  DESIGN_W,
  DESIGN_H,
  TILT_DEG,
} from "./layout.js";

const isMobile = () => /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

export function frameCamera(camera) {
  const s = Math.max(DESIGN_W / window.innerWidth, DESIGN_H / window.innerHeight);
  const left = -window.innerWidth * s / 2;
  const right = window.innerWidth * s / 2;
  const top = window.innerHeight * s / 2;
  const bottom = -window.innerHeight * s / 2;
  
  if (!camera) return;
  
  camera.left = left;
  camera.right = right;
  camera.top = top;
  camera.bottom = bottom;
  camera.near = CAMERA_NEAR;
  camera.far = CAMERA_FAR;
  
  const tilt = (TILT_DEG * Math.PI) / 180;
  camera.position.set(0, CAMERA_DIST * Math.sin(tilt), CAMERA_DIST * Math.cos(tilt));
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  
  console.log("[home] camera", {
    position: camera.position.toArray().map(v => Math.round(v)),
    left: Math.round(left), right: Math.round(right),
    top: Math.round(top), bottom: Math.round(bottom)
  });
}

export class Scene3D {
  constructor({ canvas }) {
    this.canvas = canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile() ? 1.5 : 2);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.canvas.style.display = "block";
    this.renderer.setAnimationLoop(null);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070d);

    this.camera = new THREE.OrthographicCamera(0, 0, 0, 0, CAMERA_NEAR, CAMERA_FAR);
    frameCamera(this.camera);

    // Cahaya: PointLight di Matahari + AmbientLight
    this.sunLight = new THREE.PointLight(0xfff2d8, 3, 0, 0);
    this.sunLight.position.set(0, 0, 0);
    this.sunLight.decay = 0;
    this.scene.add(this.sunLight);
    this.scene.add(new THREE.AmbientLight(0x223355, 0.35));

    this.stars = this.buildStars();
    this.scene.add(this.stars);

    this.pageObjects = [];

    this._onResize = () => this.onResize();
    window.addEventListener("resize", this._onResize);
  }

  onResize() {
    frameCamera(this.camera);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  setSize(w, h) {
    frameCamera(this.camera);
    this.renderer.setSize(w, h);
  }

  buildStars() {
    const count = 700;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    // Bintang disebar pada bidang tegak lurus arah pandang kamera, di belakang tata surya,
    // sehingga tersebar merata di layar (bukan menumpuk di tengah).
    const t = (TILT_DEG * Math.PI) / 180;
    const right = new THREE.Vector3(1, 0, 0);
    const up = new THREE.Vector3(0, Math.cos(t), -Math.sin(t));
    const back = new THREE.Vector3(0, -Math.sin(t), -Math.cos(t));
    const p = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 3200;
      const y = (Math.random() - 0.5) * 2000;
      const d = 1500 + Math.random() * 500;
      p.set(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(back, d);
      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.y;
      pos[i * 3 + 2] = p.z;
      const m = Math.random();
      const bright = m < 0.05 ? 1 : m < 0.15 ? 0.8 : 0.5;
      col[i * 3] = bright;
      col[i * 3 + 1] = bright;
      col[i * 3 + 2] = bright;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 1.4,
      vertexColors: true,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    return new THREE.Points(geo, mat);
  }

  addPage(obj) {
    this.scene.add(obj);
    this.pageObjects.push(obj);
    return obj;
  }

  clearPage() {
    while (this.pageObjects.length) {
      const obj = this.pageObjects.pop();
      this.scene.remove(obj);
      this.disposeObject(obj);
    }
  }

  resetShared() {
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x05070d, 1);
    this.camera.updateProjectionMatrix();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  tickPageObjects(dt) {
    for (const o of this.pageObjects) {
      if (o.tick) o.tick(dt);
    }
  }

  disposeObject(obj) {
    obj.traverse((c) => {
      if (c.geometry) c.geometry.dispose();
      if (c.material) {
        const m = c.material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m.dispose();
      }
    });
  }

  dispose() {
    this.clearPage();
    this.scene.remove(this.stars);
    this.stars.geometry.dispose();
    this.stars.material.dispose();
    this.renderer.dispose();
    window.removeEventListener("resize", this._onResize);
  }
}
