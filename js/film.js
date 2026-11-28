/* Developers Like You — the film.

   One camera moves through one world of 49,191 lights (and, at night, the 154,621 people of 2023 and 2024).
   Story time follows the scroll position (or the presenter keys); every scene is a function of story time.
   Each printed number comes from the aggregate tables or is counted from people_2025.csv (see PROVENANCE). */

import { loadStory, ROLE_ANSWERS, COUNTRY_NAMES, HEAT_BANDS, PAY_BANDS, NONE } from './people.js';
import { buildLayouts, oldCrowds, PAY_GEOM } from './layouts.js';
import { createWorld, lookAt, stageCam, project, dotAt } from './gl3.js';
import { filmStyles, toWorld, place, frontTurn, GROUND, K, CROWD, WALL_Z } from './world.js';

const $ = id => document.getElementById(id);
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const P01 = (t, a, d) => cl((t - a) / d);
const eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const sio = x => .5 - Math.cos(Math.PI * cl(x)) / 2;               // gentle in-out, for cameras
const fmt = d3.format(',');
const pct = v => Math.round(v) + '%';
const tok = n => getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim();
const params = new URLSearchParams(location.search);
const still = params.get('t');

/* ---------------- the timeline (story seconds) ---------------- */
const T = {
  GATE: 1.5,
  row: 1.5, typeA: 2.2, typeB: 3.8, pullA: 6, pullB: 12, fallA: 13, fallB: 21,
  eye: 21, rack: 22.5, craneA: 25.5, craneB: 31.5, towA: 34, towB: 42, tiltA: 45, tiltB: 49,
  payA: 51.5, payB: 59.5, nightA: 63, nightB: 71, dolly: [71, 75, 79], endA: 84, endB: 90, END: 98
};
const HOLDS = [[0, T.GATE], [3.8, 6], [12, 13], [21, 25.5], [31.5, 34], [42, 45], [49, 51.5], [59.5, 63],
  [72, 74], [76, 78], [80, 84], [90, 98]];
const BEATS = [0, T.GATE, 6, 13, 21, 22.5, 25.5, 34, 42, 45, 51.5, 63, 71, 75, 79, 84, 90];
const NOTES = {
  0: 'Start on a plain survey form. Ask the room: how many years of professional work do you have? Most of us: zero. Type it.',
  1.5: 'The survey asks people with zero years to leave the box blank. So most students in this room are NA in this file. Your row is added at the bottom.',
  6: '49,191 rows above you. Each row is one person who answered the 2025 Stack Overflow survey.',
  13: 'Watch the rows fall. From here on, every person is one light. Nobody is ever removed: if a chart leaves people out, they stand beside it, counted.',
  21: 'This is where you stand: the next row, on the edge of the crowd.',
  22.5: 'Let the focus pull out to the crowd. Read the number of people like you.',
  25.5: 'One of them is a real person matched to your answers: same role, same country, closest years. We follow them through every chapter.',
  34: 'Careers as buildings: each role is a tower, each floor a band of years of work. Floor widths are head counts.',
  42: 'Most people stand on the lower floors. A tower is many people at different stages, not one person climbing.',
  45: 'Look up. The top floors are nearly empty.',
  51.5: 'Pay, one country at a time, because dollars are not comparable across countries. Each light is one professional developer at their pay.',
  63: 'Night. Three crowds: 2023, 2024 and 2025, each at true size. A light that is on uses AI tools; a warm light also trusts what they produce.',
  71: '2023.',
  75: '2024.',
  79: '2025. Every year, more screens light up; fewer people trust them. The grey annex: those who skipped the question.',
  84: 'Back to the file. Your row is still there.',
  90: 'Next year the survey asks again. Leave it here.'
};
const PX_PER_SEC = 150, HOLD_W = .4, STEP = .05, NSTEP = Math.round(T.END / STEP);
const cum = new Float64Array(NSTEP + 1);
for (let i = 0; i < NSTEP; i++) {
  const tm = (i + .5) * STEP;
  cum[i + 1] = cum[i] + (HOLDS.some(([a, b]) => tm >= a && tm < b) ? HOLD_W : 1) * STEP * PX_PER_SEC;
}
const TOTAL = cum[NSTEP];
const timeAtScroll = y => {
  if (y <= 0) return 0;
  if (y >= TOTAL) return T.END;
  let lo = 0, hi = NSTEP;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= y) lo = m; else hi = m; }
  return (lo + (y - cum[lo]) / (cum[lo + 1] - cum[lo])) * STEP;
};
const scrollAtTime = tm => { const x = cl(tm / STEP, 0, NSTEP), i = Math.min(NSTEP - 1, Math.floor(x)); return cum[i] + (x - i) * (cum[i + 1] - cum[i]); };

/* ---------------- stage fit ---------------- */
const stage = $('stage');
function fit() {
  const W = document.documentElement.clientWidth, H = innerHeight, s = Math.min(W / 1920, H / 1080);
  stage.style.transform = `translate(${(W - 1920 * s) / 2}px,${(H - 1080 * s) / 2}px) scale(${s})`;
  $('space').style.height = (TOTAL + innerHeight) + 'px';
  $('small').hidden = !(W < 1280 || H < 720);
}
const notice = msg => { $('notice').textContent = msg; $('notice').hidden = false; };

/* ---------------- data, reader, world ---------------- */
let S, old, L2, world, reader = null, W3 = {}, info = {};

async function main() {
  fit();
  addEventListener('resize', () => { fit(); dirty = true; });
  try { S = await loadStory(); } catch (e) {
    console.error(e);
    notice(location.protocol === 'file:' ? 'Run python -m http.server in this folder and open http://localhost:8000/film.html (browsers block d3.csv on file://).' : 'The survey data could not be loaded: ' + e.message);
    return;
  }
  if (S.checks.some(c => !c.ok)) notice('Some data files disagree with each other (often an old cached copy). Reload the page; details are in the console.');
  old = oldCrowds(S, S.N);
  try { world = createWorld($('gl'), S.N + 1 + old.total); } catch (e) {
    console.error(e); notice('This film draws 49,191 people with WebGL2, which this browser does not provide.'); return;
  }
  const meta = new Float32Array((S.N + 1 + old.total) * 4);
  for (let i = 0; i < S.N; i++) meta[i * 4] = Math.max(0, S.P.country[i]);
  world.meta(meta);
  buildForm();
  const preset = readerFromParams();
  if (preset) setReader(preset); else setReader(null);
  cur = still !== null ? +still : timeAtScroll(scrollY);
  document.body.classList.add('ready');
  requestAnimationFrame(frame);
}

function readerFromParams() {
  if (!params.has('role') && !(still !== null && +still > T.GATE)) return null;
  const role = cl(parseInt(params.get('role') ?? '0', 10) || 0, 0, 6);
  const years = cl(parseInt(params.get('years') ?? '0', 10) || 0, 0, 50);
  const country = cl(parseInt(params.get('home') ?? '1', 10) || 1, 1, 6);
  return { role, years, country };
}

function setReader(r) {
  reader = r ? { ...r, near: S.nearestOf(r.role, r.country, r.years) } : null;
  L2 = buildLayouts(S, reader || { role: 0, years: 0, country: 1 }, old, { adv: measureAdvance() * .68 });
  const lay = L2.layouts, N = S.N;
  // the crowd turns so that the reader's place on the rim faces the camera
  const turn = frontTurn(lay.crowdYou[N * 4], lay.crowdYou[N * 4 + 1]);
  info.turn = turn;
  info.cams = null;
  W3 = {
    file: toWorld(lay.file, 'file'),
    crowd: toWorld(lay.crowd, 'crowd', { turn }),
    crowdYou: toWorld(lay.crowdYou, 'crowd', { turn }),
    towers: toWorld(lay.towers, 'standing', { base: L2.towerInfo.base, depthScale: 5 }),
    pay: toWorld(lay.pay, 'standing', { base: PAY_GEOM.BOTTOM, depthScale: 5 }),
    night: toWorld(lay.night, 'standing', { base: L2.nightInfo.buildings[0].top + L2.nightInfo.buildings[0].h })
  };
  // the file again at the end: the same wall
  for (const [k, v] of Object.entries(W3)) world.layout(k, v);
  info.youWorld = place.crowd(lay.crowdYou[N * 4], lay.crowdYou[N * 4 + 1], turn);
  buildText();
  dirty = true;
}

let advCache = 0;
function measureAdvance() {
  if (advCache) return advCache;
  const s = document.createElement('span');
  s.style.cssText = 'position:absolute;visibility:hidden;font:100px var(--mono);white-space:pre';
  s.textContent = '0'.repeat(50);
  document.body.appendChild(s);
  advCache = s.getBoundingClientRect().width / 5000 || .6;
  s.remove();
  return advCache;
}

/* ---------------- the form: the survey's own questions, one at a time ---------------- */
function buildForm() {
  const f = $('form');
  const blank = d3.sum(S.P.exp, v => +(v === NONE));
  f.querySelector('.roles').innerHTML = ROLE_ANSWERS.map((a, i) =>
    `<label class="opt"><input type="radio" name="role" value="${i}" ${i === 0 ? 'checked' : ''}><span></span></label>`).join('');
  f.querySelectorAll('.roles span').forEach((s, i) => { s.textContent = i === 6 ? 'Something else' : ROLE_ANSWERS[i]; });
  f.querySelector('.countries').innerHTML = COUNTRY_NAMES.slice(1).map((c, i) =>
    `<label class="opt"><input type="radio" name="home" value="${i + 1}" ${i === 0 ? 'checked' : ''}><span></span></label>`).join('');
  f.querySelectorAll('.countries span').forEach((s, i) => { s.textContent = COUNTRY_NAMES[i + 1]; });
  const pages = [...f.querySelectorAll('.page')];
  let page = 0;
  const show = n => { page = n; pages.forEach((p, i) => p.classList.toggle('on', i === n)); };
  show(0);
  const yrs = f.querySelector('input[name=years]');
  f.querySelector('.next0').addEventListener('click', () => {
    const v = Math.round(+yrs.value || 0);
    if (v <= 0) {
      // the survey's own instruction erases the zero
      yrs.value = '0';
      f.classList.add('blanking');
      $('twist').textContent = `So the survey has no number for you: your answer is NA, like ${fmt(blank)} of the 49,191 people who answered in 2025.`;
      setTimeout(() => { yrs.value = ''; }, 700);
      setTimeout(() => { f.classList.remove('blanking'); show(1); }, 3600);
    } else show(1);
  });
  f.querySelector('.next1').addEventListener('click', () => show(2));
  f.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(f);
    setReader({ role: +fd.get('role'), years: Math.max(0, Math.round(+fd.get('years') || 0)), country: +fd.get('home') });
    f.querySelector('button[type=submit]').blur();
    scrollTo({ top: scrollAtTime(T.typeB + .3) });
  });
}

/* ---------------- text: statements, file rows, labels ---------------- */
const HEADER = 'ResponseId,DevType,WorkExp,Country,LanguageWantToWorkWith,AISelect,AIAcc';
const csvLine = r => d3.csvFormatRows([HEADER.split(',').map(k => r[k])]);
let statements = [], anchors = [], tailLines = [], paths = [];

function readerRow() {
  if (!reader) return '';
  const role = reader.role === 6 ? 'Something else' : ROLE_ANSWERS[reader.role];
  const country = reader.country === 6 ? 'Somewhere else' : { 1: 'Canada', 2: 'United States of America', 3: 'United Kingdom of Great Britain and Northern Ireland', 4: 'Germany', 5: 'India' }[reader.country];
  return d3.csvFormatRows([['49192', role, reader.years === 0 ? 'NA' : String(reader.years), country, '…', '…', '…']]);
}

function bandOf(y) { return HEAT_BANDS.find(b => y >= b[1] && y <= b[2]); }

function buildText() {
  const P = S.P, N = S.N;
  // personal numbers, counted from people_2025.csv
  let like = '';
  if (reader) {
    if (reader.years === 0) like = `${fmt(d3.sum(P.exp, v => +(v === NONE)))} of them left the years box blank, like you.`;
    else {
      const [lab, lo, hi] = bandOf(reader.years);
      let n = 0; for (let i = 0; i < N; i++) if (P.exp[i] >= lo && P.exp[i] <= hi) n++;
      like = `${fmt(n)} of them gave ${lab} years of work, like you.`;
    }
  }
  // the towers: share of the five roles' base above 30 years
  let base = 0, above = 0;
  for (let i = 0; i < N; i++) if (P.role[i] >= 0 && P.role[i] <= 4 && P.exp[i] !== NONE) { base++; if (P.exp[i] > 30) above++; }
  const country = S.scopeName(L2.payInfo.country);
  const payRows = S.pay.filter(d => d.country === country);
  const ai = y => S.ai.find(d => d.country === 'All respondents' && d.year === y);
  const near = reader && reader.near ? reader.near : null;

  statements = [
    { a: T.row + .3, b: T.pullA + .6, cls: 'low', h: 'You are row 49,192.', p: reader && reader.years === 0 ? 'Years of work: NA. The survey asked you to leave it blank.' : 'Added to the bottom of the 2025 file.' },
    { a: T.pullA + 1.5, b: T.fallA + 1, cls: 'low', h: 'Above you: 49,191 rows.', p: 'Each one is a person who answered the 2025 Stack Overflow Developer Survey.' },
    { a: T.eye + .4, b: T.rack + 1.4, cls: 'mid', h: '49,191 people.', p: '' },
    { a: T.rack + 1.2, b: T.craneA + .6, cls: 'mid', h: '', p: like },
    { a: T.craneA + 3, b: T.towA + .5, cls: 'top', h: near ? 'One of them is a lot like you.' : '', p: near ? `Row ${near.id}: same role, same country, the closest years of work.` : '' },
    { a: T.towB - 1.5, b: T.tiltA + .4, cls: 'top', h: 'Every career is a building.', p: 'Each floor is a band of years of work; its width is a head count. Most people stand on the lower floors.' },
    { a: T.tiltA + 2, b: T.tiltB + 2.2, cls: 'top', h: 'The air thins as you climb.', p: `Above 30 years of work: ${(100 * above / base).toFixed(1)}% of the ${fmt(base)} people in these five towers.` },
    { a: T.payB - 1.5, b: T.nightA, cls: 'top', h: payHeadline(payRows, country), p: 'Each light is one professional developer, at their pay. The line is the median; the shaded band, the middle half.' },
    { a: T.dolly[0] + .4, b: T.dolly[1] - .2, cls: 'low', h: `2023 · ${ai(2023).adoption_pct.toFixed(1)}% use AI tools`, p: `${ai(2023).trust_pct.toFixed(1)}% of them trust the output · ${fmt(ai(2023).respondents_n)} people` },
    { a: T.dolly[1] + .4, b: T.dolly[2] - .2, cls: 'low', h: `2024 · ${ai(2024).adoption_pct.toFixed(1)}% use AI tools`, p: `${ai(2024).trust_pct.toFixed(1)}% of them trust the output · ${fmt(ai(2024).respondents_n)} people` },
    { a: T.dolly[2] + .4, b: T.dolly[2] + 3.2, cls: 'low', h: `2025 · ${ai(2025).adoption_pct.toFixed(1)}% use AI tools`, p: `${ai(2025).trust_pct.toFixed(1)}% of them trust the output · ${fmt(ai(2025).respondents_n)} people · ${(100 - 100 * ai(2025).use_answered_n / ai(2025).respondents_n).toFixed(1)}% skipped the question` },
    { a: T.dolly[2] + 3.4, b: T.endA + .4, cls: 'mid', h: 'More screens light up every year.', p: 'Fewer of the people behind them trust what they say.' },
    { a: T.endB - 1, b: T.endB + 2.6, cls: 'low', h: 'Next year, the survey asks again.', p: 'Your row will be in it. What will it say?' }
  ];
  const box = $('statements');
  box.innerHTML = '';
  statements.forEach(s => {
    const d = document.createElement('div');
    d.className = 'st ' + s.cls;
    if (s.h) { const h = document.createElement('h2'); h.textContent = s.h; d.appendChild(h); }
    if (s.p) { const p = document.createElement('p'); p.textContent = s.p; d.appendChild(p); }
    box.appendChild(d); s.el = d;
  });

  // the tail of the file, printed at the start and the end, and the reader's row typed below it
  const fx = L2.file.x + Math.floor((N - 1) / 1000) * 36, fy = L2.file.y;
  tailLines = S.fileTail.map(r => ({ y: fy + ((+r.ResponseId - 1) % 1000) + .5, text: csvLine(r) }));
  tailLines.push({ y: fy + (N % 1000) + .5, text: readerRow(), you: true });
  const fileBox = $('file');
  fileBox.innerHTML = '';
  tailLines.forEach(l => { const d = document.createElement('div'); d.className = 'fl' + (l.you ? ' you' : ''); d.textContent = l.text; fileBox.appendChild(d); l.el = d; l.x = fx; });
  info.tail = { x: fx, y: tailLines[tailLines.length - 1].y };

  // labels anchored in the world
  anchors = [];
  const lab = (pos, text, cls, a, b) => anchors.push({ pos, text, cls, a, b });
  const ti = L2.towerInfo;
  ['Full-stack', 'Back-end', 'Front-end', 'Architect', 'Desktop / enterprise'].forEach((r, i) =>
    lab(place.standing(ti.centers[i], ti.base + 2, ti.base), r, 'role', T.towB - .8, T.payA + .5));
  S.heat.forEach(c => {
    const f = ti.floors.find(d => d.r === c.role_order && d.b === c.band_order);
    if (f && f.w >= 40 && f.h >= 12) lab(place.standing(f.x, f.y - Math.min(f.h, ti.floorH) / 2, ti.base), pct(c.pct), 'pctl', T.towB - .4, T.payA + .3);
  });
  HEAT_BANDS.forEach(([b], j) => lab(place.standing(ti.centers[0] - ti.widths[0] / 2 - 40, ti.floorY(j) - ti.floorH / 2, ti.base), b + ' yrs', 'axis', T.towB - .4, T.payA + .3));
  ti.pens.forEach(p => lab(place.standing(p.x + 6, p.y - 6, ti.base, 5), `${p.label} · ${fmt(p.n)}`, 'pen', T.towB - .2, T.payA + .3));
  const pi = L2.payInfo;
  payRows.forEach((d, b) => {
    const cx = PAY_GEOM.LEFT + pi.colW * (b + .5);
    lab(place.standing(cx, PAY_GEOM.BOTTOM + 2, PAY_GEOM.BOTTOM), d.band + ' yrs', 'role', T.payB - .8, T.nightA + .5);
    if (d.displayed) lab(place.standing(cx + pi.colW * .42, pi.y(Math.min(d.median, pi.limit)), PAY_GEOM.BOTTOM), kUSD(d.median), 'pctl dark', T.payB - .4, T.nightA + .3);
    else lab(place.standing(cx, PAY_GEOM.BOTTOM - 60, PAY_GEOM.BOTTOM), `n = ${d.n}`, 'axis', T.payB - .4, T.nightA + .3);
  });
  pi.pens.forEach(p => { if (p.n) lab(place.standing(p.x + 6, p.y - 6, PAY_GEOM.BOTTOM, 5), `${p.label} · ${fmt(p.n)}`, 'pen', T.payB - .2, T.nightA + .3); });
  const nb = L2.nightInfo.buildings;
  const nBase = nb[0].top + nb[0].h;
  nb.forEach(b => {
    lab(place.standing(b.x, b.top - 30, nBase), String(b.year), 'year', T.nightB - 1, T.endA + .3);
    lab(place.standing(b.annexX, nBase - 12, nBase), b.annexW > 30 ? 'skipped' : '', 'axis', T.nightB - .5, T.endA + .3);
  });
  // lines in the world: the towers' ground, the pay stairs (median treads) and the middle half of answers
  paths = [];
  const P3 = (x, y, b) => place.standing(x, y, b);
  paths.push({ pts: [P3(80, ti.base + 1, ti.base), P3(1840, ti.base + 1, ti.base)], cls: 'ground', a: T.towB - 1, b: T.payA + .5 });
  const stairs = [];
  payRows.forEach((d, b) => {
    if (!d.displayed) return;
    const cx = PAY_GEOM.LEFT + pi.colW * (b + .5), w = pi.colW * .78, y = v => pi.y(Math.min(v, pi.limit));
    stairs.push(P3(cx - w / 2, y(d.median), PAY_GEOM.BOTTOM), P3(cx + w / 2, y(d.median), PAY_GEOM.BOTTOM));
    paths.push({ pts: [P3(cx - w / 2, y(d.q3), PAY_GEOM.BOTTOM), P3(cx + w / 2, y(d.q3), PAY_GEOM.BOTTOM),
      P3(cx + w / 2, y(d.q1), PAY_GEOM.BOTTOM), P3(cx - w / 2, y(d.q1), PAY_GEOM.BOTTOM)], cls: 'band', closed: true, a: T.payB - 1, b: T.nightA + .3 });
  });
  paths.push({ pts: stairs, cls: 'stairs', a: T.payB - .8, b: T.nightA + .3 });
  paths.push({ pts: [P3(PAY_GEOM.LEFT - 20, PAY_GEOM.BOTTOM + 1, PAY_GEOM.BOTTOM), P3(PAY_GEOM.RIGHT, PAY_GEOM.BOTTOM + 1, PAY_GEOM.BOTTOM)], cls: 'ground', a: T.payB - 1, b: T.nightA + .3 });
  const svgBox = $('lines');
  svgBox.innerHTML = '';
  paths.forEach(p => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('class', p.cls); svgBox.appendChild(e); p.el = e; });

  const lbox = $('labels');
  lbox.innerHTML = '';
  anchors.forEach(a => { const d = document.createElement('div'); d.className = 'lab ' + a.cls; d.textContent = a.text; lbox.appendChild(d); a.el = d; });
}

const kUSD = v => '$' + Math.round(v / 1000) + 'K';
function payHeadline(rows, country) {
  const last = rows[rows.length - 1], mid = rows[rows.length - 2], before = rows[rows.length - 3];
  if (!last.displayed) return `${country}: pay climbs until ${mid.band} years. After that, too few answers to say.`;
  if (last.median > mid.median) return `${country}: pay still climbs after ${mid.band} years, slowly: ${kUSD(before.median)}, ${kUSD(mid.median)}, ${kUSD(last.median)}.`;
  return `${country}: pay climbs until ${mid.band} years of work. Then the stairs level off.`;
}

/* ---------------- cameras ---------------- */
function cams() {
  const N = S.N, t = info.tail, y = info.youWorld;
  const nb = L2.nightInfo.buildings, nBase = nb[0].top + nb[0].h;
  const bx = b => place.standing(b.x + b.w / 2, nBase, nBase)[0];
  return {
    row: stageCam(t.x + 660 / 24, t.y - 4, 24),
    wall: lookAt([-1700, 980, -2700], [1050, 560, 0], 30),
    eye: lookAt([y[0] + 60, GROUND - 120, y[2] - 430], [y[0] - 80, GROUND - 10, CROWD.cz + 500], 44),
    crane: lookAt([CROWD.cx, GROUND - 4300, CROWD.cz - 3300], [CROWD.cx, GROUND, CROWD.cz + 200], 36),
    towLow: lookAt([960, GROUND - 40, WALL_Z - 3200], [960, GROUND - 760, WALL_Z], 54),
    towUp: lookAt([960, GROUND - 120, WALL_Z - 2600], [960, GROUND - 1700, WALL_Z], 54),
    pay: lookAt([960, GROUND - 560, WALL_Z - 3500], [960, GROUND - 620, WALL_Z], 42),
    night: nb.map(b => lookAt([bx(b) - 250, GROUND - 560, WALL_Z - 1850], [bx(b), GROUND - 840, WALL_Z], 46)),
    nightWide: lookAt([960, GROUND - 760, WALL_Z - 4300], [960, GROUND - 860, WALL_Z], 46),
    end: stageCam(t.x + 660 / 24, t.y - 4, 24)
  };
}
const mix = (a, b, k) => {
  const l = (p, q) => p.map((v, i) => v + (q[i] - v) * k);
  const fa = 2 * Math.atan(540 / a.focal) * 180 / Math.PI, fb = 2 * Math.atan(540 / b.focal) * 180 / Math.PI;
  return lookAt(l(a.e, b.e), l(a.t, b.t), fa + (fb - fa) * k);
};

/* ---------------- scenes ---------------- */
function scene(t) {
  const C = info.cams || (info.cams = cams());
  const all = S.N + 1, everyone = S.N + 1 + old.total;
  const base = { spread: .5, arc: .2, lift: 0, rs: [1, 1], n: all, dof: [1e6, 0, 0], fog: [1e9, 0] };
  const sky = { paper: 0, blue: 0, dusk: 0, night: 0 };
  // file: close on your row, then out to the whole wall
  if (t < T.fallA) {
    sky.paper = 1;
    const u = sio(P01(t, T.pullA, T.pullB - T.pullA));
    // pull back in two moves: straight out first, then swing to the oblique wall
    const mid = stageCam(1000, 560, .62);
    const cam = u < .55 ? mix(C.row, mid, sio(u / .55)) : mix(mid, C.wall, sio((u - .55) / .45));
    return { ...base, a: 'file', b: 'file', k: 1, cam, sky, textA: reader ? cl(1 - (u - .02) / .1) * P01(t, T.row, .6) : 0 };
  }
  // the rows fall and become lights; the camera comes down to your place in the crowd
  if (t < T.craneA) {
    const k = P01(t, T.fallA, T.fallB - T.fallA);
    sky.paper = 1 - sio(P01(t, T.fallA + 1.5, 4)); sky.blue = 1 - sky.paper;
    const cam = mix(C.wall, C.eye, sio(P01(t, T.fallA + .5, T.fallB - T.fallA - .5)));
    // focus: on your light, then out across the crowd
    const rack = sio(P01(t, T.rack, 2));
    const focus = 450 + rack * 2000;
    const ap = 5 * sio(P01(t, T.fallB - 2.5, 2.5));
    return { ...base, a: 'file', b: 'crowdYou', k, spread: .7, arc: .15, lift: .55, rs: [1, 2.2], cam, sky,
      dof: [focus, ap, 14], fog: [1700, .00045], light: [sio(P01(t, T.fallA + 2, 5)), 1500] };
  }
  // crane up over the crowd
  if (t < T.towA) {
    sky.blue = 1;
    const u = sio(P01(t, T.craneA, T.craneB - T.craneA));
    const cam = mix(C.eye, C.crane, u);
    const focus = 2550 + u * 3200;
    return { ...base, a: 'crowdYou', b: 'crowdYou', k: 1, rs: [2.2, 2.2], cam, sky, dof: [focus, 5 * (1 - u) + 1, 14],
      fog: [1700 + u * 3800, .00045 - u * .00025], light: [1, 1500 + u * 4200] };
  }
  // the crowd builds the towers; the camera ends low, looking up; then tilts up
  if (t < T.payA) {
    const k = P01(t, T.towA, T.towB - T.towA);
    sky.blue = 1 - sio(P01(t, T.towA, 5)); sky.dusk = 1 - sky.blue;
    let cam = mix(C.crane, C.towLow, sio(P01(t, T.towA + .4, T.towB - T.towA - .4)));
    if (t > T.tiltA) cam = mix(C.towLow, C.towUp, sio(P01(t, T.tiltA, T.tiltB - T.tiltA)));
    return { ...base, a: 'crowdYou', b: 'towers', k, spread: .65, arc: .2, lift: .25, rs: [2.2, 2.4], cam, sky,
      dof: [3300, 2.5, 14], fog: [5000, .00012], light: [1, 3200] };
  }
  // the stairs of pay
  if (t < T.nightA) {
    const k = P01(t, T.payA, T.payB - T.payA);
    sky.dusk = 1;
    const cam = mix(C.towUp, C.pay, sio(P01(t, T.payA, T.payB - T.payA)));
    return { ...base, a: 'towers', b: 'pay', k, spread: .6, arc: .2, lift: .3, rs: [2.4, 2.2], cam, sky, dof: [3500, 1.5, 12], fog: [6000, .0001], light: [1, 3400] };
  }
  // night: three crowds become buildings, and the camera walks past them
  if (t < T.endA) {
    const k = P01(t, T.nightA, T.nightB - T.nightA);
    sky.dusk = 1 - sio(P01(t, T.nightA, 4)); sky.night = 1 - sky.dusk;
    let cam;
    if (t < T.dolly[0]) cam = mix(C.pay, C.nightWide, sio(P01(t, T.nightA, T.nightB - T.nightA)));
    else if (t < T.dolly[0] + 1) cam = mix(C.nightWide, C.night[0], sio(t - T.dolly[0]));
    else if (t < T.dolly[1]) cam = C.night[0];
    else if (t < T.dolly[2]) cam = mix(C.night[0], C.night[1], sio(P01(t, T.dolly[1], 1.6)));
    else if (t < T.dolly[2] + 3.2) cam = mix(C.night[1], C.night[2], sio(P01(t, T.dolly[2], 1.6)));
    else cam = mix(C.night[2], C.nightWide, sio(P01(t, T.dolly[2] + 3.2, 1.8)));
    return { ...base, a: 'pay', b: 'night', k, spread: .55, arc: .2, lift: .3, rs: [2.2, 2.2], cam, sky, n: everyone,
      dof: [1900, 2, 12], fog: [8000, .00005], light: [1, 2000] };
  }
  // back to the file
  const k = P01(t, T.endA, T.endB - T.endA - 1);
  sky.night = 1 - sio(P01(t, T.endA + 1, 3)); sky.paper = 1 - sky.night;
  const cam = mix(C.nightWide, C.end, sio(P01(t, T.endA + .5, T.endB - T.endA - .5)));
  return { ...base, a: 'night', b: 'file', k, spread: .6, arc: .2, lift: .4, rs: [2.2, 1], cam, sky, n: everyone,
    textA: P01(t, T.endB - 1.2, 1), light: [1 - sio(P01(t, T.endA + 2, 4)), 2000] };
}

/* ---------------- render ---------------- */
let styles;
function render(t) {
  const f = scene(t);
  // printed text replaces the grey lines under it
  styles.col[2 * 4 + 3] = reader ? .62 * (1 - (f.textA ?? 0)) : 0;   // a blank sheet behind the form
  world.draw({ ...f, styles });
  for (const k of ['paper', 'blue', 'dusk', 'night']) $('sky-' + k).style.opacity = f.sky[k];
  stage.classList.toggle('dark', f.sky.paper < .5);

  // the form
  const fa = reader && t > T.GATE - .2 ? 1 - P01(t, T.GATE - .2, .5) : 1 - P01(t, T.GATE + 1, .3);
  $('form').style.opacity = fa;
  $('form').style.visibility = fa > .01 ? 'visible' : 'hidden';

  // the file's last rows, and the reader's row typed in
  const textA = f.textA ?? 0;
  $('file').style.opacity = textA;
  if (textA > .001) {
    const typed = t < T.endA ? P01(t, T.typeA, T.typeB - T.typeA) : 1;
    tailLines.forEach(l => {
      const p = project(f.cam, [l.x, l.y, 0]), q = project(f.cam, [l.x, l.y + 1, 0]);
      if (!p || !q) return;
      const h = q[1] - p[1];
      l.el.style.transform = `translate(${p[0]}px,${p[1] - h / 2}px)`;
      l.el.style.fontSize = (h * .68) + 'px';
      l.el.style.lineHeight = h + 'px';
      if (l.you) l.el.textContent = l.text.slice(0, Math.round(l.text.length * typed)) + (t > T.endB - 1 && (performance.now() / 530 | 0) % 2 ? '▍' : '');
    });
  }

  // statements
  for (const s of statements) {
    const o = Math.min(eio(P01(t, s.a, .8)), 1 - P01(t, s.b - .6, .6));
    s.el.style.opacity = o;
    s.el.style.transform = `translateY(${(1 - eio(P01(t, s.a, .8))) * 16}px)`;
    s.el.style.visibility = o > .002 ? 'visible' : 'hidden';
  }
  // labels in the world
  for (const a of anchors) {
    const o = Math.min(P01(t, a.a, .6), 1 - P01(t, a.b - .5, .5));
    if (o < .002) { a.el.style.visibility = 'hidden'; continue; }
    const p = project(f.cam, a.pos);
    if (!p) { a.el.style.visibility = 'hidden'; continue; }
    a.el.style.visibility = 'visible';
    a.el.style.opacity = o;
    a.el.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%)`;
  }
  // lines in the world
  for (const p of paths) {
    const o = Math.min(P01(t, p.a, .6), 1 - P01(t, p.b - .5, .5));
    if (o < .002) { p.el.style.opacity = 0; continue; }
    const q = p.pts.map(w => project(f.cam, w));
    if (q.some(v => !v)) { p.el.style.opacity = 0; continue; }
    p.el.setAttribute('d', 'M' + q.map(v => v[0].toFixed(1) + ',' + v[1].toFixed(1)).join('L') + (p.closed ? 'Z' : ''));
    p.el.style.opacity = o;
  }
  // the ending: next year's first question, waiting
  const ea = P01(t, T.endB + 2, 1.2);
  $('ending').style.opacity = ea; $('ending').style.visibility = ea > .01 ? 'visible' : 'hidden';
  $('file').style.opacity = textA * (1 - ea);
  // rings around the reader and the nearest row
  mark($('you'), S.N, f, reader && t > T.fallB - 1.5 && t < T.endA + 2);
  mark($('near'), reader && reader.near ? reader.near.id - 1 : -1, f, reader && t > T.craneA + 2.5 && t < T.endA);
  $('near').querySelector('span').textContent = reader && reader.near ? '#' + reader.near.id : '';
  // beat counter, bottom left: the row being shown
  $('notes').textContent = NOTES[[...BEATS].reverse().find(b => b <= t + .01) ?? 0] || '';
}

function mark(el, i, f, vis) {
  if (!vis || i < 0) { el.style.opacity = 0; return; }
  const A = W3[f.a].P, B = W3[f.b].P;
  const p = project(f.cam, dotAt(A, B, i, f.k, f.spread, f.arc, f.lift));
  if (!p) { el.style.opacity = 0; return; }
  el.style.opacity = 1;
  el.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%)`;
}

/* ---------------- the loop ---------------- */
let cur = 0, last = -1, dirty = true, prev = performance.now();
function frame(now) {
  const dt = Math.min(.1, (now - prev) / 1000); prev = now;
  let target = still !== null ? +still : timeAtScroll(scrollY);
  if (!reader && still === null && target > T.GATE) target = T.GATE;
  const d = target - cur, ad = Math.abs(d);
  if (ad < 1e-3) cur = target;
  else cur += Math.sign(d) * Math.max(ad * (1 - Math.exp(-(8 + .6 * ad) * dt)), Math.min(ad, .6 * dt));
  const blinking = cur > T.endB - 1;
  if (cur !== last || dirty || blinking) { render(cur); last = cur; dirty = false; }
  requestAnimationFrame(frame);
}
addEventListener('scroll', () => {
  if (!reader && still === null && scrollY > scrollAtTime(T.GATE) + 4) scrollTo(0, scrollAtTime(T.GATE));
}, { passive: true });
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('form')) return;
  if (e.key === 'n' || e.key === 'N') { document.body.classList.toggle('show-notes'); return; }
  const fwd = ['ArrowRight', 'PageDown', ' '].includes(e.key), back = ['ArrowLeft', 'PageUp'].includes(e.key);
  if (!fwd && !back) return;
  e.preventDefault();
  const now = timeAtScroll(scrollY);
  const b = fwd ? BEATS.find(x => x > now + .05) : [...BEATS].reverse().find(x => x < now - .05);
  if (b !== undefined) scrollTo({ top: scrollAtTime(b) });
});

styles = filmStyles({
  light: tok('light'), ink: tok('ink'), na: tok('na'), you: tok('you'),
  dark: tok('dark'), lit: tok('lit'), warm: tok('warm'), nightNa: tok('night-na')
});
window.__film = { now: () => cur, scrollAtTime, timeAtScroll, T };
main();
