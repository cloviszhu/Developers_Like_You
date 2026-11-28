/* The city across the water: one district per survey year, its fronts a grid of windows, one per respondent.
   A district is a row of towers CITY.seg windows wide; the windows run on from one tower to the next, so the
   row of towers is one grid (see planCity and windowPos in places.js). A window's state comes from a small
   texture: sorted (the levels of the answers) or unsorted (the same windows in a random order), mixed by uSort.
   The lights come on with uOn; uSkipDark turns the annex of skipped answers into dark windows. */
import * as THREE from 'three';
import { CITY, segOffset } from './places.js';

const VS = `out vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FS = `
precision highp float; precision highp usampler2D;
uniform usampler2D uStates, uStatesU;
uniform vec2 uGrid;                // columns, rows
uniform float uOn, uSkipDark, uTime, uYouRow, uYouCol, uYouOn, uSort;
uniform vec3 uDark, uLit, uWarm, uNa, uSkip, uFrame, uSteel;
in vec2 vUv; out vec4 o;
float hash(vec2 p, uint s) { uvec2 q = uvec2(p); uint h = q.x * 1664525u ^ (q.y * 1013904223u + s * 2654435761u); h ^= h >> 16; h *= 0x7feb352du; h ^= h >> 15; h *= 0x846ca68bu; h ^= h >> 16; return float(h) / 4294967295.; }
// the integral of a row of pulses (on from a to b in every unit), and its average over [x - w/2, x + w/2]
float pint(float x, float a, float b) { return floor(x) * (b - a) + clamp(fract(x), a, b) - a; }
float fpulse(float x, float w, float a, float b) { return (pint(x + w * .5, a, b) - pint(x - w * .5, a, b)) / w; }
void main() {
  vec2 g = vec2(1. - vUv.x, vUv.y) * uGrid, cell = floor(g);   // column 0 at the low-z end
  vec2 fw = fwidth(g);
  // sorting: each window takes its sorted state at its own moment
  bool sorted = hash(cell, 7u) * .8 + cell.y / uGrid.y * .2 < uSort;
  uint s = sorted ? texelFetch(uStates, ivec2(cell), 0).r : texelFetch(uStatesU, ivec2(cell), 0).r;
  // a window, box-filtered over the pixel's footprint (exact for a row of pulses), so small windows never shimmer;
  // small windows lose their bloom, so they are lifted a little to keep the same apparent light
  vec2 fp = max(fw * 1.3, vec2(1e-4));
  float blur = clamp(max(fw.x, fw.y) * 2. - .4, 0., 1.);
  float win = fpulse(g.x, fp.x, .12, .88) * fpulse(g.y, fp.y, .12, .88) * (1. + .3 * blur);
  // a steel floor every ten rows
  float my = fpulse(g.y / 10., fp.y / 10., 0., .009);
  vec3 frame = mix(uFrame, uSteel, my);
  vec3 c = frame;
  if (s != 255u && win > 0.) {
    float delay = hash(cell, 1u) * .72 + cell.y / uGrid.y * .26;
    float on = smoothstep(delay, delay + .03, uOn);
    vec3 lit = s == 0u ? uWarm : s == 1u ? uLit : s == 2u ? uNa : s == 3u ? uDark : mix(uSkip, uDark, uSkipDark);
    float flick = mix(.82 + .18 * hash(cell, 3u) + .05 * sin(uTime * 2. + hash(cell, 1u) * 40.), .91, blur);
    vec3 L = mix(uDark, lit * flick, (s <= 2u) ? on : 1.);
    if (s >= 3u) L = lit;
    c = mix(frame, L, win);
  }
  if (uYouOn > .5 && abs(cell.x - uYouCol) < .5 && abs(cell.y - uYouRow) < .5) c = vec3(1., .82, .12) * 2.6;
  o = vec4(c, 1.);
}`;

export function makeCity(plan) {
  const group = new THREE.Group(), beacons = [];
  const crownMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fb4ff').multiplyScalar(1.4) });
  const boxMat = new THREE.MeshStandardMaterial({ color: '#07090f', roughness: .6, metalness: .2 });
  const H = CITY.rows * CITY.pitch + 80;
  const tex = (arr, cols) => {
    const t = new THREE.DataTexture(arr, cols, CITY.rows, THREE.RedIntegerFormat, THREE.UnsignedByteType);
    t.internalFormat = 'R8UI'; t.needsUpdate = true; return t;
  };
  const mats = [];
  const mat = (arr, arrU, cols) => {
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS,
      uniforms: {
        uStates: { value: tex(arr, cols) }, uStatesU: { value: tex(arrU, cols) }, uSort: { value: 1 }, uGrid: { value: new THREE.Vector2(cols, CITY.rows) },
        uOn: { value: 0 }, uSkipDark: { value: 0 }, uTime: { value: 0 }, uYouRow: { value: -1 }, uYouCol: { value: -1 }, uYouOn: { value: 0 },
        uDark: { value: new THREE.Color('#0b1220') }, uLit: { value: new THREE.Color('#6fa8ff').multiplyScalar(1.2) },
        uWarm: { value: new THREE.Color('#ff8a38').multiplyScalar(1.35) }, uNa: { value: new THREE.Color('#556070') },
        uSkip: { value: new THREE.Color('#3b414d') }, uFrame: { value: new THREE.Color('#05070c') }, uSteel: { value: new THREE.Color('#1c2333') }
      }
    });
    mats.push(m);
    return m;
  };
  /** one facade: a row of towers sharing one grid of windows; returns its material and the centre of each tower */
  const front = (cols, arr, arrU, z0, annex) => {
    const m = mat(arr, arrU, cols), centres = [];
    for (let c0 = 0, j = 0; c0 < cols; c0 += CITY.seg, j++) {
      const c1 = Math.min(cols, c0 + CITY.seg), w = (c1 - c0) * CITY.pitch;
      const zc = z0 + c0 * CITY.pitch + j * CITY.segGap + w / 2, x = CITY.x + segOffset(j, annex);
      const g = new THREE.PlaneGeometry(w, CITY.rows * CITY.pitch), uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setX(k, (1 - c1 / cols) + uv.getX(k) * (c1 - c0) / cols);
      const plane = new THREE.Mesh(g, m);
      plane.rotation.y = Math.PI / 2;                       // faces +x, toward the lake
      plane.position.set(x + 1, 40 + CITY.rows * CITY.pitch / 2, zc);
      const box = new THREE.Mesh(new THREE.BoxGeometry(320, H, w + 16), boxMat);
      box.position.set(x - 161, H / 2, zc);
      // the crown: a thin line of light along the roof
      const crown = new THREE.Mesh(new THREE.BoxGeometry(10, 10, w + 16), crownMat);
      crown.position.set(x + 4, H - 30, zc);
      group.add(box, plane, crown);
      centres.push([x, zc]);
    }
    return { m, centres };
  };
  const towers = plan.buildings.map(b => {
    const main = front(b.cols, b.states, b.shuffled, b.z0, false);
    const [bx, bz] = main.centres[Math.floor(main.centres.length / 2)];
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(16, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3b30').multiplyScalar(2) }));
    beacon.position.set(bx - 160, H + 60, bz);
    const mast = new THREE.Mesh(new THREE.BoxGeometry(8, 120, 8), new THREE.MeshBasicMaterial({ color: '#0a0d14' }));
    mast.position.set(bx - 160, H, bz);
    group.add(beacon, mast); beacons.push(beacon);
    const annex = front(Math.max(1, b.annexCols), b.annex, b.annex, b.annexZ, true);
    return { b, main: main.m, annex: annex.m };
  });
  return {
    group, towers,
    /** on: per-district progress of the lights; skipDark: count the skipped as non-users; time in seconds; sort 0..1 */
    set(on, skipDark, time, sort) {
      towers.forEach((t, j) => [t.main, t.annex].forEach(m => { m.uniforms.uOn.value = on[j]; m.uniforms.uSkipDark.value = skipDark; m.uniforms.uTime.value = time; m.uniforms.uSort.value = sort; }));
      beacons.forEach((b, j) => { b.visible = Math.sin(time * 2.2 + j * 1.3) > .35; });
    },
    you(row, col, onOff) { const u = towers[2].main.uniforms; u.uYouRow.value = row; u.uYouCol.value = col; u.uYouOn.value = onOff; }
  };
}
