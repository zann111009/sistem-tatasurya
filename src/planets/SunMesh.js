import * as THREE from "three";
import { SUN_R, CORONA_R, CORONA_COLOR, CORONA_ALPHA } from "../core/layout.js";

const SUN_VERTEX = `
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vUv = uv;
  vNormal = normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SUN_FRAG = `
uniform sampler2D uMap;
uniform float uTime;
uniform float uGrain;
uniform float uGlow;
uniform vec3 uColor;
uniform float uHasMap;
varying vec2 vUv;
varying vec3 vNormal;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx * 0.1031));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * hash(p);
    p = rot * p * 2.0;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec4 tex = uHasMap > 0.5 ? texture2D(uMap, vUv) : vec4(1.0, 0.45, 0.05, 1.0);
  vec2 q = vUv * 3.0 + vec2(uTime * 0.04, uTime * 0.025);
  float grain = fbm(q) * uGrain;
  vec3 col = tex.rgb * uColor.rgb + grain * 0.5;
  col = pow(col, vec3(0.9));
  float rim = 1.0 - dot(normalize(vNormal), normalize(vec3(0,0,1)));
  col += pow(rim, 4.0) * uGlow * 0.6;
  gl_FragColor = vec4(col, 1.0);
}
`;

function makeCoronaTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  const c = new THREE.Color(CORONA_COLOR);
  grad.addColorStop(0, `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${CORONA_ALPHA})`);
  grad.addColorStop(1, `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class SunMesh {
  constructor() {
    this.group = new THREE.Group();
    const geo = new THREE.SphereGeometry(SUN_R, 64, 64);
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: null },
        uColor: { value: new THREE.Color(0xffb84a) },
        uTime: { value: 0 },
        uGrain: { value: 0.18 },
        uGlow: { value: 0.35 },
        uHasMap: { value: 0 },
      },
      vertexShader: SUN_VERTEX,
      fragmentShader: SUN_FRAG,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.group.add(this.mesh);

    // korona: sprite radial gradient additive
    const coronaTex = makeCoronaTexture();
    const coronaMat = new THREE.SpriteMaterial({
      map: coronaTex,
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.corona = new THREE.Sprite(coronaMat);
    this.corona.scale.set(CORONA_R * 2, CORONA_R * 2, 1);
    this.group.add(this.corona);
  }

  setTexture(map) {
    if (map) {
      map.colorSpace = THREE.SRGBColorSpace;
      this.material.uniforms.uMap.value = map;
      this.material.uniforms.uHasMap.value = 1;
      this.material.needsUpdate = true;
    }
  }

  tick(dt) {
    this.material.uniforms.uTime.value += dt;
    this.mesh.rotation.y += dt * 0.02;
  }

  dispose() {
    this.group.traverse((c) => {
      if (c.geometry) c.geometry.dispose();
      if (c.material) {
        const m = c.material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m.dispose();
      }
    });
  }
}
