import * as THREE from "three";
import { SUN_R, CORONA_R, CORONA_COLOR, CORONA_ALPHA } from "../core/layout.js";

const SUN_VERTEX = `
varying vec2 vUv;
varying vec3 vNormal;
void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal); // ruang pandang, supaya tepi (limb) selalu menghadap kamera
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
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// value noise yang mulus (bukan white noise per piksel), jadi tidak menimbulkan pola moire
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = p * 2.0 + vec2(17.0, 9.0);
    a *= 0.5;
  }
  return v;
}

void main() {
  float mu = clamp(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0, 1.0); // 1 = tengah piringan, 0 = tepi
  vec3 col;
  if (uHasMap > 0.5) {
    // dua lapis granulasi bergeser pelan, dicampur: permukaan tampak mendidih
    vec3 t1 = texture2D(uMap, vUv + vec2(uTime * 0.0021, 0.0)).rgb;
    vec3 t2 = texture2D(uMap, vUv * vec2(1.7, 1.7) + vec2(-uTime * 0.0013, uTime * 0.0007)).rgb;
    col = mix(t1, t2, 0.35);
    col *= 1.0 + (fbm(vUv * 6.0 + uTime * 0.03) - 0.5) * uGrain;
  } else {
    float grain = fbm(vUv * 3.0 + vec2(uTime * 0.04, uTime * 0.025)) * uGrain;
    col = vec3(1.0, 0.45, 0.05) * uColor.rgb + grain * 0.5;
  }
  col *= mix(0.55, 1.0, pow(mu, 0.45)); // pelemahan tepi (limb darkening)
  col = pow(col, vec3(0.9));
  col += pow(1.0 - mu, 4.0) * uGlow * 0.6;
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
