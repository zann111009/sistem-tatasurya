import * as THREE from "three";
import {
  BASE_COLORS,
  SATURN_RING,
  EARTH_YEAR_SEC,
  getPlanetRadius,
  getOrbitRadius,
  getAngle0,
  getPeriodDays,
} from "../core/layout.js";

const ATMOS_VERTEX = `
varying vec3 vNormal;
varying vec3 vViewPosition;
void main() {
  vNormal = normalize(normalMatrix * normal);
  vViewPosition = -normalize(modelViewMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const ATMOS_FRAG = `
uniform vec3 uColor;
uniform float uRimPower;
uniform float uRimIntensity;
varying vec3 vNormal;
varying vec3 vViewPosition;
void main() {
  float rim = pow(1.0 - max(0.0, dot(vNormal, vViewPosition)), uRimPower);
  float a = rim * uRimIntensity;
  gl_FragColor = vec4(uColor, a);
}
`;

export class PlanetMesh {
  constructor({ id, data, radius, orbitR, angle0, orbitSpeed }) {
    this.id = id;
    this.group = new THREE.Group();
    this.data = data;

    const r = radius ?? getPlanetRadius(id);
    const geo = new THREE.SphereGeometry(r, 64, 64);
    const baseColor = BASE_COLORS[id] || 0xffffff;
    this.material = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 1, metalness: 0 });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.group.add(this.mesh);

    // orbit position
    const oR = orbitR ?? getOrbitRadius(id);
    const a0 = angle0 ?? (getAngle0(id) * Math.PI) / 180; // layout.js menyimpan derajat
    this.orbitR = oR;
    this.angle0 = a0;
    this.group.position.x = Math.cos(a0) * oR;
    this.group.position.z = Math.sin(a0) * oR;

    // orbit speed: 1 Earth year = EARTH_YEAR_SEC seconds
    this.orbitSpeed = orbitSpeed ?? ((2 * Math.PI / EARTH_YEAR_SEC) * (365.26 / getPeriodDays(id)));
    const jam = data?.putar?.jam;
    this.rotationSpeed = jam ? 1 / Math.abs(jam) : 0;
    this.rotationRetrograde = !!jam && jam < 0;

    // atmosfer Fresnel tipis - radius 1.03x
    const atGeo = new THREE.SphereGeometry(r * 1.03, 64, 64);
    const atMat = new THREE.ShaderMaterial({
      vertexShader: ATMOS_VERTEX,
      fragmentShader: ATMOS_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(0xffffff) },
        uRimPower: { value: 3.2 },
        uRimIntensity: { value: 0.35 },
      },
    });
    this.atmos = new THREE.Mesh(atGeo, atMat);
    this.group.add(this.atmos);

    // cincin Saturnus
    if (id === "saturnus") {
      const k = r / getPlanetRadius(id); // cincin ikut skala planet (beranda: k = 1)
      const ringGeo = new THREE.RingGeometry(SATURN_RING.inner * k, SATURN_RING.outer * k, 128);
      const ringMat = new THREE.MeshBasicMaterial({
        color: SATURN_RING.color,
        transparent: true,
        opacity: SATURN_RING.opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.ring = new THREE.Mesh(ringGeo, ringMat);
      this.ring.rotation.x = -Math.PI / 2;
      this.group.add(this.ring);
    }

    this.angle = a0;
  }

  setTexture(map, normalMap, roughnessMap, emissiveMap) {
    if (map) {
      this.material.map = map;
      map.colorSpace = THREE.SRGBColorSpace;
      this.material.needsUpdate = true;
    }
    if (normalMap) {
      this.material.normalMap = normalMap; // peta normal/kekasaran memakai ruang warna linear (bukan sRGB)
    }
    if (roughnessMap) {
      this.material.roughnessMap = roughnessMap;
    }
    if (emissiveMap) {
      this.material.emissiveMap = emissiveMap;
      emissiveMap.colorSpace = THREE.SRGBColorSpace;
      this.material.emissiveIntensity = 0.6;
    }
  }

  // Tekstur cincin: strip radial RGBA (tepi dalam -> tepi luar). UV RingGeometry bersifat planar,
  // jadi dipetakan ulang: u = posisi radial, v = 0,5.
  setRingTexture(tex) {
    if (!this.ring || !tex) return;
    const g = this.ring.geometry;
    const { innerRadius, outerRadius } = g.parameters;
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      uv.setXY(i, (r - innerRadius) / (outerRadius - innerRadius), 0.5);
    }
    uv.needsUpdate = true;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.ring.material.map = tex;
    this.ring.material.color.set(0xffffff);
    this.ring.material.opacity = 1;
    this.ring.material.needsUpdate = true;
  }

  setAtmos(colorHex, intensity, power) {
    this.atmos.material.uniforms.uColor.value.setHex(colorHex);
    if (intensity !== undefined) this.atmos.material.uniforms.uRimIntensity.value = intensity;
    if (power !== undefined) this.atmos.material.uniforms.uRimPower.value = power;
  }

  addClouds(map, speed, scale = 1.015) {
    const geo = new THREE.SphereGeometry(this.mesh.geometry.parameters.radius * scale, 64, 64);
    const mat = new THREE.MeshStandardMaterial({
      map,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.clouds = new THREE.Mesh(geo, mat);
    this.group.add(this.clouds);
    this.cloudSpeed = speed;
  }

  tick(dt, timeScale = 1) {
    const safeDt = Number.isFinite(dt) ? dt : 0;
    const safeScale = Number.isFinite(timeScale) ? timeScale : 1;
    const speed = Number.isFinite(this.orbitSpeed) ? this.orbitSpeed : 0;
    
    this.angle += speed * safeDt * safeScale;
    if (!Number.isFinite(this.angle)) {
      console.error("[home] posisi invalid angle", this.id, this.angle);
      this.angle = this.angle0 || 0;
    }
    
    const cosA = Math.cos(this.angle);
    const sinA = Math.sin(this.angle);
    const x = cosA * this.orbitR;
    const z = sinA * this.orbitR;
    
    if (!Number.isFinite(x) || !Number.isFinite(z)) {
      console.error("[home] posisi invalid", this.id, { x, z, orbitR: this.orbitR, angle: this.angle });
      this.group.position.x = Math.cos(this.angle0) * this.orbitR;
      this.group.position.z = Math.sin(this.angle0) * this.orbitR;
    } else {
      this.group.position.x = x;
      this.group.position.z = z;
    }
    
    const rot = (Number.isFinite(this.rotationSpeed) ? this.rotationSpeed : 0) * safeDt * safeScale;
    this.mesh.rotation.y += this.rotationRetrograde ? -rot : rot;
    if (this.clouds) this.clouds.rotation.y += (Number.isFinite(this.cloudSpeed) ? this.cloudSpeed : 0) * safeDt * safeScale;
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
