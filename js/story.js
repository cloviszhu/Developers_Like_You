/* The story: scroll position -> story time -> what every dot, the camera and the overlay show.

   Story time works as on the current page: scrolling advances time, passages that only hold still get less
   scroll distance (HOLDS), ?t=<seconds> freezes one moment. Time moves toward the scroll target with a speed
   limit that grows with the distance, so one wheel notch plays smoothly and a long jump (End key, scrollbar)
   still arrives in under a second. Presenter keys step between beats. */

import { loadStory, ROLE_NAMES, ROLE_ANSWERS, COUNTRY_NAMES, HEAT_BANDS } from './people.js';
import { createDots, dotAt } from './gl.js';
import { buildLayouts, oldCrowds, styleTable, STYLE, PAY_GEOM } from './layouts.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), canvas = $('gl');
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const P01 = (t, a, d) => cl((t - a) / d);
const eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const eo = x => 1 - Math.pow(1 - x, 3);
const fmt = d3.format(',');
const css = getComputedStyle(document.documentElement);
const tok = n => css.getPropertyValue('--' + n).trim();
const NS = 'http://www.w3.org/2000/svg';
const params = new URLSearchParams(location.search);

/* ---------------- timeline ---------------- */
const T = {
  zoomA: 2.5, zoomB: 9, crowdA: 10.5, crowdB: 16.5, ask: 19.2, GATE: 20.5,
  youA: 20.5, youB: 23.5, towA: 27, towB: 33.5, payA: 39.5, payB: 46, nightA: 52, nightB: 58.5, END: 67
};
const HOLDS = [[0, 2.5], [9, 10.5], [16.5, 20.5], [23.5, 27], [33.5, 39.5], [46, 52], [58.5, 67]];
const BEATS = [0, 9, 16.5, T.GATE, 23.5, 33.5, 46, 58.5, T.END];
const PX_PER_SEC = 150, HOLD_W = .4, STEP = .05;
const NSTEP = Math.round(T.END / STEP);
const cum = new Float64Array(NSTEP + 1);
for (let i = 0; i < NSTEP; i++) {
  const tm = (i + .5) * STEP;
  cum[i + 1] = cum[i] + (HOLDS.some(([a, b]) => tm >= a && tm < b) ? HOLD_W : 1) * STEP * PX_PER_SEC;
}
const TOTAL = cum[NSTEP];
function timeAtScroll(y) {
  if (y <= 0) return 0;
  if (y >= TOTAL) return T.END;
  let lo = 0, hi = NSTEP;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= y) lo = m; else hi = m; }
  return (lo + (y - cum[lo]) / (cum[lo + 1] - cum[lo])) * STEP;
}
function scrollAtTime(tm) {
  const x = cl(tm / STEP, 0, NSTEP), i = Math.min(NSTEP - 1, Math.floor(x));
  return cum[i] + (x - i) * (cum[i + 1] - cum[i]);
}

/* ---------------- stage fit (as on the current page) ---------------- */
let fitS = 1;
function fit() {
  const W = document.documentElement.clientWidth, H = innerHeight;
  fitS = Math.min(W / 1920, H / 1080);
  stage.style.transform = `translate(${(W - 1920 * fitS) / 2}px,${(H - 1080 * fitS) / 2}px) scale(${fitS})`;
  $('space').style.height = (TOTAL + innerHeight) + 'px';
  // below 1280 x 720 the dots fall under one device pixel on a 1x screen
  $('small').hidden = !(W < 1280 || H < 720);
}

function notice(msg) {
  const n = $('notice');
  n.innerHTML = msg;
  n.hidden = false;
}

/* ---------------- start ---------------- */
let S, old, L, dots, reader = null, info;
const FONT = .68;                                 // file text size, in rows (world units)
const FILE_Z1 = .68, FILE_C1 = [960, 540 + 115 / .68];   // whole file: 1,771 x 1,000 world -> above the caption

async function main() {
  fit();
  addEventListener('resize', () => { fit(); dirty = true; });
  try {
    S = await loadStory();
  } catch (e) {
    console.error(e);
    notice(location.protocol === 'file:'
      ? 'This page loads its data with <code>d3.csv</code>, which browsers block on <code>file://</code>. Run <code>python -m http.server</code> in this folder and open <code>http://localhost:8000/next.html</code>.'
      : 'The survey data in <code>data/</code> could not be loaded: ' + e.message);
    return;
  }
  if (S.checks.some(c => !c.ok)) {
    // usually a stale cached data file next to rebuilt ones: say so, but keep the story readable
    notice('Some data files on this page disagree with each other (often an old cached copy). Reload the page; details are in the browser console.');
  }
  old = oldCrowds(S, S.N);
  try {
    dots = createDots(canvas, S.N + 1 + old.total);
  } catch (e) {
    console.error(e);
    notice('This story draws one dot for each of 49,191 people with WebGL2, which this browser does not provide.');
    return;
  }
  adv = measureAdvance() * FONT;
  const preset = readerFromParams();
  setReader(preset, true);
  buildOverlay();
  const meta = new Float32Array(L.count * 4);
  for (let i = 0; i < S.N; i++) meta[i * 4] = Math.max(0, S.P.country[i]);
  dots.meta(meta);
  if (still !== null) cur = +still;
  else cur = timeAtScroll(scrollY);
  document.body.classList.add('ready');
  requestAnimationFrame(frame);
}

let adv = .41;
function measureAdvance() {
  const s = document.createElement('span');
  s.style.cssText = 'position:absolute;visibility:hidden;font:100px var(--mono);white-space:pre';
  s.textContent = '0'.repeat(50);
  document.body.appendChild(s);
  const w = s.getBoundingClientRect().width / 50 / 100;
  s.remove();
  return w || .6;
}

/* ---------------- the reader ---------------- */
function readerFromParams() {
  if (!params.has('role') && !(still !== null && +still > T.GATE)) return null;
  const role = cl(parseInt(params.get('role') ?? '0', 10) || 0, 0, 6);
  const years = cl(parseInt(params.get('years') ?? '2', 10) || 0, 0, 50);
  const country = cl(parseInt(params.get('home') ?? '1', 10) || 1, 1, 6);     // ?country= stays for the switch
  return { role, years, country };
}

function setReader(r, first) {
  reader = r ? { ...r, near: S.nearestOf(r.role, r.country, r.years) } : null;
  const built = buildLayouts(S, reader, old, { adv });
  L = built;
  for (const [name, data] of Object.entries(built.layouts)) dots.layout(name, data);
  info = built;
  if (!first) { buildAnnotations(); updateRow(); }
  dirty = true;
}

/* ---------------- overlay ---------------- */
const fileEl = $('file'), ann = $('ann');
let fileLines = [];
function csvLine(r) {
  return d3.csvFormatRows([['ResponseId', 'DevType', 'WorkExp', 'Country', 'LanguageWantToWorkWith', 'AISelect', 'AIAcc'].map(k => r[k])]);
}
const HEADER = 'ResponseId,DevType,WorkExp,Country,LanguageWantToWorkWith,AISelect,AIAcc';

function buildOverlay() {
  fileLines = [{ y: -1, text: HEADER, head: true }].concat(S.fileHead.map((r, i) => ({ y: i, text: csvLine(r) })));
  fileEl.innerHTML = '';
  fileLines.forEach(l => {
    const d = document.createElement('div');
    d.className = 'fl' + (l.head ? ' head' : '');
    d.textContent = l.text;
    fileEl.appendChild(d);
    l.el = d;
  });
  buildQuestions();
  buildAnnotations();
  updateRow();
}

/* questions: role, whole years of professional work (the survey's own format), country */
function buildQuestions() {
  const q = $('q');
  const roles = ROLE_ANSWERS.map((a, i) => `<label class="opt"><input type="radio" name="role" value="${i}" ${i === 0 ? 'checked' : ''}><span>${i === 6 ? 'Something else' : a}</span></label>`).join('');
  const countries = COUNTRY_NAMES.slice(1).map((c, i) => `<label class="opt"><input type="radio" name="country" value="${i + 1}" ${i === 0 ? 'checked' : ''}><span>${c}</span></label>`).join('');
  q.querySelector('.roles').innerHTML = roles;
  q.querySelector('.countries').innerHTML = countries;
  const yr = q.querySelector('input[name=years]'), out = q.querySelector('output');
  const show = () => { out.textContent = +yr.value === 0 ? '0 — none yet' : yr.value + (+yr.value === 1 ? ' year' : ' years'); };
  yr.addEventListener('input', show); show();
  q.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(q);
    setReader({ role: +f.get('role'), years: +f.get('years'), country: +f.get('country') });
    q.querySelector('button').blur();
    scrollTo({ top: scrollAtTime(T.youB) });          // the story clock plays the drop-in on its way there
  });
}

const svg = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };
const groups = {};
function buildAnnotations() {
  ann.innerHTML = '';
  for (const k of ['towers', 'pay', 'night', 'marks']) groups[k] = svg('g', { class: 'g-' + k }, ann);
  buildTowerLabels(groups.towers);
  buildPayLabels(groups.pay);
  buildNightLabels(groups.night);
  // rings around single dots: the reader and their nearest row
  const m = groups.marks;
  // each ring sits on a wider ring in the ground colour, so it reads on a dense crowd
  marks.you = svg('g', { class: 'mark you' }, m);
  svg('circle', { r: 9, class: 'halo' }, marks.you);
  svg('circle', { r: 9 }, marks.you);
  marks.youT = svg('text', { x: 14, y: 4 }, marks.you);
  marks.near = svg('g', { class: 'mark near' }, m);
  svg('circle', { r: 8, class: 'halo' }, marks.near);
  svg('circle', { r: 8 }, marks.near);
  marks.nearT = svg('text', { x: -13, y: 4, 'text-anchor': 'end' }, marks.near);
  marks.youT.textContent = 'you';
  marks.nearT.textContent = reader && reader.near ? '#' + reader.near.id : '';
  marks.lead = svg('path', { class: 'lead' }, m);
  buildNearCard();
}
const marks = {};

function buildTowerLabels(g) {
  const ti = info.towerInfo;
  const roles = ['Full-stack', 'Back-end', 'Front-end', 'Architect', 'Desktop / enterprise'];
  const x0 = ti.centers[0] - ti.widths[0] / 2 - 34;
  HEAT_BANDS.forEach(([lab], b) => {
    svg('text', { x: x0, y: ti.floorY(b) - ti.floorH / 2 + 5, class: 'axis', 'text-anchor': 'end' }, g).textContent = lab;
  });
  svg('text', { x: x0, y: ti.floorY(7) - ti.floorH - 16, class: 'axis head', 'text-anchor': 'end' }, g).textContent = 'years';
  svg('line', { x1: x0 + 12, x2: 1840, y1: ti.base + 2, y2: ti.base + 2, class: 'ground' }, g);
  roles.forEach((r, i) => {
    svg('text', { x: ti.centers[i], y: ti.base + 27, class: 'label', 'text-anchor': 'middle' }, g).textContent = r;
    // the share of the role on each floor (role_experience_2025.csv), written on floors wide enough to hold it
    const cells = S.heat.filter(d => d.role_order === i);
    const peak = d3.greatest(cells, d => d.pct);
    cells.forEach(c => {
      const f = ti.floors.find(d => d.r === i && d.b === c.band_order);
      if (!f || f.w < 44 || f.h < 13) return;
      svg('text', { x: f.x, y: f.y - Math.min(f.h, ti.floorH) / 2 + 5, class: 'in' + (c === peak ? ' peak' : ''), 'text-anchor': 'middle' }, g)
        .textContent = Math.round(c.pct) + '%';
    });
  });
  penLabels(g, ti.pens);
}

/* pen labels sit above their pen; a label that would run into an earlier one moves up a line */
function penLabels(g, pens) {
  const ends = [];                                   // right end of the last label on each line
  pens.forEach(p => {
    if (!p.n) return;
    const text = `${p.label} · ${fmt(p.n)}`, w = text.length * 8.5;
    const x = Math.min(p.x, 1880 - w);                // near the right edge, the label shifts left
    let line = 0;
    while (ends[line] !== undefined && x < ends[line] + 14) line++;
    ends[line] = x + w;
    const y = p.y - 9 - line * 18;
    svg('text', { x, y, class: 'pen' + (p.na ? ' na' : '') }, g).textContent = text;
    if (line || x !== p.x) svg('line', { x1: p.x + 1, x2: p.x + 1, y1: y + 4, y2: p.y - 3, class: 'tick' }, g);
  });
}

function buildPayLabels(g) {
  const pi = info.payInfo, { LEFT, RIGHT, TOP, BOTTOM } = PAY_GEOM;
  const name = S.scopeName(pi.country);
  const rows = S.pay.filter(d => d.country === name);
  pi.y.ticks(5).forEach(v => {
    svg('line', { x1: LEFT - 20, x2: RIGHT, y1: pi.y(v), y2: pi.y(v), class: 'grid' }, g);
    svg('text', { x: LEFT - 28, y: pi.y(v) + 5, class: 'axis', 'text-anchor': 'end' }, g).textContent = v === 0 ? '$0' : '$' + v / 1000 + 'K';
  });
  // middle half of answers as a shaded riser, the median as a tread, steps joined
  let path = '';
  rows.forEach((d, b) => {
    const cx = LEFT + pi.colW * (b + .5), w = pi.colW * .78;
    if (d.displayed) {
      svg('rect', { x: cx - w / 2, y: pi.y(Math.min(d.q3, pi.limit)), width: w, height: pi.y(d.q1) - pi.y(Math.min(d.q3, pi.limit)), class: 'iqr' }, g);
      path += (path ? 'L' : 'M') + (cx - w / 2) + ',' + pi.y(d.median) + 'L' + (cx + w / 2) + ',' + pi.y(d.median);
    }
    svg('text', { x: cx + w / 2 + 6, y: pi.y(d.median) + 5, class: 'val' }, g).textContent = d.displayed ? '$' + Math.round(d.median / 1000) + 'K' : `n = ${d.n}`;
    svg('text', { x: cx, y: BOTTOM + 30, class: 'label', 'text-anchor': 'middle' }, g).textContent = d.band;
    svg('text', { x: cx, y: BOTTOM + 52, class: 'axis', 'text-anchor': 'middle' }, g).textContent = 'n = ' + fmt(d.n);
  });
  svg('path', { d: path, class: 'tread' }, g);
  svg('text', { x: LEFT + 6 - 28, y: BOTTOM + 30, class: 'axis head', 'text-anchor': 'end' }, g).textContent = 'years';
  if (pi.above) svg('text', { x: RIGHT, y: TOP - 30, class: 'axis', 'text-anchor': 'end' }, g).textContent = `${fmt(pi.above)} above $${pi.limit / 1000}K stand on the top row`;
  $('pay-h').textContent = `Pay in ${name}, by years of work`;
  $('pay-p').textContent = payNote(rows) +
    ' Each dot is one professional developer at their pay; the line is the median, the shaded band the middle half of answers.';
  penLabels(g, pi.pens);
}

/* The pay caption, by the rule in PROVENANCE (pay_by_experience_2025.csv): a last band with under 30 answers
   stops the steps; a median that still rises after 11-20 years is named; otherwise it peaks, then levels off. */
const kUSD = v => '$' + Math.round(v / 1000) + 'K';
function payNote(rows) {
  const last = rows[rows.length - 1], mid = rows[rows.length - 2], before = rows[rows.length - 3];
  if (!last.displayed) return `The ${last.band} band has ${last.n} answers, too few for a median, so the steps stop at ${mid.band} years.`;
  if (last.median > mid.median) return `The median still rises after ${mid.band} years, more slowly: ${kUSD(before.median)}, ${kUSD(mid.median)}, ${kUSD(last.median)}.`;
  return `The median climbs until ${mid.band} years, then levels off.`;
}

function buildNightLabels(g) {
  const ni = info.nightInfo;
  const labels = ['trust the output', 'do not trust it', 'NA · AIAcc', 'do not use AI tools', 'NA · AISelect'];
  ni.buildings.forEach((b, j) => {
    const a = S.ai.find(d => d.country === 'All respondents' && d.year === b.year);
    svg('text', { x: b.x, y: b.top - 52, class: 'year' }, g).textContent = b.year;
    svg('text', { x: b.x, y: b.top - 24, class: 'axis' }, g).textContent = `${fmt(b.n)} people`;
    svg('text', { x: b.x, y: b.top + b.h + 32, class: 'val lit' }, g).textContent = `use: ${a.adoption_pct.toFixed(1)}%`;
    svg('text', { x: b.x, y: b.top + b.h + 56, class: 'val warm' }, g).textContent = `trust: ${a.trust_pct.toFixed(1)}%`;
    svg('text', { x: b.annexX, y: b.top + b.h + 32, class: 'axis' }, g).textContent = b.annexW > 40 ? 'skipped' : '';
    // the second reading: skipped answers counted as non-users (users_n / respondents_n)
    if (b.year === 2025) svg('text', { x: b.x, y: b.top + b.h + 80, class: 'axis' }, g).textContent =
      `${(100 - 100 * a.use_answered_n / a.respondents_n).toFixed(1)}% skipped; counting them as non-users, use is ${(100 * a.users_n / a.respondents_n).toFixed(1)}%`;
    // the level key, beside the 2025 building and its annex
    if (j !== 2) return;
    const C = b.w / ni.p;
    let acc = 0;
    b.levels.slice(0, 4).forEach((n, s) => {
      const y0 = b.top + b.h - Math.ceil(acc / C) * ni.p;
      acc += n;
      const y1 = b.top + b.h - Math.ceil(acc / C) * ni.p;
      svg('text', { x: b.annexX + b.annexW + 16, y: Math.max(b.top + 40, (y0 + y1) / 2 + 5), class: 'axis key k' + s }, g)
        .textContent = `${labels[s]} · ${fmt(n)}`;
    });
    svg('text', { x: b.annexX + b.annexW + 16, y: b.top + 18, class: 'axis key k4' }, g).textContent = `${labels[4]} · ${fmt(b.levels[4])}`;
  });
}

function buildNearCard() {
  const c = $('nearcard');
  if (!reader || !reader.near) { c.innerHTML = ''; return; }
  const r = reader.near.row;
  const cols = HEADER.split(',');
  c.innerHTML = `<div class="k">your nearest row</div><table>${cols.map(k => `<tr><th>${k}</th><td></td></tr>`).join('')}</table><p></p>`;
  c.querySelectorAll('td').forEach((td, i) => { td.textContent = r[cols[i]]; });      // survey text, never parsed as HTML
  c.querySelector('p').textContent = 'A real respondent with your role and country and the closest years of work' +
    (reader.years === 0 ? ' (for 0 years: someone who left WorkExp blank, as the question asks)' : '') +
    '; the lowest row number on a tie.' + (reader.near.match ? ' Nobody in the file has your role in your country, so the country was dropped.' : '') +
    ' This dot is ringed in every chapter.';
}

/* the reader's row, pinned at the bottom */
function updateRow() {
  const el = $('row');
  if (!reader) { el.innerHTML = ''; return; }
  const cells = [
    ['ResponseId', '49192'],
    ['DevType', reader.role === 6 ? 'Something else' : ROLE_ANSWERS[reader.role]],
    ['WorkExp', reader.years === 0 ? 'NA' : String(reader.years)],
    ['Country', COUNTRY_NAMES[reader.country]],
    ['LanguageWantToWorkWith', '…'],
    ['AISelect', '…'],
    ['AIAcc', '…']
  ];
  el.innerHTML = `<table><tr>${cells.map(c => `<th data-c="${c[0]}">${c[0]}</th>`).join('')}</tr><tr>${cells.map(c => `<td data-c="${c[0]}"></td>`).join('')}</tr></table>`;
  el.querySelectorAll('td').forEach((td, i) => { td.textContent = cells[i][1]; });
}

/* ---------------- captions ---------------- */
// [from, to, element id] — opacity follows story time
const CAPS = [
  ['cap-file', .4, T.zoomA + 2.5],
  ['cap-rows', T.zoomB - .5, T.crowdA + 2],
  ['cap-dots', T.crowdA + 3.2, T.crowdB + .6],
  ['cap-goal', T.crowdB + .2, T.ask + .3],
  ['cap-you', T.youA + .8, T.towA],
  ['cap-tow', T.towA + 3.5, T.towB + 6],
  ['cap-pay', T.payA + 3.5, T.payB + 6],
  ['cap-night', T.nightA + 3.5, T.END + 1]
];
function caps(t) {
  for (const [id, a, b] of CAPS) {
    const e = $(id);
    const o = Math.min(eo(P01(t, a, .7)), 1 - P01(t, b - .6, .6));
    e.style.opacity = o;
    e.style.transform = `translateY(${(1 - eo(P01(t, a, .7))) * 14}px)`;
    e.style.visibility = o > .001 ? 'visible' : 'hidden';
  }
}

/* ---------------- scenes ---------------- */
function scene(t) {
  const all = S.N + 1, everyone = L.count;
  if (t < T.crowdA) {
    // the file: hold close on the first rows, then pull back until every row is a line
    const z0 = 26, z1 = FILE_Z1, u = eio(P01(t, T.zoomA, T.zoomB - T.zoomA));
    const z = Math.exp(Math.log(z0) + (Math.log(z1) - Math.log(z0)) * u);
    // close up: the file's left edge at x = 80 and its header line at y = 96 on the stage
    const c1 = FILE_C1, c0 = [L.file.x + 880 / z0, L.file.y - .5 + 444 / z0];
    const f = (z - z1) / (z0 - z1);
    return { a: 'file', b: 'file', k: 1, cam: [c1[0] + (c0[0] - c1[0]) * f, c1[1] + (c0[1] - c1[1]) * f, z], n: all };
  }
  const cam = [960, 540, 1];
  if (t < T.youA || !reader) {
    // the camera eases from the whole file back to zoom 1 while the rows fold into the crowd
    const u = eio(P01(t, T.crowdA, T.crowdB - T.crowdA));
    const zc = FILE_Z1 + (1 - FILE_Z1) * u;
    return { a: 'file', b: 'crowd', k: P01(t, T.crowdA, T.crowdB - T.crowdA), spread: .6, arc: .3,
      cam: [960, FILE_C1[1] + (540 - FILE_C1[1]) * u, zc], n: all };
  }
  if (t < T.towA) return { a: 'crowd', b: 'crowdYou', k: P01(t, T.youA, 2.2), spread: .1, arc: .1, cam, n: all };
  if (t < T.payA) return { a: 'crowdYou', b: 'towers', k: P01(t, T.towA, T.towB - T.towA), spread: .6, arc: .25, cam, n: all };
  if (t < T.nightA) return { a: 'towers', b: 'pay', k: P01(t, T.payA, T.payB - T.payA), spread: .55, arc: .25, cam, n: all };
  return { a: 'pay', b: 'night', k: P01(t, T.nightA, T.nightB - T.nightA), spread: .55, arc: .2, cam, n: everyone };
}

function render(t) {
  const f = scene(t);
  const night = eio(P01(t, T.nightA, 3.2));
  // night falls on a layer of its own: changing its opacity costs nothing, while changing the page's
  // background or text colour every frame makes the browser repaint all the text (measured: 30 ms a frame).
  $('nightbg').style.opacity = night;
  stage.classList.toggle('dark', night > .5);

  // file text: readable only when the camera is close
  const z = f.cam[2];
  const textA = f.a === 'file' && f.b === 'file' ? cl((z - 7) / 5) : 0;
  const styles = styleTable(tokens);
  styles.col[STYLE.LINE * 4 + 3] = .5 * (1 - textA);
  dots.draw({ ...f, styles, lineH: .42, lineMax: 36, clear: [0, 0, 0, 0] });

  fileEl.style.opacity = textA;
  fileEl.style.visibility = textA > .001 ? 'visible' : 'hidden';
  if (textA > .001) {
    const fs = FONT * z;
    fileLines.forEach(l => {
      const yc = (L.file.y + l.y + .5 - f.cam[1]) * z + 540;
      l.el.style.transform = `translate(${(L.file.x - f.cam[0]) * z + 960}px,${yc - z / 2}px)`;
      l.el.style.fontSize = fs + 'px';
      l.el.style.lineHeight = z + 'px';
    });
  }
  $('tab').style.opacity = 1 - P01(t, T.crowdA, 1.5);
  $('counter').style.opacity = P01(t, T.zoomB - .8, .8);

  caps(t);
  const q = $('q');
  const qa = reader ? 1 - P01(t, T.youA, .4) : P01(t, T.ask, .8);
  q.style.opacity = qa; q.style.visibility = qa > .01 ? 'visible' : 'hidden';
  q.classList.toggle('hit', qa > .5 && !reader);
  $('gate').style.opacity = !reader && t >= T.GATE - .05 && atGateTries > 0 ? 1 : 0;

  // annotation groups: on while their scene holds
  const on = (a, b) => Math.min(P01(t, a, .6), 1 - P01(t, b, .5));
  groups.towers.style.opacity = on(T.towB - .6, T.payA);
  groups.pay.style.opacity = on(T.payB - .6, T.nightA);
  groups.night.style.opacity = on(T.nightB - .6, T.END + 1);
  $('nearcard').style.opacity = reader ? on(T.youB - .5, T.towA) : 0;
  $('row').style.opacity = reader ? P01(t, T.youA + 1, .8) : 0;
  $('row').querySelectorAll('[data-c]').forEach(c => {
    const k = c.dataset.c;
    const sel = (k === 'WorkExp' && t >= T.towA && t < T.payA) || ((k === 'AISelect' || k === 'AIAcc') && t >= T.nightA);
    c.classList.toggle('sel', sel);
  });

  // rings around the reader and their nearest row, following their dots
  placeMark(marks.you, L.YOU, f, reader && t >= T.youA + .6 ? 1 : 0);
  placeMark(marks.near, L.nearIdx, f, reader && L.nearIdx >= 0 && t >= T.youA + 1.4 ? 1 : 0);
  const cardA = +$('nearcard').style.opacity;
  if (marks.lead && cardA > .01 && marks.near.style.opacity === '1') {
    const [x, y] = marks.near.getAttribute('transform').match(/[-\d.]+/g).map(Number);
    marks.lead.setAttribute('d', `M${1364},${292}H${1330}L${x + 9},${y}`);
    marks.lead.style.opacity = cardA;
  } else if (marks.lead) marks.lead.style.opacity = 0;
}
let tokens;

function placeMark(g, i, f, vis) {
  if (!g || i < 0 || !vis) { if (g) g.style.opacity = 0; return; }
  const A = L.layouts[f.a], B = L.layouts[f.b];
  const [x, y] = dotAt(A, B, i, f.k, f.spread ?? .5, f.arc ?? .25);
  const z = f.cam[2];
  g.setAttribute('transform', `translate(${(x - f.cam[0]) * z + 960},${(y - f.cam[1]) * z + 540})`);
  g.style.opacity = 1;
}

/* ---------------- loop ---------------- */
const still = params.get('t');
let cur = 0, last = -1, dirty = true, prev = performance.now(), atGateTries = 0;
const perf = { frames: [], avg: 0, max: 0 };
window.__perf = perf;
function frame(now) {
  const dt = Math.min(.1, (now - prev) / 1000); prev = now;
  let target = still !== null ? +still : timeAtScroll(scrollY);
  if (!reader && still === null && target > T.GATE) { target = T.GATE; }
  // story time eases toward the scroll target. The rate grows with the gap: a wheel notch (under a second of
  // story) plays over a few dozen frames; a long jump (End key, scrollbar) arrives in a fraction of a second.
  // A minimum speed keeps the last part of the ease from dragging.
  const d = target - cur, ad = Math.abs(d);
  if (ad < 1e-3) cur = target;
  else {
    const rate = 8 + .6 * ad;                          // per second
    const step = Math.max(ad * (1 - Math.exp(-rate * dt)), Math.min(ad, .6 * dt));
    cur += Math.sign(d) * step;
  }
  if (cur !== last || dirty) {
    const t0 = performance.now();
    render(cur);
    const ms = performance.now() - t0;
    perf.frames.push(dt * 1000); if (perf.frames.length > 120) perf.frames.shift();
    perf.avg = d3.mean(perf.frames); perf.max = d3.max(perf.frames); perf.cpu = ms;
    last = cur; dirty = false;
  }
  requestAnimationFrame(frame);
}

// before the reader answers, the story waits at the questions
addEventListener('scroll', () => {
  if (!reader && still === null && scrollY > scrollAtTime(T.GATE) + 4) {
    atGateTries++;
    scrollTo(0, scrollAtTime(T.GATE));
  }
}, { passive: true });

// presenter keys: step between beats
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('form')) return;
  const next = ['ArrowRight', 'PageDown', ' '].includes(e.key), prevK = ['ArrowLeft', 'PageUp'].includes(e.key);
  if (!next && !prevK) return;
  e.preventDefault();
  const now = timeAtScroll(scrollY);
  const b = next ? BEATS.find(x => x > now + .05) : [...BEATS].reverse().find(x => x < now - .05);
  if (b !== undefined) scrollTo({ top: scrollAtTime(b) });
});

tokens = {
  ink: tok('ink'), na: tok('na'), you: tok('you'), dark: tok('dark'), lit: tok('lit'), warm: tok('warm'),
  nightNa: tok('night-na')
};
main();

// for checking in the browser console: story time of the current frame and the scroll position of a moment
window.__story = { now: () => cur, scrollAtTime, timeAtScroll, T };
