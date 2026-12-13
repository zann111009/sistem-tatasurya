import * as THREE from "three";
import { ORBIT_COLOR, ORBIT_OPACITY, ORBIT_SEGMENTS } from "./layout.js";

export class OrbitLine {
  constructor({ radius }) {
    this.group = new THREE.Group();
    const curve = new THREE.EllipseCurve(0, 0, radius, radius, 0, 2 * Math.PI, false, 0);
    const pts = curve.getPoints(ORBIT_SEGMENTS);
    const pos = new Float32Array(pts.length * 3);
    pts.forEach((p, i) => {
      pos[i * 3] = p.x;
      pos[i * 3 + 1] = 0;
      pos[i * 3 + 2] = p.y;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color: ORBIT_COLOR, transparent: true, opacity: ORBIT_OPACITY });
    const line = new THREE.LineLoop(geo, mat);
    this.group.add(line);
    this.line = line;
  }

  setVisible(v) {
    this.line.visible = v;
  }

  dispose() {
    this.group.traverse((c) => {
      if (c.geometry) c.geometry.dispose();
      if (c.material) c.material.dispose();
    });
  }
}
