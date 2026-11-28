/* Loads the tables behind the story.

   Dots come from data/people_2025.csv: one row per 2025 respondent, coded (see data/PROVENANCE.md).
   Every printed number comes from the aggregate tables, as before. On load, the counts each scene draws
   are compared with those tables, and the result is written to the console. */

export const ROLE_NAMES = ['Full-stack', 'Back-end', 'Front-end', 'Architect', 'Desktop / enterprise', 'Student', 'Another role'];
export const ROLE_ANSWERS = ['Developer, full-stack', 'Developer, back-end', 'Developer, front-end',
  'Architect, software or solutions', 'Developer, desktop or enterprise applications', 'Student', 'Another role'];
export const COUNTRY_NAMES = ['', 'Canada', 'United States', 'United Kingdom', 'Germany', 'India', 'Somewhere else'];
export const HEAT_BANDS = [['1–5', 1, 5], ['6–10', 6, 10], ['11–15', 11, 15], ['16–20', 16, 20], ['21–30', 21, 30],
  ['31–40', 31, 40], ['41–50', 41, 50], ['50+', 51, 1e9]];
export const PAY_BANDS = [['1–2', 1, 2], ['3–5', 3, 5], ['6–10', 6, 10], ['11–20', 11, 20], ['21+', 21, 1e9]];
export const SCOPES = ['All respondents', 'Canada', 'United States', 'United Kingdom', 'Germany', 'India'];
export const NONE = -1;               // a missing answer in the typed arrays

const int = v => (v === '' || v === undefined ? NONE : +v);

export async function loadStory(dir = 'data/') {
  const [rows, nearest, printed, heat, ai, pay, roleShare] = await Promise.all([
    d3.text(dir + 'people_2025.csv'),
    d3.csv(dir + 'nearest_2025.csv', d3.autoType),
    d3.csv(dir + 'file_rows_2025.csv'),
    d3.csv(dir + 'role_experience_2025.csv', d3.autoType),
    d3.csv(dir + 'ai_trends.csv', d3.autoType),
    d3.csv(dir + 'pay_by_experience_2025.csv', d3.autoType),
    d3.csv(dir + 'role_share_2025.csv', d3.autoType)
  ]);

  // people_2025.csv -> typed columns, index = ResponseId - 1 (ids run 1..49,191 without gaps)
  const lines = d3.csvParseRows(rows);
  const head = lines.shift();
  const N = lines.length;
  const col = name => head.indexOf(name);
  const P = {
    N,
    id: new Int32Array(N), role: new Int8Array(N), exp: new Int16Array(N), country: new Int8Array(N),
    pro: new Uint8Array(N), pay: new Float64Array(N), used: new Int16Array(N), want: new Int16Array(N),
    ai: new Int8Array(N), trust: new Int8Array(N), row_len: new Int16Array(N)
  };
  const cols = ['id', 'role', 'exp', 'country', 'pro', 'pay', 'used', 'want', 'ai', 'trust', 'row_len'].map(c => [c, col(c)]);
  lines.forEach((r, i) => { for (const [c, j] of cols) P[c][i] = int(r[j]); });
  for (let i = 0; i < N; i++) if (P.id[i] !== i + 1) throw new Error(`people_2025.csv: row ${i + 1} has id ${P.id[i]}`);

  const printedById = new Map(printed.map(r => [+r.ResponseId, r]));
  const nearestOf = (role, country, years) => {
    const y = Math.max(0, Math.min(50, Math.round(years)));
    const r = nearest.find(d => d.answer_role === role && d.answer_country === country && d.answer_years === y);
    return r ? { id: r.response_id, match: r.match, row: printedById.get(r.response_id) } : null;
  };

  // the build writes displayed as True/False, which d3.autoType leaves as (always truthy) strings
  for (const d of [...heat, ...pay]) d.displayed = d.displayed === true || d.displayed === 'True';

  const story = {
    P, N, nearestOf, printedById, scopeName: c => SCOPES[c] || SCOPES[0],
    fileHead: printed.filter(r => +r.ResponseId <= 40),
    fileTail: printed.filter(r => +r.ResponseId > N - 8),
    heat: heat.filter(d => d.country === 'All respondents'),
    heatAll: heat,
    ai, pay, roleShare,
    respondents: roleShare.find(d => d.country === 'All respondents').respondents_n
  };
  story.checks = checkCounts(story);
  return story;
}

/* The counts each scene draws, compared with the aggregate tables the page prints from. */
function checkCounts(S) {
  const { P, N } = S;
  const out = [];
  const ok = (label, got, want) => out.push({ label, got, want, ok: got === want });
  ok('crowd: dots = respondents', N, S.respondents);
  // towers: five roles x eight experience bands
  for (const r of S.heat) {
    const ri = ['Full-stack', 'Back-end', 'Front-end', 'Architect', 'Enterprise / desktop'].indexOf(r.role);
    const [, lo, hi] = HEAT_BANDS.find(b => b[0] === r.band);
    let n = 0;
    for (let i = 0; i < N; i++) if (P.role[i] === ri && P.exp[i] >= lo && P.exp[i] <= hi) n++;
    ok(`towers: ${r.role} ${r.band}`, n, r.n);
  }
  // night, 2025: answered the use question, users, users who answered trust
  const a = S.ai.find(d => d.country === 'All respondents' && d.year === 2025);
  let answered = 0, users = 0, trustAns = 0;
  for (let i = 0; i < N; i++) {
    if (P.ai[i] === NONE) continue;
    answered++;
    if (P.ai[i] <= 3) { users++; if (P.trust[i] !== NONE) trustAns++; }
  }
  // pay: professional developers with pay and a WorkExp, per country and band
  for (const r of S.pay) {
    const c = SCOPES.indexOf(r.country);
    const [, lo, hi] = PAY_BANDS.find(b => b[0] === r.band);
    let n = 0;
    for (let i = 0; i < N; i++) if (P.country[i] === c && P.pro[i] === 1 && P.pay[i] !== NONE && P.exp[i] >= lo && P.exp[i] <= hi) n++;
    ok(`pay: ${r.country} ${r.band}`, n, r.n);
  }
  ok('night 2025: answered use', answered, a.use_answered_n);
  ok('night 2025: users', users, a.users_n);
  ok('night 2025: users who answered trust', trustAns, a.trust_answered_n);
  const bad = out.filter(c => !c.ok);
  if (bad.length) console.error('[check] dot counts differ from the tables:', bad);
  else console.info(`[check] ${out.length} dot counts match the aggregate tables`);
  return out;
}
