/* Where every dot stands in each scene.

   Dot order: 0 .. N-1 are the 2025 respondents (index = ResponseId - 1), N is the reader, and after that
   come the 2023 and 2024 respondents, who appear only at night (drawn from the counts in ai_trends.csv;
   they are other people, so they keep no identity). A layout is a Float32Array of 4 values per dot:
   x, y (world units; at camera zoom 1 a world unit is one stage pixel), style, delay. */

import { HEAT_BANDS, NONE } from './people.js';

export const STYLE = {
  HIDDEN: 0, INK: 1, LINE: 2, NA: 3, DIM: 4, YOU: 5,
  DARK: 6, LIT: 7, WARM: 8, NIGHT_NA: 9, YOU_NIGHT: 10
};
export const LINE_MAX = 36;            // world width of a file column (60 characters)

/* Colour and shape of each style. One meaning per colour (see the token list at the top of next.html). */
export function styleTable(t) {
  const col = new Float32Array(64), shp = new Float32Array(64);
  const set = (id, hex, alpha, r, ring = 0, halo = 0, world = 0) => {
    const c = d3.color(hex);
    col.set([c.r / 255, c.g / 255, c.b / 255, alpha], id * 4);
    shp.set([r, ring, halo, world], id * 4);
  };
  set(STYLE.HIDDEN, t.ink, 0, .01);
  set(STYLE.INK, t.ink, .92, 1.5);
  set(STYLE.LINE, t.ink, .55, 1, 0, 0, 1);
  set(STYLE.NA, t.na, 1, 1.5);
  set(STYLE.DIM, t.ink, .13, 1.5);
  set(STYLE.YOU, t.you, 1, 4.2);
  set(STYLE.DARK, t.dark, 1, .78);
  set(STYLE.LIT, t.lit, .95, .78);
  set(STYLE.WARM, t.warm, 1, .78);
  set(STYLE.NIGHT_NA, t.nightNa, .8, .6);
  set(STYLE.YOU_NIGHT, t.you, 1, 4.2, 0, .5);
  return { col, shp };
}

const st = (style, scale = 0) => style + (scale > 0 ? Math.min(.999, scale / 4) : 0);

export function buildLayouts(S, reader, old, opts = {}) {
  const { P, N } = S;
  const YOU = N, OLD0 = N + 1;
  const count = N + 1 + old.total;
  const make = () => new Float32Array(count * 4);
  const put = (L, i, x, y, style, delay = 0) => { L[i * 4] = x; L[i * 4 + 1] = y; L[i * 4 + 2] = style; L[i * 4 + 3] = delay; };
  const nearIdx = reader && reader.near ? reader.near.id - 1 : -1;

  /* ---- night first: old crowds keep these positions (hidden) in every other layout ---- */
  const night = make();
  const nightInfo = nightLayout(S, reader, old, night, put, YOU, OLD0, nearIdx);
  const hideOld = L => {
    for (let i = OLD0; i < count; i++) put(L, i, night[i * 4], night[i * 4 + 1], STYLE.HIDDEN, 0);
  };

  /* ---- the file: rows in columns of 1,000, like an editor's minimap ---- */
  const file = make();
  const FILE_X = 75, FILE_Y = 40, PER_COL = 1000;
  const adv = opts.adv ?? .41;                      // world width of one character (measured by the page)
  for (let i = 0; i < N; i++) {
    const c = Math.floor(i / PER_COL), r = i % PER_COL;
    const chars = rowLength(S, i);
    const len = Math.min(LINE_MAX - 1.5, chars * adv);
    put(file, i, FILE_X + c * LINE_MAX + len / 2, FILE_Y + r + .5, STYLE.LINE + len / LINE_MAX, 0);
  }
  put(file, YOU, FILE_X + Math.floor(N / PER_COL) * LINE_MAX, FILE_Y + (N % PER_COL) + .5, STYLE.HIDDEN);
  hideOld(file);

  /* ---- the crowd: rows fold into an ellipse in file order; the newest row is on the rim ---- */
  const crowd = make(), crowdYou = make();
  const M = N + 1, GA = Math.PI * (3 - Math.sqrt(5)), CX = 960, CY = 590, RX = 760, RY = 310;
  const crowdScale = .9, gap = Math.sqrt(Math.PI * RX * RY / M);
  for (let k = 0; k < M; k++) {
    // sunflower order (row 1 at the centre, the newest row on the rim), jittered so no pattern shows
    const r = Math.sqrt((k + .5) / M), th = k * GA;
    const x = CX + RX * r * Math.cos(th) + (rnd(k) - .5) * gap * .9;
    const y = CY + RY * r * Math.sin(th) + (rnd(k + 7e5) - .5) * gap * .9;
    const isYou = k === N;
    // before the reader answers, their dot waits (hidden) above its place on the rim
    put(crowd, k, x, isYou ? y - 260 : y, isYou ? STYLE.HIDDEN : st(STYLE.INK, crowdScale), .9 * k / M);
    put(crowdYou, k, x, y, isYou ? STYLE.YOU : st(STYLE.INK, crowdScale), isYou ? 0 : .9 * k / M);
  }
  hideOld(crowd); hideOld(crowdYou);

  /* ---- towers: WorkExp floors of the five heatmap roles; everyone else stands in the pens below ---- */
  const towers = make();
  const towerInfo = towerLayout(S, reader, towers, put, YOU, nearIdx);
  hideOld(towers);

  /* ---- pay: one country; professional developers at their pay, by years of work ---- */
  const pay = make();
  const payInfo = payLayout(S, reader, pay, put, YOU, nearIdx);
  hideOld(pay);

  // every 2025 respondent stands in the chart or in one pen in each chart scene: base + pens = N
  const towerTotal = d3.sum(towerInfo.floors, f => f.n) + d3.sum(towerInfo.pens, p => p.n);
  const payTotal = payInfo.baseN + d3.sum(payInfo.pens, p => p.n);
  const nightTotal = d3.sum(nightInfo.buildings[2].levels);
  console.assert(towerTotal === N && payTotal === N && nightTotal === N,
    'base + pens should equal the respondents', { towerTotal, payTotal, nightTotal, N });

  return { count, YOU, OLD0, nearIdx, layouts: { file, crowd, crowdYou, towers, pay, night },
    towerInfo, payInfo, nightInfo, file: { x: FILE_X, y: FILE_Y, perCol: PER_COL, adv } };
}

/* Length of a file row in characters: the length of that row printed in the reader's-row columns
   (people_2025.csv row_len, checked against the raw file). */
const rowLength = (S, i) => S.P.row_len[i];

function towerLayout(S, reader, L, put, YOU, nearIdx) {
  const { P, N } = S;
  const roles = 5, bands = HEAT_BANDS.length;
  const floors = Array.from({ length: roles }, () => Array.from({ length: bands }, () => []));
  const pen = { noRole: [], other: [], blank: [] };
  for (let i = 0; i < N; i++) {
    const r = P.role[i];
    if (r === NONE) pen.noRole.push(i);
    else if (r > 4) pen.other.push(i);
    else if (P.exp[i] === NONE) pen.blank.push(i);
    else floors[r][HEAT_BANDS.findIndex(b => P.exp[i] >= b[1] && P.exp[i] <= b[2])].push(i);
  }
  // pitch: the largest that fits the five towers in the width
  const TOP = 300, BASE = 790, FLOOR_GAP = 4, MAX_W = 1440, GAP = 96;
  const floorH = (BASE - TOP) / bands - FLOOR_GAP;
  let p = 5, R, widths;
  for (; p > 1.5; p -= .05) {
    R = Math.floor(floorH / p);
    widths = floors.map(f => Math.max(...f.map(d => Math.ceil(d.length / R))) * p);
    if (d3.sum(widths) + GAP * (roles - 1) <= MAX_W) break;
  }
  const total = d3.sum(widths) + GAP * (roles - 1);
  let x0 = 960 - total / 2 + 50;
  const centers = widths.map(w => { const c = x0 + w / 2; x0 += w + GAP; return c; });
  const dot = st(STYLE.INK, p * .4 / 1.5);
  const floorY = b => BASE - b * (floorH + FLOOR_GAP);           // bottom of floor b
  const info = { centers, widths, floorY, floorH, p, R, floors: [], pens: [] };
  floors.forEach((f, r) => f.forEach((ids, b) => {
    const C = Math.max(1, Math.ceil(ids.length / R));
    ids.forEach((i, k) => {
      const row = Math.floor(k / C), inRow = k % C;
      const rowN = Math.min(C, ids.length - row * C);            // the top row may be partial: centre it
      const x = centers[r] + (inRow - (rowN - 1) / 2) * p;
      const y = floorY(b) - (row + .5) * p;
      // floors fill from the ground up, so the oldest hands arrive last
      put(L, i, x, y, dot, .12 + .7 * (b / bands) + .12 * (k / ids.length));
    });
    info.floors.push({ r, b, n: ids.length, x: centers[r], w: C * p, y: floorY(b), h: Math.ceil(ids.length / C) * p });
  }));
  // pens: one block per reason, side by side under the ground line
  const PEN_TOP = 856, PEN_ROWS = 34, pp = 2.25, PEN_GAP = 44;
  const groups = [['other', 'another role or student', STYLE.DIM], ['noRole', 'NA · DevType', STYLE.NA],
    ['blank', 'NA · WorkExp', STYLE.NA]];
  const penW = groups.map(([k]) => Math.ceil(pen[k].length / PEN_ROWS) * pp);
  let px = 960 - (d3.sum(penW) + PEN_GAP * (groups.length - 1)) / 2;
  groups.forEach(([k, label, style], g) => {
    pen[k].forEach((i, j) => {
      const c = Math.floor(j / PEN_ROWS), r = j % PEN_ROWS;
      put(L, i, px + c * pp, PEN_TOP + r * pp, st(style, .55), .2 * (j / pen[k].length));
    });
    info.pens.push({ key: k, label, n: pen[k].length, x: px, w: penW[g], y: PEN_TOP, h: PEN_ROWS * pp, na: style === STYLE.NA });
    px += penW[g] + PEN_GAP;
  });
  // the reader: on their floor, just right of it; with a blank WorkExp or another role, in that pen
  if (reader) {
    let x, y;
    if (reader.role <= 4 && reader.years >= 1) {
      const b = HEAT_BANDS.findIndex(d => reader.years >= d[1] && reader.years <= d[2]);
      const f = info.floors.find(d => d.r === reader.role && d.b === b);
      x = f.x + f.w / 2 + 10; y = f.y - Math.min(f.h, floorH) / 2;
      info.you = { kind: 'floor', r: reader.role, b, floor: f };
    } else {
      const key = reader.role <= 4 ? 'blank' : 'other';
      const pg = info.pens.find(d => d.key === key);
      x = pg.x + pg.w + 10; y = PEN_TOP + PEN_ROWS * pp / 2;
      info.you = { kind: 'pen', key, pen: pg };
    }
    put(L, YOU, x, y, STYLE.YOU, .9);
  } else put(L, YOU, 960, 1200, STYLE.HIDDEN);
  info.base = BASE;
  return info;
}

/* Pay in one country (USD is not comparable across countries). Base: professional developers in that country
   with a pay value and a WorkExp, as in pay_by_experience_2025.csv. Each person is a dot at their pay, binned
   to rows one dot high and spread sideways within their band, so a band reads as a shape of people. The axis
   stops at a printed limit: the 97th percentile of the base, rounded up to a round number; people above it
   stand in a row at the top, counted. Everyone else stands in pens, one per reason, assigned in this order:
   no country (NA), another country, not a professional developer, no pay (NA), no WorkExp (NA). */
export const PAY_GEOM = { LEFT: 330, RIGHT: 1640, TOP: 318, BOTTOM: 760 };
function payLayout(S, reader, L, put, YOU, nearIdx) {
  const { P, N } = S;
  const PB = [['1–2', 1, 2], ['3–5', 3, 5], ['6–10', 6, 10], ['11–20', 11, 20], ['21+', 21, 1e9]];
  const country = reader && reader.country >= 1 && reader.country <= 5 ? reader.country : 2;
  const base = PB.map(() => []);
  const pens = { noCountry: [], otherCountry: [], notPro: [], noPay: [], noExp: [] };
  for (let i = 0; i < N; i++) {
    if (P.country[i] === NONE) pens.noCountry.push(i);
    else if (P.country[i] !== country) pens.otherCountry.push(i);
    else if (P.pro[i] !== 1) pens.notPro.push(i);
    else if (P.pay[i] === NONE) pens.noPay.push(i);
    else if (P.exp[i] === NONE) pens.noExp.push(i);
    else base[PB.findIndex(b => P.exp[i] >= b[1] && P.exp[i] <= b[2])].push(i);
  }
  const all = base.flat().map(i => P.pay[i]).sort(d3.ascending);
  const limit = niceUp(d3.quantileSorted(all, .97));
  const { LEFT, RIGHT, TOP, BOTTOM } = PAY_GEOM;
  const y = d3.scaleLinear([0, limit], [BOTTOM, TOP]);
  const colW = (RIGHT - LEFT) / PB.length;
  const p = 2.6;                                     // dot pitch
  const above = [];
  const info = { country, limit, y, colW, bands: [], pens: [], above: 0, p };
  base.forEach((ids, b) => {
    const cx = LEFT + colW * (b + .5);
    const rows = new Map();
    ids.sort((a, c) => P.pay[a] - P.pay[c] || a - c).forEach(i => {
      if (P.pay[i] > limit) { above.push([i, b]); return; }
      const r = Math.round((BOTTOM - y(P.pay[i])) / p);
      if (!rows.has(r)) rows.set(r, []);
      rows.get(r).push(i);
    });
    for (const [r, list] of rows) list.forEach((i, k) => {
      const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * p;    // centre-out
      put(L, i, cx + off, BOTTOM - r * p, st(STYLE.INK, .8), .1 + .6 * (b / PB.length) + .2 * rnd(i));
    });
    info.bands.push({ band: PB[b][0], n: ids.length, cx });
  });
  // above the limit: one row per band at the top, counted
  const seen = PB.map(() => 0);
  above.forEach(([i, b]) => {
    const j = seen[b]++;
    put(L, i, LEFT + colW * (b + .5) + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * p, TOP - 14, st(STYLE.INK, .8), .9);
  });
  info.above = above.length;
  info.aboveByBand = PB.map((_, b) => above.filter(a => a[1] === b).length);
  // pens under the chart
  const PEN_TOP = 846, ROWS = 60, pp = 1.85, GAP = 34;
  const groups = [['noCountry', 'NA · Country', STYLE.NA], ['otherCountry', 'another country', STYLE.DIM],
    ['notPro', 'not a developer by profession', STYLE.DIM], ['noPay', 'NA · ConvertedCompYearly', STYLE.NA],
    ['noExp', 'NA · WorkExp', STYLE.NA]];
  const widths = groups.map(([k]) => Math.ceil(pens[k].length / ROWS) * pp);
  let x = 960 - (d3.sum(widths) + GAP * (groups.length - 1)) / 2;
  groups.forEach(([k, label, style], g) => {
    pens[k].forEach((i, j) => put(L, i, x + Math.floor(j / ROWS) * pp, PEN_TOP + (j % ROWS) * pp,
      st(style, .5), .25 * (j / pens[k].length)));
    info.pens.push({ key: k, label, n: pens[k].length, x, w: widths[g], y: PEN_TOP, h: ROWS * pp, na: style === STYLE.NA });
    x += widths[g] + GAP;
  });
  info.baseN = d3.sum(base, d => d.length);
  // the reader: on the median tread of their band (pay is never asked). Not in this chart: beside the pen that
  // explains why (another country; a student, so not a developer by profession; 0 years, so WorkExp blank).
  const besidePen = key => {
    const pg = info.pens.find(d => d.key === key);
    put(L, YOU, pg.x + pg.w + 10, PEN_TOP + 20, STYLE.YOU, .9);
    info.you = { pen: key };
  };
  if (reader && reader.country !== country) besidePen('otherCountry');
  else if (reader && reader.role === 5) besidePen('notPro');
  else if (reader && reader.years >= 1) {
    const b = PB.findIndex(d => reader.years >= d[1] && reader.years <= d[2]);
    const med = S.pay.find(d => d.country === S.scopeName(country) && d.band === PB[b][0]).median;
    // a band with under 30 answers has no median on the page: the reader stands at its foot
    const shown = S.pay.find(d => d.country === S.scopeName(country) && d.band === PB[b][0]).displayed;
    put(L, YOU, LEFT + colW * (b + .5) + colW * .36, shown ? y(Math.min(med, limit)) : BOTTOM - 8, STYLE.YOU, .9);
    info.you = { band: b, median: med };
  } else if (reader) besidePen('noExp');
  else put(L, YOU, 960, 1200, STYLE.HIDDEN);
  return info;
}
const rnd = i => {                       // fixed per dot (an integer hash), so stills repeat
  let x = (i + 1) >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x7feb352d) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x846ca68b) >>> 0; x ^= x >>> 16;
  return x / 4294967296;
};
const niceUp = v => { const step = v > 200000 ? 50000 : v > 50000 ? 25000 : 10000; return Math.ceil(v / step) * step; };

/* Three crowds at true size: 2023, 2024 (counts from ai_trends.csv) and 2025 (the people of this story).
   Each building holds the people who answered the use question, sorted by answer and filled from the ground
   up: users who trust the output, users who do not, users who skipped the trust question (NA), and people who
   do not use AI tools. All buildings have the same height, so the height of a level is its share of those who
   answered. The people who skipped the use question (NA) stand in a grey annex beside their building. */
function nightLayout(S, reader, old, L, put, YOU, OLD0, nearIdx) {
  const { P, N } = S;
  const LEVELS = [STYLE.WARM, STYLE.LIT, STYLE.NIGHT_NA, STYLE.DARK];      // level 4 = skipped (annex)
  const p = 1.9, R = 300, TOP = 330, GAP = 70, ANNEX_GAP = 8;
  const state25 = i => P.ai[i] === NONE ? 4 : P.ai[i] > 3 ? 3 : P.trust[i] === NONE ? 2 : P.trust[i] >= 4 ? 0 : 1;
  const counts = { 2023: old.byYear[2023].states, 2024: old.byYear[2024].states,
    2025: [0, 1, 2, 3, 4].map(s => { let n = 0; for (let i = 0; i < N; i++) if (state25(i) === s) n++; return n; }) };
  const years = [2023, 2024, 2025];
  const geo = years.map(y => {
    const c = counts[y], answered = c[0] + c[1] + c[2] + c[3];
    return { C: Math.ceil(answered / R), A: Math.ceil(c[4] / R) };
  });
  const total = d3.sum(geo, g => (g.C + g.A) * p + ANNEX_GAP) + GAP * 2, KEY = 250;
  let x = 960 - (total + KEY) / 2;
  const info = { buildings: [], p, R };
  years.forEach((yr, j) => {
    const { C, A } = geo[j], left = x, annexX = left + C * p + ANNEX_GAP;
    const cell = (k, cols, x0) => [x0 + (k % cols) * p, TOP + (R - 1 - Math.floor(k / cols)) * p];
    let kB = 0, kA = 0;
    const place = (i, s, delay) => {
      const [px, py] = s === 4 ? cell(kA++, A, annexX) : cell(kB++, C, left);
      const style = s === 4 ? STYLE.NIGHT_NA : LEVELS[s];
      put(L, i, px, py, style, delay);
    };
    if (yr === 2025) {
      const order = d3.range(N).sort((a, b) => state25(a) - state25(b) || a - b);
      order.forEach((i, k) => place(i, state25(i), .15 + .7 * (state25(i) / 5) + .1 * (k / N)));
    } else {
      const o = old.byYear[yr];
      let i = o.start;
      o.states.forEach((cnt, s) => { for (let q = 0; q < cnt; q++) place(i++, s, 0); });
    }
    info.buildings.push({ year: yr, n: d3.sum(counts[yr]), x: left, w: C * p, annexX, annexW: A * p, top: TOP, h: R * p,
      levels: counts[yr] });
    x = annexX + A * p + GAP;
  });
  if (reader) {
    const b = info.buildings[2];
    put(L, YOU, b.annexX + b.annexW / 2, TOP - 16, STYLE.YOU_NIGHT, .9);
  } else put(L, YOU, 960, -100, STYLE.HIDDEN);
  return info;
}

/* The 2023 and 2024 crowds, rebuilt from the counts in ai_trends.csv (all respondents). */
export function oldCrowds(S, N) {
  const byYear = {};
  let start = N + 1;
  for (const yr of [2023, 2024]) {
    const a = S.ai.find(d => d.country === 'All respondents' && d.year === yr);
    const trusts = Math.round(a.trust_pct * a.trust_answered_n / 100);
    // users who trust, users who do not, users who skipped trust, non-users, skipped the use question
    const states = [trusts, a.trust_answered_n - trusts, a.users_n - a.trust_answered_n, a.use_answered_n - a.users_n,
      a.respondents_n - a.use_answered_n];
    byYear[yr] = { start, total: a.respondents_n, states };
    start += a.respondents_n;
  }
  return { byYear, total: byYear[2023].total + byYear[2024].total };
}
