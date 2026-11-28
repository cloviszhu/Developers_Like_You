/* The land: sky, water, the five mountains, stars and light. One world for the whole film.
   Coordinates: y up, the water surface at y = 0, one unit = one stage pixel at the reference distance. */
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';

/* ---------------- the mountains ----------------
   One peak per role of the heatmap; height is years of professional work (the summit = SUMMIT_YEARS).
   A peak's footprint grows with the square root of its head count, so its slopes hold its people at a
   similar density. */
export const SUMMIT_YEARS = 50;
export const H = 2800;                       // world height of the summit
export const MOUNT_Z = 10400;
export function makePeaks(counts) {
  // base radius grows with the square root of the head count
  const R = counts.map(n => 900 + 24 * Math.sqrt(n));
  const gap = -260;                                   // the feet overlap a little, as a range
  const total = R.reduce((s, v) => s + 2 * v, 0) + gap * (counts.length - 1);
  let x = 960 - total / 2;
  return R.map((r, i) => {
    const p = { x: x + r, z: MOUNT_Z + (i % 2 ? 1100 : 0), R: r, H, seed: i * 1.7 + .4 };
    x += 2 * r + gap;
    return p;
  });
}
/* A peak is a cone that steepens toward the summit. Its ridges and gullies only change the radius around the
   summit (with the angle), never the height along a line from the summit, so a person placed at the height of
   their years stands exactly at that height. */
const PEAK_POW = 1.7;
function ridge(p, th) {
  return .5 * Math.abs(Math.sin(th * 3 + p.seed)) + .32 * Math.abs(Math.sin(th * 7 + p.seed * 2.3)) +
    .18 * Math.abs(Math.sin(th * 15 + p.seed * 4.1)) - .45;
}
const radiusAt = (p, th) => p.R * (1 + .26 * ridge(p, th));
function peakH(p, x, z) {
  const dx = x - p.x, dz = z - p.z, r = Math.hypot(dx, dz), Rt = radiusAt(p, Math.atan2(dz, dx));
  return r < Rt ? p.H * Math.pow(1 - r / Rt, PEAK_POW) : 0;
}
const rough = (x, z) => Math.sin(x * .013 + Math.sin(z * .011) * 1.7) * Math.cos(z * .017 - x * .006) +
  .5 * Math.sin(x * .041 + z * .033) * Math.cos(x * .029 - z * .047);
export function heightAt(peaks, x, z) {
  let h = 0;
  for (const p of peaks) h = Math.max(h, peakH(p, x, z));
  return h - 70 + rough(x, z) * (14 + h * .02);       // the feet go under the water
}
/** Where a person with `years` of work stands on peak p: on its front slope (facing the water), t in 0..1. */
export function onSlope(peaks, p, years, t) {
  const a = Math.max(10, H * Math.min(years, SUMMIT_YEARS) / SUMMIT_YEARS);
  const th = -Math.PI / 2 + (t - .5) * 2.4;
  const r = radiusAt(p, th) * (1 - Math.pow(a / H, 1 / PEAK_POW));
  const x = p.x + r * Math.cos(th), z = p.z + r * Math.sin(th);
  return [x, Math.max(a, heightAt(peaks, x, z)) + 5, z];
}

export function makeTerrain(peaks) {
  const W = 20000, D = 9000, sx = 420, sz = 190;
  const g = new THREE.PlaneGeometry(W, D, sx, sz);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, col = [];
  const rock = new THREE.Color('#22262e'), stone = new THREE.Color('#4b525d'), snow = new THREE.Color('#e4eaf2'), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + 960, z = pos.getZ(i) + MOUNT_Z + 800;
    const h = heightAt(peaks, x, z);
    pos.setXYZ(i, x, h, z);
    const u = h / H, n = rough(x * 1.7, z * 1.7);
    const snowLine = .5 + .08 * n;
    if (u < snowLine) c.copy(rock).lerp(stone, Math.max(0, u) / snowLine + .15 * n);
    else c.copy(stone).lerp(snow, Math.min(1, (u - snowLine) / .1));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0, flatShading: true });
  return new THREE.Mesh(g, m);
}

/** Contour lines at given years on each peak, front half only (the back is hidden anyway). */
export function makeContours(peaks, years) {
  const group = new THREE.Group();
  for (const p of peaks) for (const y of years) {
    const pts = [];
    for (let k = 0; k <= 80; k++) {
      const [x, h, z] = onSlope(peaks, p, y, k / 80);
      pts.push(new THREE.Vector3(x, h + 4, z));
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0xf6ead6, transparent: true, opacity: .35, depthWrite: false }));
    line.userData = { peak: p, years: y };
    group.add(line);
  }
  return group;
}

/* ---------------- the sky ---------------- */
export function makeSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, transparent: true,
    uniforms: {
      uTop: { value: new THREE.Color('#03050d') }, uMid: { value: new THREE.Color('#142247') },
      uLow: { value: new THREE.Color('#3b3a5c') }, uSunDir: { value: new THREE.Vector3(0, .02, 1).normalize() },
      uSun: { value: new THREE.Color('#ff9a5a') }, uSunK: { value: 0 }, uOpacity: { value: 1 }
    },
    vertexShader: `out vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `in vec3 vDir; uniform vec3 uTop, uMid, uLow, uSun, uSunDir; uniform float uSunK, uOpacity; out vec4 o;
      void main() {
        float h = vDir.y;
        vec3 c = h > 0. ? mix(uLow, mix(uMid, uTop, smoothstep(.12, .6, h)), smoothstep(0., .12, h)) : uLow * (1. + h * 2.);
        float s = max(dot(normalize(vDir), uSunDir), 0.);
        c += uSun * (pow(s, 6.) * .35 + pow(s, 120.) * 1.4) * uSunK;
        o = vec4(c, uOpacity);
      }`,
    glslVersion: THREE.GLSL3
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60000, 48, 24), m);
  sky.renderOrder = -10;
  return sky;
}
/** Sky presets: blue hour, dusk, night. */
export const SKIES = {
  blue: { top: '#02040b', mid: '#0b1636', low: '#2c3b66', sun: '#7f8fd0', sunK: .25, sunEl: -.04 },
  dusk: { top: '#04050d', mid: '#1d1838', low: '#a1593e', sun: '#ff8a4c', sunK: 1, sunEl: .015 },
  night: { top: '#010207', mid: '#040815', low: '#0e1630', sun: '#3a4c80', sunK: .1, sunEl: -.12 },
  dawn: { top: '#070b22', mid: '#2e3470', low: '#e89a72', sun: '#ffc27a', sunK: .95, sunEl: .03 }
};

export function makeStars() {
  const n = 3200, p = new Float32Array(n * 3), a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = Math.random(), v = Math.random();
    const th = 2 * Math.PI * u, ph = Math.acos(1 - v * .9);   // upper sky
    p[i * 3] = Math.sin(ph) * Math.cos(th) * 50000; p[i * 3 + 1] = Math.cos(ph) * 50000; p[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * 50000;
    a[i] = .25 + Math.random() ** 3 * .75;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('alpha', new THREE.BufferAttribute(a, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `in float alpha; out float vA; uniform float uTime;
      void main() { vA = alpha * (.75 + .25 * sin(uTime * 1.7 + position.x)); gl_PointSize = 1.6 + alpha * 1.8; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `in float vA; uniform float uOpacity; out vec4 o;
      void main() { float d = length(gl_PointCoord - .5); o = vec4(vec3(.85, .9, 1.) * vA * uOpacity * smoothstep(.5, .0, d), 1.); }`,
    glslVersion: THREE.GLSL3
  });
  return new THREE.Points(g, m);
}

/* ---------------- the water ---------------- */
function waterNormals() {
  const N = 256, data = new Uint8Array(N * N * 4);
  const hgt = (x, y) => Math.sin(x * 2 * Math.PI * 3 / N + Math.sin(y * 2 * Math.PI * 2 / N) * 1.3) * .6 +
    Math.sin((x * 5 + y * 3) * 2 * Math.PI / N) * .35 + Math.sin((x * -2 + y * 7) * 2 * Math.PI / N) * .25;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1);
    const l = Math.hypot(dx, dy, 1);
    const i = (y * N + x) * 4;
    data[i] = (-dx / l * .5 + .5) * 255; data[i + 1] = (-dy / l * .5 + .5) * 255; data[i + 2] = (1 / l * .5 + .5) * 255; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
export function makeWater() {
  const w = new Water(new THREE.PlaneGeometry(80000, 80000), {
    textureWidth: 1024, textureHeight: 1024, waterNormals: waterNormals(),
    sunDirection: new THREE.Vector3(0, .02, 1).normalize(), sunColor: 0xffb07a, waterColor: 0x04101e,
    distortionScale: 1.6, fog: true, alpha: 1
  });
  w.rotation.x = -Math.PI / 2;
  w.material.uniforms.size.value = 3;
  return w;
}
