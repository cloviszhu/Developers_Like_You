/* Developers Like You — the world.

   You answer the survey's first questions; your row joins the file; the rows fall as rain into a lake and
   float as 49,191 lanterns; they climb five mountains to the height of their years of work; they stand on
   the stairs of pay; at night they become the windows of a city. Every printed number comes from the
   aggregate tables or is counted from people_2025.csv (see data/PROVENANCE.md).

   Interaction: the story moves with scroll or the presenter keys; at every stop you can look around (drag),
   meet any person (hover a lantern), light up the people like you, choose a mountain, move your own future,
   switch the country of the stairs, answer for yourself at night, and fill in next year's box. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadStory, ROLE_ANSWERS, ROLE_NAMES, COUNTRY_NAMES, HEAT_BANDS, PAY_BANDS, SCOPES, NONE } from '../people.js';
import { buildLayouts, oldCrowds, STYLE } from '../layouts.js';
import { makePeaks, makeTerrain, makeContours, makeSky, SKIES, makeStars, makeWater, H, SUMMIT_YEARS, onSlope } from './land.js';
import { makeCrowd, personAt } from './crowd.js';
import { buildPlaces, LAKE, STAIRS, CITY, GROUND, windowPos } from './places.js';
import { makeCity } from './city.js';

const $ = id => document.getElementById(id);
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const P01 = (t, a, d) => cl((t - a) / d);
const eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const sio = x => .5 - Math.cos(Math.PI * cl(x)) / 2;
const fmt = d3.format(',');
const kUSD = v => '$' + Math.round(v / 1000) + 'K';
const params = new URLSearchParams(location.search);
const still = params.get('t');

/* ---------------- the timeline (story seconds) ---------------- */
const T = {
  GATE: 1.5, typeA: 2.2, typeB: 3.8, pullA: 6, pullB: 12, fallA: 13, fallB: 21, eye: 21, count: 21.4, craneA: 26, craneB: 31,
  climbA: 33, climbB: 41, mount: 41, stairsA: 48, stairsB: 56, stair: 56, nightA: 63, nightB: 71, lapse: [71, 75, 79], city: 83,
  endA: 88, endB: 94, END: 100
};
const HOLDS = [[0, 1.5], [3.8, 6], [12, 13], [21, 26], [31, 33], [41, 48], [56, 63], [83, 88], [94, 100]];
const BEATS = [0, 1.5, 6, 13, 21, 26, 33, 41, 48, 56, 63, 71, 75, 79, 83, 88, 94];
const STOPS = [   // chapter navigation
  ['The form', 0], ['Your row', 1.6], ['The lake', 21], ['The mountains', 41], ['The stairs', 56], ['The city', 83], ['Next year', 94]
];
const NOTES = {
  0: 'Ask the room: how many years of professional work do you have? Most of us: zero. Type it.',
  1.5: 'The survey asks people with zero years to leave the box blank. Most students in this room are NA in this file.',
  6: '49,191 rows above you. Each one a person who answered the 2025 Stack Overflow survey.',
  13: 'They fall like rain into a lake and float as lanterns. One light, one person. Nobody is ever removed.',
  21: 'Eye level on the water. Hover any lantern to meet that person. Try "people like me".',
  26: 'Rise. The mountains behind the lake are the five roles; height is years of work.',
  33: 'Each person climbs to the height of their years. Most stay near the water: you are not late.',
  41: 'Click a mountain to fly to it. Drag "your future" to walk your own light up the slope.',
  48: 'Pay. A staircase, one country at a time: dollars are not comparable across countries.',
  56: 'The steps climb for about ten to twenty years, then they level off. Switch countries; hover a step.',
  63: 'Night. The 2025 lanterns cross the water and become the windows of a tower.',
  71: '2023: watch the windows come on. Cold light: uses AI tools. Warm: also trusts what they produce.',
  75: '2024. More light. Less warmth.',
  79: '2025. The grey annex: people who skipped the question.',
  83: 'Answer for yourself; flip how the skipped are counted, and watch the number change.',
  88: 'Dawn. The windows go out and everyone comes back to the water, you too.',
  94: 'Next year, the survey asks again. Type a number: watch your own light go where it would stand.'
};
const PX_PER_SEC = 150, HOLD_W = .4, STEP = .05, NSTEP = Math.round(T.END / STEP);
const cum = new Float64Array(NSTEP + 1);
for (let i = 0; i < NSTEP; i++) { const tm = (i + .5) * STEP; cum[i + 1] = cum[i] + (HOLDS.some(([a, b]) => tm >= a && tm < b) ? HOLD_W : 1) * STEP * PX_PER_SEC; }
const TOTAL = cum[NSTEP];
const timeAtScroll = y => { if (y <= 0) return 0; if (y >= TOTAL) return T.END; let lo = 0, hi = NSTEP; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= y) lo = m; else hi = m; } return (lo + (y - cum[lo]) / (cum[lo + 1] - cum[lo])) * STEP; };
const scrollAtTime = tm => { const x = cl(tm / STEP, 0, NSTEP), i = Math.min(NSTEP - 1, Math.floor(x)); return cum[i] + (x - i) * (cum[i + 1] - cum[i]); };
const holdAt = t => HOLDS.some(([a, b]) => t >= a + .05 && t <= b - .05);

/* ---------------- three ---------------- */
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#ffffff');
scene.fog = new THREE.FogExp2('#0b1020', 0);
const camera = new THREE.PerspectiveCamera(30, 16 / 9, 1, 200000);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1920, 1080), .6, .5, .62);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const sun = new THREE.DirectionalLight('#ffb27a', 0);
const hemi = new THREE.HemisphereLight('#7d8fc9', '#0b0d14', 0);
const moon = new THREE.DirectionalLight('#9fb4ff', 0);
moon.position.set(-9000, 7000, -2000);
scene.add(sun, sun.target, hemi, moon);

/* ---------------- stage fit ---------------- */
const stage = $('stage');
let fitS = 1, fitOx = 0, fitOy = 0;
function fit() {
  const W = innerWidth, Hh = innerHeight;
  fitS = Math.min(W / 1920, Hh / 1080); fitOx = (W - 1920 * fitS) / 2; fitOy = (Hh - 1080 * fitS) / 2;
  stage.style.transform = `translate(${fitOx}px,${fitOy}px) scale(${fitS})`;
  renderer.setSize(W, Hh, false);
  composer.setSize(W, Hh);
  camera.aspect = W / Hh; camera.updateProjectionMatrix();
  $('space').style.height = (TOTAL + innerHeight) + 'px';
  $('small').hidden = !(W < 1280 || Hh < 720);
  dirty = true;
}
/** world point -> stage px [x, y] (or null behind the camera) */
const v3 = new THREE.Vector3();
function toStage(p) {
  v3.set(p[0], p[1], p[2]).applyMatrix4(camera.matrixWorldInverse);
  if (v3.z > -1) return null;
  v3.applyMatrix4(camera.projectionMatrix);
  return [((v3.x + 1) / 2 * innerWidth - fitOx) / fitS, ((1 - v3.y) / 2 * innerHeight - fitOy) / fitS];
}

/* ---------------- data, reader, world ---------------- */
let S, L2, places, crowd, city, peaks, reader = null, terrain, contours, water, sky, stars;
const ui = { filter: null, future: null, country: null, skipDark: 0, ai: null, hover: -1, end: null, follow: -1, sorted: null, sortK: 0, endLook: 0 };

async function main() {
  addEventListener('resize', fit); fit();
  try { S = await loadStory(); } catch (e) { console.error(e); $('notice').textContent = 'The survey data could not be loaded: ' + e.message; $('notice').hidden = false; return; }
  if (S.checks.some(c => !c.ok)) { $('notice').textContent = 'Some data files disagree with each other (often an old cached copy). Reload the page.'; $('notice').hidden = false; }
  const heatN = [0, 1, 2, 3, 4].map(r => d3.sum(S.heat.filter(d => d.role_order === r), d => d.n));
  peaks = makePeaks(heatN);
  terrain = makeTerrain(peaks); contours = makeContours(peaks, [5, 10, 20, 30, 40]);
  sky = makeSky(); stars = makeStars(); water = makeWater();
  scene.add(sky, stars, water, terrain, contours);
  crowd = makeCrowd(S.N + 1);
  scene.add(crowd.mesh);
  buildForm(); buildUI();
  setReader(readerFromParams());
  cur = still !== null ? +still : timeAtScroll(scrollY);
  document.body.classList.add('ready');
  requestAnimationFrame(frame);
}

function readerFromParams() {
  if (!params.has('role') && !(still !== null && +still > T.GATE)) return null;
  return { role: cl(+params.get('role') || 0, 0, 6), years: cl(+params.get('years') || 0, 0, 50), country: cl(+params.get('home') || 1, 1, 6) };
}

function setReader(r) {
  reader = r ? { ...r, near: S.nearestOf(r.role, r.country, r.years) } : null;
  const rr = reader || { role: 0, years: 0, country: 1 };
  const old = oldCrowds(S, S.N);
  L2 = buildLayouts(S, rr, old, { adv: advance() * .68 });
  places = buildPlaces(S, reader, L2, peaks, advance());
  for (const [k, v] of Object.entries(places.layouts)) crowd.layout(k, v);
  crowd.meta(places.meta);
  const lk = places.layouts.lakeYou;
  crowd.layout('dawnFrom', { P: lk.P.slice(), S: lk.S.slice() }); crowd.layout('dawnTo', { P: lk.P.slice(), S: lk.S.slice() });
  if (city) scene.remove(city.group);
  city = makeCity(places.cityPlan);
  scene.add(city.group);
  ui.country = reader && reader.country <= 5 ? reader.country : 2;
  ui.future = reader ? reader.years : 0;
  buildText();
  dirty = true;
}
let advC = 0;
function advance() {
  if (advC) return advC;
  const s = document.createElement('span');
  s.style.cssText = 'position:absolute;visibility:hidden;font:100px var(--mono);white-space:pre';
  s.textContent = '0'.repeat(50); document.body.appendChild(s);
  advC = s.getBoundingClientRect().width / 5000 || .6; s.remove(); return advC;
}

/* ---------------- styles: the palette of the world ---------------- */
function palette() {
  const col = new Float32Array(64), shp = new Float32Array(64);
  const set = (id, hex, a, r, halo = 0, line = 0) => { const c = new THREE.Color(hex); col.set([c.r, c.g, c.b, a], id * 4); shp.set([r, 0, halo, line], id * 4); };
  set(STYLE.HIDDEN, '#ffe6b8', 0, 1);
  set(STYLE.INK, '#ffcf8a', .62, 3.2, .25);         // a lantern: warm paper light
  set(STYLE.LINE, '#15171c', .62, 1, 0, 1);         // a printed row
  set(STYLE.NA, '#8f95a0', .5, 3, .1);
  set(STYLE.DIM, '#ffcf8a', .1, 3, 0);
  set(STYLE.YOU, '#ffd21f', 1, 8, 1.1);
  return { col, shp };
}

/* ---------------- the form ---------------- */
function buildForm() {
  const f = $('form');
  const blank = d3.sum(S.P.exp, v => +(v === NONE));
  f.querySelector('.roles').innerHTML = ROLE_ANSWERS.map((a, i) => `<label class="opt"><input type="radio" name="role" value="${i}" ${i ? '' : 'checked'}><span></span></label>`).join('');
  f.querySelectorAll('.roles span').forEach((s, i) => { s.textContent = i === 6 ? 'Something else' : ROLE_ANSWERS[i]; });
  f.querySelector('.countries').innerHTML = COUNTRY_NAMES.slice(1).map((c, i) => `<label class="opt"><input type="radio" name="home" value="${i + 1}" ${i ? '' : 'checked'}><span></span></label>`).join('');
  f.querySelectorAll('.countries span').forEach((s, i) => { s.textContent = COUNTRY_NAMES[i + 1]; });
  const pages = [...f.querySelectorAll('.page')];
  const show = n => pages.forEach((p, i) => p.classList.toggle('on', i === n));
  show(0);
  const yrs = f.querySelector('input[name=years]');
  f.querySelector('.next0').addEventListener('click', () => {
    if (Math.round(+yrs.value || 0) <= 0) {
      yrs.value = '0'; f.classList.add('blanking');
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
    scrollTo({ top: scrollAtTime(T.typeB + .3) });
  });
}

/* ---------------- the interface at each stop ---------------- */
function buildUI() {
  // chapter navigation
  const nav = $('nav');
  nav.innerHTML = STOPS.map(([n, t]) => `<button data-t="${t}"><span>${n}</span></button>`).join('');
  nav.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { if (reader || +b.dataset.t <= T.GATE) scrollTo({ top: scrollAtTime(+b.dataset.t + .02) }); }));
  // people like me
  $('likeme').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    b.classList.toggle('on');
    const on = [...$('likeme').querySelectorAll('button.on')].map(x => x.dataset.k);
    ui.filter = on.length ? on : null; dirty = true; updateLikeMe();
  }));
  // your future
  $('future').addEventListener('input', e => { ui.future = +e.target.value; dirty = true; });
  $('peakchips').innerHTML = ['Full-stack', 'Back-end', 'Front-end', 'Architect', 'Desktop / enterprise'].map((n, r) => `<button data-r="${r}">${n}</button>`).join('');
  $('peakchips').querySelectorAll('button').forEach(b => b.addEventListener('click', () => flyToPeak(+b.dataset.r)));
  // country of the stairs
  $('countries').innerHTML = [1, 2, 3, 4, 5].map(c => `<button data-c="${c}">${SCOPES[c]}</button>`).join('');
  $('countries').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { switchCountry(+b.dataset.c); }));
  // night: count the skipped as non-users; answer for yourself
  $('skipdark').addEventListener('change', e => { ui.skipDark = e.target.checked ? 1 : 0; dirty = true; updateCityText(); });
  $('aiq').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    ui.ai = b.dataset.v; $('aiq').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); dirty = true; updateCityText();
  }));
  $('unfollow').addEventListener('click', () => follow(-1));
  $('sortbtn').addEventListener('click', () => { ui.sorted = !(ui.sortK > .5); dirty = true; });
  // next year's box
  $('nextyear').addEventListener('input', e => { ui.end = e.target.value === '' ? null : cl(Math.round(+e.target.value), 0, 50); endAnswer(); });
}

let countryAnim = null, dawnAnim = null;
function switchCountry(c) {
  if (c === ui.country) return;
  countryAnim = { from: ui.country, to: c, t0: performance.now() };
  ui.country = c; buildStairs(); updateStairText(); dirty = true; $('card').hidden = true;
}

/* ---------------- text: statements, labels, panels ---------------- */
const HEADER = 'ResponseId,DevType,WorkExp,Country,LanguageWantToWorkWith,AISelect,AIAcc';
const csvLine = r => d3.csvFormatRows([HEADER.split(',').map(k => r[k])]);
let statements = [], anchors = [], tail = [];
function readerRow() {
  if (!reader) return '';
  const role = reader.role === 6 ? 'Something else' : ROLE_ANSWERS[reader.role];
  const country = reader.country === 6 ? 'Somewhere else' : ['', 'Canada', 'United States of America', 'United Kingdom of Great Britain and Northern Ireland', 'Germany', 'India'][reader.country];
  const ai = ui.ai === 'trust' ? ['Yes, I use AI tools daily', 'Somewhat trust'] : ui.ai === 'distrust' ? ['Yes, I use AI tools daily', 'Somewhat distrust'] : ui.ai === 'no' ? ["No, and I don't plan to", 'NA'] : ['…', '…'];
  return d3.csvFormatRows([['49192', role, reader.years === 0 ? 'NA' : String(reader.years), country, '…', ...ai]]);
}

function buildText() {
  const P = S.P, N = S.N;
  let like = '';
  if (reader) {
    if (reader.years === 0) like = `${fmt(d3.sum(P.exp, v => +(v === NONE)))} of them left the years box blank, like you.`;
    else { const b = HEAT_BANDS.find(d => reader.years >= d[1] && reader.years <= d[2]); let n = 0; for (let i = 0; i < N; i++) if (P.exp[i] >= b[1] && P.exp[i] <= b[2]) n++; like = `${fmt(n)} of them gave ${b[0]} years of work, like you.`; }
  }
  let base = 0, low = 0;
  for (let i = 0; i < N; i++) if (P.role[i] >= 0 && P.role[i] <= 4 && P.exp[i] !== NONE) { base++; if (P.exp[i] <= 10) low++; }
  const near = reader && reader.near;
  statements = [
    { a: 1.8, b: T.pullA + .6, cls: 'low', h: 'You are row 49,192.', p: reader && reader.years === 0 ? 'Years of work: NA. The survey asked you to leave it blank.' : 'Added to the bottom of the 2025 file.' },
    { a: T.pullA + 1.5, b: T.fallA + 1, cls: 'low', h: 'Above you: 49,191 rows.', p: 'Each one is a person who answered the 2025 Stack Overflow Developer Survey.' },
    { a: T.count, b: T.eye + 2.6, cls: 'mid', h: '', count: S.N, p: '' },
    { a: T.eye + 2.4, b: T.craneA + .4, cls: 'mid', h: '', p: like },
    { a: T.craneA + 2, b: T.craneB + 2, cls: 'top', h: near ? 'One of them is a lot like you.' : '', p: near ? `Row ${near.id}: your role, your country, the closest years of work. Their light is ringed from here on.` : '' },
    { a: T.climbB - 2, b: T.stairsA + .3, cls: 'top', h: 'Five roles, five mountains. Height is years of work.', p: `Most people stand near the water: ${(100 * low / base).toFixed(0)}% of the ${fmt(base)} people on these slopes have 10 years or fewer. You are not late.` },
    { a: T.stairsB - 1.5, b: T.nightA + .3, cls: 'top', h: '', p: '', id: 'stairtext' },
    { a: T.lapse[0] + .3, b: T.lapse[1] - .2, cls: 'low', id: 'y2023' },
    { a: T.lapse[1] + .3, b: T.lapse[2] - .2, cls: 'low', id: 'y2024' },
    { a: T.lapse[2] + .3, b: T.city - .3, cls: 'low', id: 'y2025' },
    { a: T.city - .2, b: T.endA + .4, cls: 'top', h: 'More screens light up every year.', p: 'Fewer of the people behind them trust what they say.' },
    { a: T.endB - 1.6, b: T.END + 1, cls: 'top', h: 'Next year, the survey asks again.', p: 'Your row will be in it. So will everyone else\'s, a year further on.' }
  ];
  const box = $('statements'); box.innerHTML = '';
  statements.forEach(s => {
    const d = document.createElement('div'); d.className = 'st ' + s.cls;
    const h = document.createElement('h2'), p = document.createElement('p');
    h.textContent = s.h || ''; p.textContent = s.p || '';
    d.append(h, p); box.appendChild(d); s.el = d; s.hEl = h; s.pEl = p;
  });
  const ai = y => S.ai.find(d => d.country === 'All respondents' && d.year === y);
  [2023, 2024, 2025].forEach(y => { const s = statements.find(x => x.id === 'y' + y); s.hEl.textContent = `${y} · ${ai(y).adoption_pct.toFixed(1)}% use AI tools`; s.pEl.textContent = `${ai(y).trust_pct.toFixed(1)}% of them trust the output · ${fmt(ai(y).respondents_n)} people, one window each`; });
  updateStairText(); updateCityText();

  // the tail of the file
  const fx = L2.file.x + Math.floor((N - 1) / 1000) * 36, fy = L2.file.y;
  tail = S.fileTail.map(r => ({ y: GROUND - (fy + ((+r.ResponseId - 1) % 1000) + .5), text: csvLine(r) }));
  tail.push({ y: GROUND - (fy + (N % 1000) + .5), you: true });
  const fileBox = $('file'); fileBox.innerHTML = '';
  tail.forEach(l => { const d = document.createElement('div'); d.className = 'fl' + (l.you ? ' you' : ''); d.textContent = l.text || ''; fileBox.appendChild(d); l.el = d; l.x = fx; });
  info.tail = { x: fx, y: tail[tail.length - 1].y };
  info.cams = null;

  // labels anchored in the world
  anchors = [];
  const lab = (pos, text, cls, a, b, data) => anchors.push({ pos, text, cls, a, b, data });
  const roles = ['Full-stack', 'Back-end', 'Front-end', 'Architect', 'Desktop / enterprise'];
  peaks.forEach((p, r) => {
    const n = d3.sum(S.heat.filter(d => d.role_order === r), d => d.n);
    const foot = onSlope(peaks, p, 1.5, .5);
    lab([foot[0], 70, foot[2]], `${roles[r]} · ${fmt(n)}`, 'peak', T.climbB - 1, T.stairsA + .5, { peak: r });
  });
  [5, 10, 20, 30, 40].forEach(y => { const q = onSlope(peaks, peaks[0], y, .02); lab([q[0] - 60, q[1], q[2]], `${y} yrs`, 'axis', T.climbB - 1, T.stairsA + .5); });
  const pl = places.cityPlan.buildings;
  pl.forEach(b => {
    lab([CITY.x + 10, 40 + CITY.rows * CITY.pitch + 140, b.z0 + b.width / 2], String(b.year), 'year', T.nightB - 1, T.endA + .3);
    if (b.annexCols > 2) lab([CITY.x + 10, 20, b.annexZ + b.annexW / 2], 'skipped', 'axis', T.nightB - .5, T.endA + .3);
  });
  const lbox = $('labels'); lbox.innerHTML = '';
  anchors.forEach(a => { const d = document.createElement('div'); d.className = 'lab ' + a.cls; d.textContent = a.text; lbox.appendChild(d); a.el = d; if (a.data) { d.classList.add('hit'); d.addEventListener('click', () => flyToPeak(a.data.peak)); } });
  buildStairs();
  updateLikeMe();
}

function updateLikeMe() {
  const P = S.P;
  if (!ui.filter || !reader) { $('likecount').textContent = ''; return; }
  const want = { role: ui.filter.includes('role') ? (reader.role <= 6 ? reader.role : -1) : -1, band: ui.filter.includes('band') ? bandIndex(reader.years) : -1, country: ui.filter.includes('country') ? reader.country : -1 };
  let n = 0;
  for (let i = 0; i < S.N; i++) {
    if (want.role >= 0 && P.role[i] !== want.role) continue;
    if (want.band >= -1 && ui.filter.includes('band') && bandIndex(P.exp[i] === NONE ? 0 : P.exp[i]) !== want.band) continue;
    if (want.country >= 0 && P.country[i] !== want.country) continue;
    n++;
  }
  $('likecount').textContent = `${fmt(n)} people like you`;
}
const bandIndex = y => y < .5 ? -1 : HEAT_BANDS.findIndex(b => y >= b[1] && y <= b[2]);

function updateStairText() {
  const s = statements.find(x => x.id === 'stairtext');
  if (!s || !places) return;
  const si = places.stairInfo[ui.country];
  const rows = si.steps, last = rows[rows.length - 1], mid = rows[rows.length - 2], before = rows[rows.length - 3];
  s.hEl.textContent = !last.shown ? `${si.name}: pay climbs until ${mid.band} years. After that, too few answers to say.`
    : last.median > mid.median ? `${si.name}: pay still climbs after ${mid.band} years, slowly: ${kUSD(before.median)}, ${kUSD(mid.median)}, ${kUSD(last.median)}.`
      : `${si.name}: pay climbs until ${mid.band} years of work. Then the stairs level off.`;
  s.pEl.textContent = `Each light is one of ${fmt(si.base)} professional developers in ${si.name}, at their pay. Each step is a median.`;
  $('countries').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.c === ui.country));
}

function updateCityText() {
  if (!S) return;
  const a = S.ai.find(d => d.country === 'All respondents' && d.year === 2025);
  $('skipread').textContent = ui.skipDark
    ? `Counting the ${fmt(a.respondents_n - a.use_answered_n)} who skipped as non-users: ${(100 * a.users_n / a.respondents_n).toFixed(1)}% use AI tools.`
    : `Among the ${fmt(a.use_answered_n)} who answered: ${a.adoption_pct.toFixed(1)}% use AI tools. The ${fmt(a.respondents_n - a.use_answered_n)} who skipped stand in the grey annex.`;
  const you = $('file').querySelector('.fl.you');
  if (you) tail[tail.length - 1].text = readerRow();
}

/* the stairs: glass steps with a line of light along their front, built for the chosen country. A step's top is
   the median pay of its band; its people stand inside and around it at their own pay, so the glass shows them. */
let treads = null, stairMeshes = [];
const stairGlass = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
const stripLight = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf8a').multiplyScalar(2.4) });
const stripYou = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd21f').multiplyScalar(2.6) });
const edgeDim = new THREE.LineBasicMaterial({ color: '#ffcf8a', transparent: true, opacity: .32, depthWrite: false });
function buildStairs() {
  if (treads) { scene.remove(treads); treads.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  treads = new THREE.Group();
  const si = places.stairInfo[ui.country];
  const yb = reader && reader.years >= 1 && reader.country === ui.country && reader.role !== 5 ? PAY_BANDS.findIndex(d => reader.years >= d[1] && reader.years <= d[2]) : -1;
  const w = STAIRS.stepW - 30, D = STAIRS.depth, edges = [], th = 12;
  stairMeshes = [];
  const strip = (x, y, z, sx, sy, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, th), mat); m.position.set(x, y, z); treads.add(m); };
  si.steps.forEach((s, b) => {
    const top = s.shown ? s.y : 14;
    const g = new THREE.BoxGeometry(w, top, D), nrm = g.attributes.normal, col = [];
    for (let k = 0; k < nrm.count; k++) col.push(...(nrm.getY(k) > .5 ? [.3, .22, .13] : nrm.getZ(k) < -.5 ? [.035, .04, .06] : [.06, .065, .09]));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const box = new THREE.Mesh(g, stairGlass);
    box.position.set(s.x, top / 2, STAIRS.z); box.renderOrder = 4; box.userData = { step: b };
    treads.add(box); stairMeshes.push(box);
    const x0 = s.x - w / 2, x1 = s.x + w / 2, z0 = STAIRS.z - D / 2, z1 = STAIRS.z + D / 2;
    edges.push(x0, top, z0, x0, top, z1, x1, top, z0, x1, top, z1, x0, top, z1, x1, top, z1);
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) edges.push(x, 0, z, x, top, z);
    // the line of light: the front edge of each step, and the riser up to the next one
    if (s.shown) {
      strip(s.x, top, z0, w + th, th, b === yb ? stripYou : stripLight);
      const nx = si.steps[b + 1];
      if (nx && nx.shown) strip(x0 - 15, (top + nx.y) / 2, z0, th, Math.abs(nx.y - top) + th, stripLight);
    } else edges.push(x0, top, z0, x1, top, z0);
  });
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(edges, 3));
  treads.add(new THREE.LineSegments(eg, edgeDim));
  scene.add(treads);
  // labels on the face of each step
  anchors = anchors.filter(a => !a.stair);
  const lbox = $('labels');
  lbox.querySelectorAll('.stairlab').forEach(e => e.remove());
  si.steps.forEach((s, b) => {
    const top = s.shown ? s.y : 0, y = top > 260 ? top - 120 : top + 90;
    const a = { pos: [s.x, y, STAIRS.z - STAIRS.depth / 2], cls: 'step stairlab' + (b === yb ? ' mine' : ''), a: T.stairsB - 1, b: T.nightA + .3, stair: true };
    const d = document.createElement('div'); d.className = 'lab ' + a.cls;
    const v = document.createElement('b'), k = document.createElement('i');
    v.textContent = s.shown ? kUSD(s.median) : `n = ${s.n}`; k.textContent = s.shown ? `${s.band} yrs` : `${s.band} yrs · too few to say`;
    d.append(v, k); lbox.appendChild(d); a.el = d; anchors.push(a);
  });
}
function stepCard(b) {
  const si = places.stairInfo[ui.country], s = si.steps[b];
  if (!s.shown) return { h: `${s.band} years · ${si.name}`, p: `Only ${s.n} professional developers answered here: too few to give a median.` };
  return { h: `${s.band} years · ${si.name}`, p: `Median pay ${kUSD(s.median)}. The middle half earn ${kUSD(s.q1)} to ${kUSD(s.q3)}. ${fmt(s.n)} people on this step.` };
}

/* ---------------- cameras ---------------- */
const info = {};
const C = (e, t, fov = 30) => ({ e, t, fov });
function cams() {
  const y = personPos('lakeYou', S.N) || [LAKE.cx, 4, LAKE.cz - LAKE.r], tl = info.tail;
  const zoom = 24, fx = tl.x + 660 / zoom, fy = tl.y + 4;
  const fs = peaks[0], mid = peaks[2];
  const sm = STAIRS.x0 + 2 * STAIRS.stepW;
  const b = places.cityPlan.buildings;
  return {
    row: C([fx, fy, -2015 / zoom], [fx, fy, 0]),
    wall: C([-1700, 120, -2700], [1050, 540, 0]),
    eye: C([y[0] + 70, 130, y[2] - 520], [y[0] - 80, 60, LAKE.cz + 800], 44),
    crane: C([LAKE.cx - 600, 3400, LAKE.cz - 4600], [LAKE.cx, 400, LAKE.cz + 3500], 40),
    mount: (() => { const rp = peaks[reader && reader.role <= 4 ? reader.role : 2]; return C([rp.x, 1300, LAKE.cz - 1200], [rp.x, 1300, rp.z], 44); })(),
    stairs: C([sm + 500, 1000, STAIRS.z - 4300], [sm - 100, 900, STAIRS.z + 300], 42),
    stairsUp: C([sm + 150, 1150, STAIRS.z - 3800], [sm - 50, 950, STAIRS.z + 300], 42),
    cityWide: C([LAKE.cx, 1300, 4600], [CITY.x, 1500, (b[2].annexZ + b[0].z0 + b[0].width) / 2], 50),
    city: b.map(bb => C([CITY.x + 5600, 1250, bb.z0 + bb.width / 2 - 2100], [CITY.x, 1600, bb.z0 + bb.width / 2 + 200], 42)),
    dawn: C([LAKE.cx + 200, 560, LAKE.cz - 3900], [LAKE.cx - 200, 1250, LAKE.cz + 6000], 50)
  };
}
const mixC = (a, b, k) => C(a.e.map((v, i) => v + (b.e[i] - v) * k), a.t.map((v, i) => v + (b.t[i] - v) * k), a.fov + (b.fov - a.fov) * k);
function personPos(name, i) { const L = crowd && places && places.layouts[name]; return L ? [L.P[i * 4], L.P[i * 4 + 1], L.P[i * 4 + 2]] : null; }

let flyTo = null;
function flyToPeak(r) {
  const p = peaks[r];
  flyTo = { cam: C([p.x - p.R * .15, 1000, p.z - p.R * 2.1], [p.x, 1200, p.z], 40), t0: performance.now(), at: cur };
  dirty = true;
}

/* ---------------- scenes ---------------- */
function sceneAt(t) {
  const K = info.cams || (info.cams = cams());
  const base = { spread: .5, arc: .2, lift: 0, rs: [1, 1], fogD: 0, sky: 0, skyKind: 'blue', water: 0, land: 0, city: 0, bloom: 0, stars: 0, paper: 0 };
  if (t < T.fallA) {
    const u = sio(P01(t, T.pullA, T.pullB - T.pullA));
    const mid = C([1000, 540, -2015 / .62], [1000, 540, 0]);
    const cam = u < .55 ? mixC(K.row, mid, sio(u / .55)) : mixC(mid, K.wall, sio((u - .55) / .45));
    return { ...base, a: 'file', b: 'file', k: 1, cam, paper: 1, textA: reader ? cl(1 - (u - .02) / .1) * P01(t, 1.5, .6) : 0 };
  }
  if (t < T.craneA) {
    const k = P01(t, T.fallA, T.fallB - T.fallA);
    const w = sio(P01(t, T.fallA + 1.2, 4)), pw = sio(P01(t, T.fallA + .6, 1.6));
    const cam = mixC(K.wall, K.eye, sio(P01(t, T.fallA + .5, T.fallB - T.fallA - .5)));
    return { ...base, a: 'file', b: 'lakeYou', k, spread: .7, arc: .12, lift: .5, cam, paper: 1 - pw, sky: w, water: w, land: w, bloom: w, stars: w * .6, fogD: .00002 * w };
  }
  if (t < T.climbA) {
    const cam = mixC(K.eye, K.crane, sio(P01(t, T.craneA, T.craneB - T.craneA)));
    return { ...base, a: 'lakeYou', b: 'lakeYou', k: 1, cam, sky: 1, water: 1, land: 1, bloom: 1, stars: .6, fogD: .00002 };
  }
  if (t < T.stairsA) {
    const k = P01(t, T.climbA, T.climbB - T.climbA);
    const cam = mixC(K.crane, K.mount, sio(P01(t, T.climbA, T.climbB - T.climbA)));
    return { ...base, a: 'lakeYou', b: 'mountain', k, spread: .6, arc: .15, lift: .35, cam, sky: 1, skyKind: 'dusk', skyMix: sio(P01(t, T.climbA, 5)), water: 1, land: 1, bloom: 1, stars: .3, fogD: .000012 };
  }
  if (t < T.nightA) {
    const k = P01(t, T.stairsA, T.stairsB - T.stairsA);
    let cam = mixC(K.mount, K.stairs, sio(P01(t, T.stairsA, T.stairsB - T.stairsA)));
    if (t > T.stair + 1) cam = mixC(K.stairs, K.stairsUp, sio(P01(t, T.stair + 1, 5)));
    return { ...base, a: 'mountain', b: 'stairs' + ui.country, k, spread: .55, arc: .15, lift: .3, cam, sky: 1, skyKind: 'dusk', skyMix: 1, water: 1, land: 1, bloom: 1, stars: .3, fogD: .00001 };
  }
  if (t < T.endA) {
    const k = P01(t, T.nightA, T.nightB - T.nightA);
    let cam;
    const Lp = T.lapse;
    if (t < Lp[0]) cam = mixC(K.stairsUp, K.cityWide, sio(P01(t, T.nightA, T.nightB - T.nightA)));
    else if (t < Lp[0] + 1.2) cam = mixC(K.cityWide, K.city[0], sio(P01(t, Lp[0], 1.2)));
    else if (t < Lp[1]) cam = K.city[0];
    else if (t < Lp[2]) cam = mixC(K.city[0], K.city[1], sio(P01(t, Lp[1], 1.6)));
    else if (t < Lp[2] + 3.4) cam = mixC(K.city[1], K.city[2], sio(P01(t, Lp[2], 1.6)));
    else cam = mixC(K.city[2], K.cityWide, sio(P01(t, Lp[2] + 3.4, 1.8)));
    const on = [P01(t, Lp[0] + .2, 3.4), P01(t, Lp[1] + .2, 3.4), P01(t, Lp[2] + .2, 3.4)];
    return { ...base, a: 'stairs' + ui.country, b: 'city', k, spread: .5, arc: .2, lift: .25, cam, sky: 1, skyKind: 'night', skyMix: sio(P01(t, T.nightA, 4)), water: 1, land: 1, city: 1, cityOn: on, bloom: 1.25, stars: 1, fogD: .000008 };
  }
  // dawn: the windows go out, everyone comes back to the water; next year's box can send your light up a mountain
  const k = P01(t, T.endA, T.endB - T.endA - 1);
  const cam = mixC(K.cityWide, K.dawn, sio(P01(t, T.endA + .3, T.endB - T.endA - .3)));
  return { ...base, a: 'city', b: 'dawnTo', k, spread: .6, arc: .25, lift: .45, cam, sky: 1, skyKind: 'dawn', skyMix: sio(P01(t, T.endA + .5, 5)), water: 1, land: 1, city: 1 - P01(t, T.endA + 2.5, .5), cityOn: [1, 1, 1].map(() => 1 - P01(t, T.endA, 2.4)), bloom: 1, stars: 1 - .8 * P01(t, T.endA, 5), fogD: .00001 };
}

/* ---------------- render ---------------- */
let cur = 0, last = -1, dirty = true, prevT = performance.now(), pal;
const orbit = { yaw: 0, pitch: 0, ty: 0, tp: 0, zoom: 1, tz: 1, drag: null };
const pointer = { x: 0, y: 0, sx: 0, sy: 0, inside: false };
let lastNow = 0;
const ease = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));
function render(t, now) {
  const dt = Math.min(.1, lastNow ? (now - lastNow) / 1000 : 0); lastNow = now;
  // the card belongs to the moment it was opened: it goes away when the story moves
  if (!holdAt(t) && !$('card').hidden) { $('card').hidden = true; ui.hover = -1; }
  const f = sceneAt(t);
  // the camera: the story's, plus your look-around at a stop, plus a little breath
  let cam = f.cam;
  if (f.b === 'dawnTo' && reader && reader.role <= 4) {
    ui.endLook = ease(ui.endLook, ui.end >= 1 ? 1 : 0, 1.8, dt);
    if (ui.endLook > .001) {
      const p = peaks[reader.role], q = onSlope(peaks, p, Math.max(1, ui.end || 1), .5);
      const look = C([LAKE.cx + (p.x - LAKE.cx) * .55, 650, LAKE.cz - 3900], [q[0], Math.max(700, q[1]), p.z], 46);
      cam = mixC(cam, look, sio(ui.endLook));
    }
  }
  if (flyTo) {
    const u = sio(P01(now, flyTo.t0, 1600));
    if (Math.abs(t - flyTo.at) > .3) flyTo = null; else cam = mixC(cam, flyTo.cam, u);
  }
  const free = holdAt(t) && reader;
  if (!free) { orbit.ty = 0; orbit.tp = 0; orbit.tz = 1; }
  orbit.yaw += (orbit.ty - orbit.yaw) * .08; orbit.pitch += (orbit.tp - orbit.pitch) * .08; orbit.zoom += (orbit.tz - orbit.zoom) * .08;
  const target = new THREE.Vector3(...cam.t), eye = new THREE.Vector3(...cam.e);
  const off = eye.clone().sub(target);
  const sph = new THREE.Spherical().setFromVector3(off);
  const breath = f.paper > .5 ? 0 : 1;
  sph.theta += orbit.yaw + breath * (Math.sin(now / 5200) * .012 + pointer.sx * .025);
  sph.phi = cl(sph.phi + orbit.pitch + breath * (Math.cos(now / 6100) * .006 + pointer.sy * .012), .15, Math.PI - .2);
  sph.radius *= orbit.zoom;
  eye.copy(target).add(new THREE.Vector3().setFromSpherical(sph));
  camera.position.copy(eye); camera.lookAt(target);
  if (camera.fov !== cam.fov) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();

  // sky, light, water, land
  const sk = SKIES[f.skyKind], prevSky = SKIES[{ dusk: 'blue', night: 'dusk', dawn: 'night' }[f.skyKind] || 'blue'];
  const mk = f.skyMix ?? 1, mixCol = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), mk);
  const su = sky.material.uniforms;
  su.uTop.value.copy(mixCol(prevSky.top, sk.top)); su.uMid.value.copy(mixCol(prevSky.mid, sk.mid)); su.uLow.value.copy(mixCol(prevSky.low, sk.low));
  su.uSun.value.copy(mixCol(prevSky.sun, sk.sun)); su.uSunK.value = prevSky.sunK + (sk.sunK - prevSky.sunK) * mk; su.uOpacity.value = f.sky;
  const el = prevSky.sunEl + (sk.sunEl - prevSky.sunEl) * mk;
  const sunDir = new THREE.Vector3(.25, el, 1).normalize();
  su.uSunDir.value.copy(sunDir);
  sun.position.copy(sunDir).multiplyScalar(20000); sun.target.position.set(960, 0, 9000);
  sun.color.copy(su.uSun.value); sun.intensity = f.land * Math.max(0, el + .06) * 26;
  hemi.intensity = f.land * (f.skyKind === 'night' ? .35 : .8);
  moon.intensity = f.land * (f.skyKind === 'dusk' ? .35 * (1 - (f.skyMix ?? 1)) : f.skyKind === 'dawn' ? .3 + .8 * (1 - (f.skyMix ?? 1)) : 1.1);
  scene.background.setRGB(f.paper, f.paper, f.paper);
  // paper stays paper-white: tone mapping only outdoors
  const tm = f.paper > .5 ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  if (renderer.toneMapping !== tm) renderer.toneMapping = tm;
  stars.material.uniforms.uOpacity.value = f.stars; stars.material.uniforms.uTime.value = now / 1000;
  water.visible = f.water > .01; water.material.uniforms.alpha.value = f.water;
  water.material.uniforms.time.value = now / 4000;
  water.material.uniforms.sunDirection.value.copy(sunDir);
  terrain.visible = contours.visible = f.land > .01;
  contours.children.forEach(l => { l.material.opacity = .35 * P01(t, T.climbB - 2, 2) * (1 - P01(t, T.stairsA, 2)); });
  city.group.visible = f.city > .01;
  if (treads) treads.visible = f.b.startsWith('stairs') || f.a.startsWith('stairs');
  // the windows sort themselves when the story stops at the city; the reader can mix them up again
  const autoSort = sio(P01(t, T.city - 2.2, 1.8));
  if (t < T.city - 2.4 || t > T.endA) ui.sorted = null;
  ui.sortK = ui.sorted === null ? autoSort : ease(ui.sortK, ui.sorted ? 1 : 0, 1.6, dt);
  if (f.cityOn) city.set(f.cityOn, ui.skipDark, now / 1000, ui.sortK);
  $('sortbtn').textContent = ui.sortK > .5 ? 'Mix the windows up again' : 'Sort the windows by answer';
  scene.fog.density = f.fogD;
  scene.fog.color.copy(su.uLow.value).multiplyScalar(.6);
  bloom.strength = .7 * f.bloom; bloom.enabled = f.bloom > .01;

  // the people
  let fa = f.a, fb = f.b, fk = f.k;
  let fspread = f.spread, farc = f.arc, flift = f.lift;
  if (dawnAnim && fb === 'dawnTo' && fk >= .999) {
    const u = cl((now - dawnAnim.t0) / 4200);
    fa = 'dawnFrom'; fk = u; fspread = .45; farc = .15; flift = .35;
    if (u >= 1) dawnAnim = null;
  }
  if (countryAnim && fb.startsWith('stairs') && fk >= .999) {
    const u = cl((now - countryAnim.t0) / 1600);
    fa = 'stairs' + countryAnim.from; fb = 'stairs' + countryAnim.to; fk = u;
    if (u >= 1) countryAnim = null;
  }
  // your future: your light walks up your mountain
  if (reader && fb === 'mountain' && fk >= .999 && reader.role <= 4) {
    const L = places.layouts.mountain, q = ui.future >= 1 ? onSlope(peaks, peaks[reader.role], ui.future, .5) : (() => { const [x, z] = places.lakeXZ(S.N); return [x, 4, z]; })();
    L.P[S.N * 4] = q[0]; L.P[S.N * 4 + 1] = q[1] + 10; L.P[S.N * 4 + 2] = q[2];
    crowd.layout('mountain', L);
  }
  crowd.set({ a: fa, b: fb, k: fk, spread: fspread, arc: farc, lift: flift, n: S.N + 1, fogD: f.fogD * .6 });
  const U = crowd.uniforms;
  U.uTime.value = now / 1000; U.uViewH.value = innerHeight * renderer.getPixelRatio();
  U.uHover.value = ui.hover; U.uFollow.value = ui.follow;
  if (ui.filter && reader) U.uFilter.value.set(ui.filter.includes('role') ? reader.role : -9, ui.filter.includes('band') ? bandIndex(reader.years) : -9, ui.filter.includes('country') ? reader.country : -9, 1);
  else U.uFilter.value.set(-9, -9, -9, 0);
  pal.col[STYLE.LINE * 4 + 3] = reader ? .62 * (1 - (f.textA ?? 0)) : 0;
  crowd.styles(pal.col, pal.shp);
  composer.render();

  /* ---- the overlay ---- */
  stage.classList.toggle('dark', f.paper < .5);
  const formA = reader && t > T.GATE - .2 ? 1 - P01(t, T.GATE - .2, .5) : 1 - P01(t, T.GATE + 1, .3);
  $('form').style.opacity = formA; $('form').style.visibility = formA > .01 ? 'visible' : 'hidden';
  // the file's last rows, and yours typed in
  const textA = f.textA ?? 0, endA = P01(t, T.endB, 1);
  $('file').style.opacity = textA * (1 - endA);
  if (textA > .001) {
    const typed = t < T.endA ? P01(t, T.typeA, T.typeB - T.typeA) : 1;
    tail.forEach(l => {
      const p = toStage([l.x, l.y, 0]), q = toStage([l.x, l.y - 1, 0]);
      if (!p || !q) return;
      const h = q[1] - p[1];
      l.el.style.transform = `translate(${p[0]}px,${p[1] - h / 2}px)`; l.el.style.fontSize = (h * .68) + 'px'; l.el.style.lineHeight = h + 'px';
      if (l.you) l.el.textContent = readerRow().slice(0, Math.round(readerRow().length * typed));
    });
  }
  $('ending').style.opacity = endA; $('ending').style.visibility = endA > .01 ? 'visible' : 'hidden';
  // statements
  for (const s of statements) {
    const o = Math.min(eio(P01(t, s.a, .8)), 1 - P01(t, s.b - .6, .6));
    s.el.style.opacity = o; s.el.style.visibility = o > .002 ? 'visible' : 'hidden';
    s.el.style.transform = `translateY(${(1 - eio(P01(t, s.a, .8))) * 16}px)`;
    if (s.count && o > 0) s.hEl.textContent = fmt(Math.round(s.count * eio(P01(t, s.a, 1.8)))) + ' people.';
  }
  // labels in the world
  for (const a of anchors) {
    const o = Math.min(P01(t, a.a, .6), 1 - P01(t, a.b - .5, .5));
    const p = o > .002 ? toStage(a.pos) : null;
    if (!p) { a.el.style.visibility = 'hidden'; continue; }
    a.el.style.visibility = 'visible'; a.el.style.opacity = o;
    a.el.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%)`;
  }
  // you and your nearest row
  mark($('you'), S.N, { a: fa, b: fb, k: fk, spread: fspread, arc: farc, lift: flift }, reader && t > T.fallB - 1.5 && (t < T.nightA + 2 || t > T.endA + 3));
  mark($('near'), reader && reader.near ? reader.near.id - 1 : -1, { a: fa, b: fb, k: fk, spread: f.spread, arc: f.arc, lift: f.lift }, reader && t > T.craneA + 1.5 && t < T.nightA + 2);
  $('near').querySelector('span').textContent = reader && reader.near ? '#' + reader.near.id : '';
  const fv = reader && ui.follow >= 0 && f.paper < .5 && t > T.fallB - 1.5;
  const fbm = fb === 'city' && fk >= .999 && ui.sortK > .5 ? 'citySorted' : fb;
  mark($('follow'), ui.follow, { a: fbm === fb ? fa : fbm, b: fbm, k: fk, spread: f.spread, arc: f.arc, lift: f.lift }, fv);
  $('followbox').style.opacity = fv ? 1 : 0; $('followbox').classList.toggle('live', !!fv);
  if (fv) $('followwhere').textContent = followWhere(ui.follow, fb, fk);
  // the panels of each stop
  const panel = (id, a, b) => { const o = Math.min(P01(t, a, .5), 1 - P01(t, b - .4, .4)); const e = $(id); e.style.opacity = o; e.classList.toggle('live', o > .5 && !!reader); };
  panel('likeme', T.eye + 2, T.nightA + 1);
  panel('futurebox', T.mount - .5, T.stairsA + .3);
  panel('countries', T.stair - .5, T.nightA + .3);
  panel('citybox', T.city - .5, T.endA + .3);
  $('citylegend').style.opacity = Math.min(P01(t, T.lapse[0], .6), 1 - P01(t, T.endA - .2, .4));
  $('futurelab').textContent = futureText();
  // chapter navigation
  $('nav').querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', t >= +b.dataset.t - .01 && (i === STOPS.length - 1 || t < STOPS[i + 1][1] - .01)));
  $('notes').textContent = NOTES[[...BEATS].reverse().find(b => b <= t + .01) ?? 0] || '';
  $('hint').style.opacity = holdAt(t) && reader && t > T.eye && t < T.endA ? .8 : 0;
  // city: your window
  if (ui.ai && reader) { const b = places.cityPlan.buildings[2], k = b.counts.slice(0, 4).reduce((s, v) => s + v, 0); city.you(Math.floor(k / b.cols), k % b.cols, 1); }
}

function futureText() {
  if (!reader) return '';
  const y = ui.future, r = reader.role;
  if (r > 4) return 'Your role has no mountain here: the five roles of the heatmap.';
  if (y < 1) return 'At 0 years you stay at the water, with everyone whose WorkExp is blank.';
  const band = HEAT_BANDS.find(b => y >= b[1] && y <= b[2]);
  const cell = S.heat.find(d => d.role_order === r && d.band === band[0]);
  const country = ui.country, pb = PAY_BANDS.find(b => y >= b[1] && y <= b[2]);
  const pay = S.pay.find(d => d.country === SCOPES[country] && d.band === pb[0]);
  return `At ${y} years you would stand among ${fmt(cell.n)} ${ROLE_NAMES[r].toLowerCase()} developers with ${band[0]} years (${Math.round(cell.pct)}% of them).` +
    (pay && pay.displayed ? ` Median pay at ${pb[0]} years in ${SCOPES[country]}: ${kUSD(pay.median)}.` : '');
}

function mark(el, i, f, vis) {
  if (!vis || i < 0) { el.style.opacity = 0; return; }
  const A = crowd.raw(f.a).P, B = crowd.raw(f.b).P;
  const p = toStage(personAt(A, B, i, f.k, f.spread, f.arc, f.lift));
  if (!p) { el.style.opacity = 0; return; }
  el.style.opacity = 1; el.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%)`;
}

/* ---------------- meeting people: hover a lantern ---------------- */
const pickCache = { name: null, xy: null, t: -1 };
function pick(mx, my) {
  if (!places || !reader) return -1;
  const f = sceneAt(cur);
  if (!reader || !holdAt(cur) || f.paper > .5 || f.k < .999 || f.b === 'city') return -1;
  const B = crowd.raw(f.b).P, n = S.N;
  const vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
  let best = -1, bd = 14 * 14;
  const W = innerWidth, Hh = innerHeight;
  for (let i = 0; i < n; i++) {
    if (Math.floor(crowd.raw(f.b).S[i]) === STYLE.HIDDEN) continue;
    const x = B[i * 4], y = B[i * 4 + 1], z = B[i * 4 + 2];
    const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    if (w <= 1) continue;
    const sx = ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w + 1) / 2 * W, sy = (1 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w) / 2 * Hh;
    const d = (sx - mx) ** 2 + (sy - my) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
function personCard(i) {
  const P = S.P;
  if (i === S.N) return { h: 'You', p: 'Row 49,192' };
  const role = P.role[i] === NONE ? 'No role given' : P.role[i] === 6 ? 'Another role' : ROLE_ANSWERS[P.role[i]];
  const yrs = P.exp[i] === NONE ? 'years of work: NA' : `${P.exp[i]} year${P.exp[i] === 1 ? '' : 's'} of work`;
  const ctry = P.country[i] === NONE ? 'country: NA' : P.country[i] === 6 ? 'another country' : COUNTRY_NAMES[P.country[i]];
  const ai = P.ai[i] === NONE ? 'skipped the AI question' : ['', 'uses AI tools daily', 'uses AI tools weekly', 'uses AI tools monthly or less', 'does not use AI tools yet', 'does not use AI tools'][P.ai[i]];
  const tr = P.trust[i] === NONE ? '' : ' · ' + ['', 'highly distrusts', 'somewhat distrusts', 'neither trusts nor distrusts', 'somewhat trusts', 'highly trusts'][P.trust[i]] + ' the output';
  return { h: `Row ${fmt(i + 1)}`, p: `${role} · ${yrs} · ${ctry} · ${ai}${tr}` };
}

addEventListener('pointermove', e => {
  pointer.x = e.clientX; pointer.y = e.clientY;
  pointer.sx = (e.clientX / innerWidth - .5) * 2; pointer.sy = (e.clientY / innerHeight - .5) * 2;
  if (orbit.drag) {
    orbit.ty = orbit.drag.yaw - (e.clientX - orbit.drag.x) * .004;
    orbit.tp = cl(orbit.drag.pitch - (e.clientY - orbit.drag.y) * .003, -.5, .5);
    dirty = true; return;
  }
  if (e.target.closest && e.target.closest('.hit, button, input, label, form')) return;
  const i = pick(e.clientX, e.clientY);
  if (i !== ui.hover) { ui.hover = i; dirty = true; }
  const card = $('card'), st = i < 0 ? stepAt(e.clientX, e.clientY) : -1;
  if (i >= 0 || st >= 0) {
    const c = i >= 0 ? personCard(i) : stepCard(st);
    card.querySelector('b').textContent = c.h; card.querySelector('span').textContent = c.p;
    card.hidden = false;
    const cw = card.offsetWidth, ch = card.offsetHeight;
    const cx = e.clientX + 16 + cw > innerWidth - 8 ? e.clientX - 16 - cw : e.clientX + 16, cy = e.clientY + 16 + ch > innerHeight - 8 ? e.clientY - 16 - ch : e.clientY + 16;
    card.style.transform = `translate(${cx}px,${cy}px)`;
  } else card.hidden = true;
});
const press = { x: 0, y: 0 };
canvas.addEventListener('pointerdown', e => { press.x = e.clientX; press.y = e.clientY; if (holdAt(cur) && reader) { orbit.drag = { x: e.clientX, y: e.clientY, yaw: orbit.ty, pitch: orbit.tp }; canvas.setPointerCapture(e.pointerId); } });
addEventListener('pointerup', () => { orbit.drag = null; });
canvas.addEventListener('wheel', e => { if (e.ctrlKey && holdAt(cur)) { e.preventDefault(); orbit.tz = cl(orbit.tz * (1 + e.deltaY * .001), .4, 1.6); } }, { passive: false });
canvas.addEventListener('dblclick', () => { orbit.ty = orbit.tp = 0; orbit.tz = 1; flyTo = null; });
// click a mountain on the land to fly there
canvas.addEventListener('click', e => {
  if (!places) return;
  if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) return;     // that was a drag
  if (ui.hover >= 0) { follow(ui.hover === ui.follow ? -1 : ui.hover); return; }
  const f = sceneAt(cur);
  if (f.b !== 'mountain' || f.k < .999 || !holdAt(cur)) return;
  const ray = new THREE.Raycaster(), m = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(m, camera);
  const hit = ray.intersectObject(terrain)[0];
  if (!hit) return;
  let best = 0, bd = Infinity;
  peaks.forEach((p, r) => { const d = (hit.point.x - p.x) ** 2 + (hit.point.z - p.z) ** 2; if (d < bd) { bd = d; best = r; } });
  flyToPeak(best);
});

/** the step of the stairs under the pointer, or -1 */
function stepAt(mx, my) {
  if (!places || !reader) return -1;
  const f = sceneAt(cur);
  if (!reader || !holdAt(cur) || !f.b.startsWith('stairs') || f.k < .999 || !stairMeshes.length) return -1;
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(mx / innerWidth * 2 - 1, -(my / innerHeight) * 2 + 1), camera);
  const hit = ray.intersectObjects(stairMeshes)[0];
  return hit ? hit.object.userData.step : -1;
}

/* ---------------- following one person through the story ---------------- */
function follow(i) {
  ui.follow = i; dirty = true;
  if (i < 0) return;
  const c = personCard(i);
  $('followbox').querySelector('b').textContent = c.h;
  $('followwho').textContent = c.p;
  $('follow').querySelector('span').textContent = c.h;
}
function followWhere(i, fb, k) {
  if (k < .999 || i === S.N) return '';
  const P = S.P, L = places.layouts[fb], st = L ? Math.floor(L.S[i]) : -1;
  if (st === STYLE.DIM) return 'Not in this picture: another role or another country. Their light waits on the water.';
  if (st === STYLE.NA) return 'Not in this picture: a field this picture needs is empty in their row.';
  if (fb === 'lakeYou') return 'On the water, with everyone else.';
  if (fb === 'mountain') return `On the ${['full-stack', 'back-end', 'front-end', 'architect', 'desktop / enterprise'][P.role[i]]} mountain, ${P.exp[i]} years up.`;
  if (fb.startsWith('stairs')) return `On the stairs of ${SCOPES[ui.country]}: paid ${kUSD(P.pay[i])} a year.`;
  if (fb === 'city') return P.ai[i] === NONE ? 'A window in the grey annex: they skipped the AI question.' : P.ai[i] > 3 ? 'A dark window: they do not use AI tools.'
    : P.trust[i] === NONE ? 'A grey window: they use AI tools and skipped the trust question.' : P.trust[i] >= 4 ? 'A warm window: they use AI tools and trust the output.'
      : P.trust[i] === 3 ? 'A cold window: they use AI tools and neither trust nor distrust the output.' : 'A cold window: they use AI tools and distrust the output.';
  return '';
}

/* ---------------- next year's box ---------------- */
/** next year's answer: your light leaves the water for your mountain, at the height of the years you typed, and
    everyone on the five mountains who gave the same band of years in 2025 rises with it */
let dawnRisers = 0;
function moveDawn() {
  const L = places.layouts.lakeYou, M = places.layouts.mountain, i = S.N, cur = crowd.raw('dawnTo');
  const to = { P: L.P.slice(), S: L.S.slice() };
  dawnRisers = 0;
  if (ui.end >= 1) {
    const band = HEAT_BANDS.find(b => ui.end >= b[1] && ui.end <= b[2]);
    for (let j = 0; j < S.N; j++) {
      const e = S.P.exp[j];
      if (e === NONE || e < band[1] || e > band[2] || Math.floor(M.S[j]) !== STYLE.INK) continue;
      to.P.set(M.P.subarray(j * 4, j * 4 + 4), j * 4); to.S[j] = M.S[j]; dawnRisers++;
    }
    if (reader && reader.role <= 4) { const q = onSlope(peaks, peaks[reader.role], ui.end, .5); to.P.set([q[0], q[1] + 10, q[2], 0], i * 4); }
  }
  crowd.layout('dawnFrom', { P: cur.P.slice(), S: cur.S.slice() }); crowd.layout('dawnTo', to);
  dawnAnim = { t0: performance.now() }; dirty = true;
}
function endAnswer() {
  moveDawn();
  const out = $('endout');
  if (ui.end === null) { out.textContent = ''; return; }
  if (ui.end === 0) { out.textContent = 'Zero again: the box stays blank, and you stay at the water. That is where most people start.'; return; }
  const band = HEAT_BANDS.find(b => ui.end >= b[1] && ui.end <= b[2]);
  const where = reader && reader.role <= 4 ? `your light would climb the ${['full-stack', 'back-end', 'front-end', 'architect', 'desktop / enterprise'][reader.role]} mountain` : 'your role has no mountain here, so your light stays at the water';
  out.textContent = `With ${ui.end} year${ui.end === 1 ? '' : 's'}, ${where}. Rising with it: the ${fmt(dawnRisers)} people on these five mountains who gave ${band[0]} years in 2025.`;
}

/* ---------------- the loop ---------------- */
/* quality: if frames come slowly (over 24 ms on average for two seconds of real frames), draw fewer pixels.
   Frames over 100 ms (a hidden tab, a pause) do not count. The level only goes down. */
const quality = { n: 0, sum: 0, level: 0, ratios: [Math.min(2, devicePixelRatio), Math.min(1.25, devicePixelRatio), Math.min(1, devicePixelRatio)] };
function watchQuality(ms) {
  if (document.hidden || ms <= 0 || ms > 100 || quality.level >= quality.ratios.length - 1) return;
  quality.sum += ms; quality.n++;
  if (quality.n < 120) return;
  if (quality.sum / quality.n > 24) {
    quality.level++;
    renderer.setPixelRatio(quality.ratios[quality.level]); composer.setPixelRatio(quality.ratios[quality.level]); fit();
    console.info(`Developers Like You: drawing at pixel ratio ${quality.ratios[quality.level]} to keep the frames smooth.`);
  }
  quality.n = quality.sum = 0;
}
function frame(now) {
  watchQuality(now - prevT);
  const dt = Math.min(.1, (now - prevT) / 1000); prevT = now;
  let target = still !== null ? +still : timeAtScroll(scrollY);
  if (!reader && still === null && target > T.GATE) target = T.GATE;
  const d = target - cur, ad = Math.abs(d);
  if (ad < 1e-3) cur = target; else cur += Math.sign(d) * Math.max(ad * (1 - Math.exp(-(8 + .6 * ad) * dt)), Math.min(ad, .6 * dt));
  render(cur, now);
  requestAnimationFrame(frame);
}
addEventListener('scroll', () => { if (!reader && still === null && scrollY > scrollAtTime(T.GATE) + 4) scrollTo(0, scrollAtTime(T.GATE)); }, { passive: true });
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('form, input')) return;
  if (e.key === 'n' || e.key === 'N') { document.body.classList.toggle('show-notes'); return; }
  const fwd = ['ArrowRight', 'PageDown', ' '].includes(e.key), back = ['ArrowLeft', 'PageUp'].includes(e.key);
  if (!fwd && !back) return;
  e.preventDefault();
  const now = timeAtScroll(scrollY);
  const b = fwd ? BEATS.find(x => x > now + .05) : [...BEATS].reverse().find(x => x < now - .05);
  if (b !== undefined) scrollTo({ top: scrollAtTime(b) });
});

pal = palette();
window.__world = { quality, now: () => cur, scrollAtTime, timeAtScroll, T, renderer, scene, bloom, get water() { return water; }, get city() { return city; }, get crowd() { return crowd; }, get terrain() { return terrain; } };
main();
