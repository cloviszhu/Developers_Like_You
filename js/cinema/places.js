/* Where each person stands in each part of the world (y up). Every layout holds all 2025 respondents and
   the reader; people a chart leaves out keep their lantern on the lake, dimmed (another role, another
   country, ...) or grey (the field is empty in their row). */
import { HEAT_BANDS, PAY_BANDS, NONE, SCOPES } from '../people.js';
import { STYLE } from '../layouts.js';
import { onSlope, heightAt } from './land.js';

export const GROUND = 1100;                     // the 2D designs' ground line (y down) becomes the water, y = 0
export const LAKE = { cx: 960, cz: 3600, r: 2280 };
export const STAIRS = { x0: 5200, z: 5600, stepW: 860, depth: 700, top: 2200 };
export const CITY = { x: -5200, z0: 1200, pitch: 10, rows: 300, gap: 420, seg: 30, segGap: 70 };
/** the width of a row of towers holding `cols` columns of windows, CITY.seg to a tower */
export const spanOf = cols => cols * CITY.pitch + Math.max(0, Math.ceil(cols / CITY.seg) - 1) * CITY.segGap;
/** towers stand a little in front of or behind the line, so a district reads as buildings; it means nothing */
export const segOffset = (j, annex) => [0, 46, -34, 22, -52, 12, 38, -18][(j + (annex ? 5 : 0)) % 8];

const hash = i => { let x = (i + 1) >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x7feb352d) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x846ca68b) >>> 0; x ^= x >>> 16; return x / 4294967296; };
const st = (style, scale = 0) => style + (scale > 0 ? Math.min(.999, scale / 4) : 0);

export function buildPlaces(S, reader, L2, peaks, adv) {
  const { P, N } = S, n = N + 1, YOU = N;
  const make = () => ({ P: new Float32Array(n * 4), S: new Float32Array(n) });
  const put = (L, i, x, y, z, s, d = 0) => { L.P[i * 4] = x; L.P[i * 4 + 1] = y; L.P[i * 4 + 2] = z; L.P[i * 4 + 3] = d; L.S[i] = s; };

  /* the file: a wall of rows at z = 0 */
  const file = make(), f2 = L2.layouts.file;
  for (let i = 0; i < n; i++) put(file, i, f2[i * 4], GROUND - f2[i * 4 + 1], 0, f2[i * 4 + 2], 0);

  /* the lake: the crowd ellipse becomes a circle of lanterns on the water, the reader at the front */
  const c2 = L2.layouts.crowdYou;
  const dx0 = (c2[N * 4] - 960) / 760, dz0 = (c2[N * 4 + 1] - 590) / 310;
  const turn = -Math.PI / 2 - Math.atan2(dz0, dx0);
  const lakeXZ = i => {
    const dx = (c2[i * 4] - 960) / 760, dz = (c2[i * 4 + 1] - 590) / 310, c = Math.cos(turn), s = Math.sin(turn);
    return [LAKE.cx + (dx * c - dz * s) * LAKE.r, LAKE.cz + (dx * s + dz * c) * LAKE.r];
  };
  const lake = make(), lakeYou = make();
  for (let i = 0; i < n; i++) {
    const [x, z] = lakeXZ(i), you = i === YOU;
    put(lake, i, x, you ? 700 : 4, z, you ? STYLE.HIDDEN : st(STYLE.INK, .95), .9 * c2[i * 4 + 3]);
    put(lakeYou, i, x, 4, z, you ? STYLE.YOU : st(STYLE.INK, .95), you ? 0 : .9 * c2[i * 4 + 3]);
  }
  const stay = (L, i, style, d = 0) => { const [x, z] = lakeXZ(i); put(L, i, x, 4, z, st(style, .95), d); };

  /* the mountains: the five roles climb to the height of their years of work */
  const mountain = make();
  for (let i = 0; i < N; i++) {
    const r = P.role[i], y = P.exp[i];
    if (r < 0 || r > 4) stay(mountain, i, STYLE.DIM, .05);
    else if (y === NONE) stay(mountain, i, STYLE.NA, .05);
    else { const [x, h, z] = onSlope(peaks, peaks[r], y, hash(i)); put(mountain, i, x, h, z, st(STYLE.INK, .8), .1 + .75 * Math.min(1, y / 40) + .1 * hash(i + 3)); }
  }
  if (reader && reader.role <= 4 && reader.years >= 1) {
    const [x, h, z] = onSlope(peaks, peaks[reader.role], reader.years, .5);
    put(mountain, YOU, x, h + 10, z, STYLE.YOU, .5);
  } else { const [x, z] = lakeXZ(YOU); put(mountain, YOU, x, 4, z, STYLE.YOU, 0); }

  /* the stairs of pay, one per country */
  const stairs = {}, stairInfo = {};
  for (let c = 1; c <= 5; c++) {
    const L = make(), name = SCOPES[c];
    const rows = S.pay.filter(d => d.country === name);
    const base = [];
    for (let i = 0; i < N; i++) {
      if (P.country[i] === c && P.pro[i] === 1 && P.pay[i] !== NONE && P.exp[i] !== NONE) base.push(i);
      else stay(L, i, P.country[i] === NONE || P.pay[i] === NONE || P.exp[i] === NONE ? STYLE.NA : STYLE.DIM, .05);
    }
    const all = base.map(i => P.pay[i]).sort((a, b) => a - b);
    const q97 = all[Math.floor(.97 * (all.length - 1))];
    const step = q97 > 200000 ? 50000 : q97 > 50000 ? 25000 : 10000;
    const limit = Math.ceil(q97 / step) * step;
    const yOf = v => STAIRS.top * Math.min(v, limit) / limit;
    const steps = rows.map((d, b) => ({ band: d.band, n: d.n, median: d.median, q1: d.q1, q3: d.q3, shown: d.displayed,
      x: STAIRS.x0 + (rows.length - 1 - b) * STAIRS.stepW, y: yOf(d.median) }));   // seen from the lake (looking +z), -x is on the right: the stairs climb left to right
    base.forEach(i => {
      const b = PAY_BANDS.findIndex(d => P.exp[i] >= d[1] && P.exp[i] <= d[2]);
      const s = steps[b];
      const x = s.x + (hash(i) - .5) * STAIRS.stepW * .8, z = STAIRS.z + (hash(i + 1) - .5) * STAIRS.depth * .8;
      put(L, i, x, P.pay[i] > limit ? STAIRS.top + 60 : yOf(P.pay[i]), z, st(STYLE.INK, 3.2), .1 + .6 * b / 5 + .2 * hash(i + 4));
    });
    if (reader && reader.years >= 1 && reader.country === c && reader.role !== 5) {
      const b = PAY_BANDS.findIndex(d => reader.years >= d[1] && reader.years <= d[2]);
      put(L, YOU, steps[b].x + STAIRS.stepW * .3, steps[b].shown ? steps[b].y + 30 : 30, STAIRS.z - STAIRS.depth / 2 - 30, STYLE.YOU, .6);
    } else { const [x, z] = lakeXZ(YOU); put(L, YOU, x, 4, z, STYLE.YOU, 0); }
    stairs[c] = L;
    stairInfo[c] = { steps, limit, yOf, base: base.length, name };
  }

  /* the city: each 2025 respondent becomes a window of the 2025 tower; their lantern goes out there */
  const city = make(), citySorted = make();
  const cityPlan = planCity(S, L2);
  const b25 = cityPlan.buildings[2];
  for (let i = 0; i < N; i++) {
    const w = b25.windowOf.get(i);
    const [x, y, z] = w.annex ? windowPos(b25, w.c, w.r, true) : windowPos(b25, w.cu, w.ru);
    put(city, i, x + 40, y, z, STYLE.HIDDEN, .1 + .8 * (y / (CITY.rows * CITY.pitch)));
    const q = w.annex ? [x, y, z] : windowPos(b25, w.c, w.r);
    put(citySorted, i, q[0] + 40, q[1], q[2], STYLE.HIDDEN, 0);
  }
  put(city, YOU, CITY.x + 220, 120, b25.annexZ - 260, STYLE.YOU, .9);
  put(citySorted, YOU, CITY.x + 220, 120, b25.annexZ - 260, STYLE.YOU, 0);

  /* meta: role, years, country, profession (for the filter and the hover card) */
  const meta = new Float32Array(n * 4);
  for (let i = 0; i < N; i++) meta.set([P.role[i], P.exp[i] === NONE ? 0 : P.exp[i], P.country[i], P.pro[i]], i * 4);
  if (reader) meta.set([reader.role, reader.years, reader.country, 1], YOU * 4);

  return { layouts: { file, lake, lakeYou, mountain, city, citySorted, ...Object.fromEntries(Object.entries(stairs).map(([c, L]) => ['stairs' + c, L])) },
    stairInfo, cityPlan, meta, lakeXZ };
}

/* ---------------- the city plan: towers of windows ----------------
   Each year is a tower whose front is a grid of windows, one per respondent: uses AI and trusts the output,
   uses AI and does not, uses AI and skipped the trust question, does not use AI tools. Those who skipped the
   use question are in a narrower annex on its right. Sorted, the windows fill the tower from the ground up in
   that order, so a level's height is its share of those who answered (rows are the same for every tower and
   widths are true to size). Unsorted, the same windows are in a random order, as a city looks at night. */
export function planCity(S, L2) {
  const { P, N } = S;
  const old = L2.nightInfo.buildings;
  const state25 = i => P.ai[i] === NONE ? 4 : P.ai[i] > 3 ? 3 : P.trust[i] === NONE ? 2 : P.trust[i] >= 4 ? 0 : 1;
  const years = [2023, 2024, 2025];
  const counts = years.map((y, j) => j < 2 ? old[j].levels : [0, 1, 2, 3, 4].map(s => { let c = 0; for (let i = 0; i < N; i++) if (state25(i) === s) c++; return c; }));
  // the old crowds' levels in layouts.js order: trust, other users, users who skipped trust, non-users, skipped
  let seed = 49191;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const buildings = years.map((yr, j) => {
    const cnt = counts[j], answered = cnt[0] + cnt[1] + cnt[2] + cnt[3];
    const cols = Math.ceil(answered / CITY.rows), annexCols = Math.ceil(cnt[4] / CITY.rows);
    const states = new Uint8Array(cols * CITY.rows).fill(255), annex = new Uint8Array(Math.max(1, annexCols) * CITY.rows).fill(255);
    let k = 0;
    cnt.slice(0, 4).forEach((c, s) => { for (let q = 0; q < c; q++, k++) states[k] = s; });
    for (let q = 0; q < cnt[4]; q++) annex[q] = 4;
    // unsorted: shuffled cell c shows sorted cell perm[c]
    const perm = Array.from({ length: answered }, (_, q) => q);
    for (let q = answered - 1; q > 0; q--) { const r = Math.floor(rand() * (q + 1)); const t = perm[q]; perm[q] = perm[r]; perm[r] = t; }
    const shuffled = states.slice(), inv = new Int32Array(answered);
    for (let c = 0; c < answered; c++) { shuffled[c] = states[perm[c]]; inv[perm[c]] = c; }
    return { year: yr, counts: cnt, n: cnt.reduce((a, v) => a + v, 0), answered, cols, annexCols, states, shuffled, inv, annex,
      width: spanOf(cols), annexW: spanOf(Math.max(1, annexCols)), windowOf: new Map() };
  });
  // seen from the lake +z is on the left: 2023, 2024, 2025 from left to right, each annex on the right of its tower
  let z = CITY.z0;
  for (let j = buildings.length - 1; j >= 0; j--) {
    const b = buildings[j];
    b.annexZ = z; z += b.annexW + CITY.gap * .3; b.z0 = z; z += b.width + CITY.gap;
  }
  // 2025: which window is whose, sorted and unsorted
  const b25 = buildings[2];
  const order = [...Array(N).keys()].sort((a, c) => state25(a) - state25(c) || a - c);
  let k = 0, ka = 0;
  order.forEach(i => {
    if (state25(i) < 4) {
      const u = b25.inv[k];
      b25.windowOf.set(i, { c: k % b25.cols, r: Math.floor(k / b25.cols), cu: u % b25.cols, ru: Math.floor(u / b25.cols) }); k++;
    } else { b25.windowOf.set(i, { annex: true, c: ka % b25.annexCols, r: Math.floor(ka / b25.annexCols) }); ka++; }
  });
  return { buildings };
}
export function windowPos(b, c, r, annex = false) {
  const j = Math.floor(c / CITY.seg);
  return [CITY.x + segOffset(j, annex), 40 + (r + .5) * CITY.pitch, (annex ? b.annexZ : b.z0) + (c + .5) * CITY.pitch + j * CITY.segGap];
}
