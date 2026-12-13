export const SUN_R = 50;

export const ORBIT_R = [110, 165, 225, 290, 380, 475, 565, 655];

export const PLANET_R = [8, 14, 15, 10, 32, 26, 20, 19];

export const ANGLE0_DEG = [200, 40, 140, 330, 210, 20, 150, 325];

export const PERIOD_DAYS = [87.97, 224.7, 365.26, 687, 4332.6, 10759, 30687, 60190];

export const TILT_DEG = 21;

export const PLANET_IDS = ["merkurius", "venus", "bumi", "mars", "jupiter", "saturnus", "uranus", "neptunus"];
export const ALL_IDS = ["matahari", "merkurius", "venus", "bumi", "mars", "jupiter", "saturnus", "uranus", "neptunus"];

export const BASE_COLORS = {
  merkurius: 0x9a928a,
  venus: 0xdcb872,
  bumi: 0x1d4f91,
  mars: 0xb95a38,
  jupiter: 0xc8a27c,
  saturnus: 0xd9c28f,
  uranus: 0x9fd6d6,
  neptunus: 0x3f63c6,
  matahari: 0xffb84a,
};

export const SATURN_RING = {
  inner: 38,
  outer: 53,
  color: 0xcdb88c,
  opacity: 0.85,
};

export const CORONA_R = 96;
export const CORONA_COLOR = 0xffb347;
export const CORONA_ALPHA = 0.34;

export const TEXTURE_FILES = {
  matahari: "sun.jpg",
  merkurius: "mercury.jpg",
  venus: "venus_atmosphere.jpg", // dari luar Venus tertutup awan asam sulfat; venus_surface.jpg dipakai untuk sekuens turun ke permukaan
  bumi: "earth_daymap.jpg",
  mars: "mars.jpg",
  jupiter: "jupiter.jpg",
  saturnus: "saturn.jpg",
  uranus: "uranus.jpg",
  neptunus: "neptune.jpg",
};

export const RING_TEXTURE = "saturn_ring_alpha.png";

export const ORBIT_COLOR = 0xece6da;
export const ORBIT_OPACITY = 0.17;
export const ORBIT_SEGMENTS = 256;

export const CAMERA_DIST = 3000;
export const CAMERA_NEAR = 1;
export const CAMERA_FAR = 8000;

export const DESIGN_W = 1440;
export const DESIGN_H = 900;

export const EARTH_YEAR_SEC = 20;

function safeRadius(r, id) {
  if (!Number.isFinite(r)) {
    console.error("[geom] radius invalid", id, r);
    return 10;
  }
  return r;
}

export function getPlanetRadius(id) {
  if (id === "matahari") return safeRadius(SUN_R, id);
  const idx = PLANET_IDS.indexOf(id);
  return safeRadius(idx >= 0 ? PLANET_R[idx] : 10, id);
}

export function getOrbitRadius(id) {
  if (id === "matahari") return 0;
  const idx = PLANET_IDS.indexOf(id);
  return safeRadius(idx >= 0 ? ORBIT_R[idx] : 0, id);
}

export function getAngle0(id) {
  if (id === "matahari") return 0;
  const idx = PLANET_IDS.indexOf(id);
  return safeRadius(idx >= 0 ? ANGLE0_DEG[idx] : 0, id);
}

export function getPeriodDays(id) {
  if (id === "matahari") return 0;
  const idx = PLANET_IDS.indexOf(id);
  return safeRadius(idx >= 0 ? PERIOD_DAYS[idx] : 365.26, id);
}