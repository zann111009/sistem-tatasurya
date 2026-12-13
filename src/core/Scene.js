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
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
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

    window.addEventListener("resize", () => this.onResize());
  }

  onResize() {
    frameCamera(this.camera);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  setSize(w, h) {
    frameCamera(this.camera);
    this.renderer.setSize(w, h);
    this.canvas.width = w;
    this.canvas.height = h;
  }

  buildStars() {
    const count = 1200;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = 2500 + Math.random() * 1500;
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);
      const m = Math.random();
      const bright = m < 0.05 ? 1 : m < 0.15 ? 0.8 : 0.55;
      col[i * 3] = bright;
      col[i * 3 + 1] = bright;
      col[i * 3 + 2] = bright;
      size[i] = m < 0.05 ? 1.6 : m < 0.15 ? 1.2 : 1.0;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 1,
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

  onResize() {
    this._updateCamera();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  setSize(w, h) {
    this._updateCamera();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.canvas.width = w;
    this.canvas.height = h;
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
    window.removeEventListener("resize", () => this.onResize());
  }
}
