"""Check that the per-respondent tables agree with the aggregate tables.

The page prints numbers from the aggregate tables (data/*_2025.csv, data/ai_trends.csv) and places one dot per
2025 respondent from data/people_2025.csv (the 2023 and 2024 dots come straight from the counts in ai_trends.csv).
Sections 1-7 recompute from people_2025.csv every count a scene draws and compare it with the aggregate tables.
Sections 8-10 read the raw 2025 file: they recompute the pen counts beside each chart, print the pay axis limits,
check the rows the page prints verbatim, and re-select data/nearest_2025.csv.

Not reproduced: the 26 individual "other" roles of role_share_2025.csv (only their sum),
languages_wanted_by_experience_2025.csv (Java and C# are not coded) and story_cards_2025.csv.

It shares no code with scripts/build_data.py and uses the Python standard library only.

Run from the repository root:  python scripts/check_people.py
Exit code 0 = no differences.
"""
import csv
import sys
from collections import Counter, defaultdict
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
RAW_2025 = DATA / "raw" / "results_2025.csv"
SCOPES = ["All respondents", "Canada", "United States", "United Kingdom", "Germany", "India"]   # code 0 = all
ROLES = ["Developer, full-stack", "Developer, back-end", "Developer, front-end",
         "Architect, software or solutions", "Developer, desktop or enterprise applications", "Student"]
HEAT_ROLES = ["Full-stack", "Back-end", "Front-end", "Architect", "Enterprise / desktop"]
HEAT_BANDS = [("1–5", 1, 5), ("6–10", 6, 10), ("11–15", 11, 15), ("16–20", 16, 20), ("21–30", 21, 30),
              ("31–40", 31, 40), ("41–50", 41, 50), ("50+", 51, 10 ** 9)]
PAY_BANDS = [("1–2", 1, 2), ("3–5", 3, 5), ("6–10", 6, 10), ("11–20", 11, 20), ("21+", 21, 10 ** 9)]
LANGS = ["Python", "SQL", "HTML/CSS", "JavaScript", "TypeScript", "Rust", "Bash/Shell", "Go"]
FREQ = ["Daily", "Weekly", "Monthly or less", "Not yet, planning", "No plans"]
TRUST = ["Highly distrust", "Somewhat distrust", "Neither trust nor distrust", "Somewhat trust", "Highly trust"]

problems = []


def read(name):
    with open(DATA / name, newline="", encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def num(v):
    return None if v == "" else int(v)


def same(label, got, want, tol=1e-9):
    if isinstance(want, (int, str)) or got is None:
        ok = got == want
    else:
        ok = abs(got - want) <= tol * max(1.0, abs(want))
    if not ok:
        problems.append(f"{label}: dots give {got}, table has {want}")


def in_scope(p, s):
    return s == 0 or p["country"] == s


def percentile(sorted_v, q):
    """Linear interpolation between closest ranks (the same definition as numpy's default)."""
    pos = (len(sorted_v) - 1) * q
    lo = int(pos)
    hi = min(lo + 1, len(sorted_v) - 1)
    return sorted_v[lo] + (sorted_v[hi] - sorted_v[lo]) * (pos - lo)


people = [{k: num(v) for k, v in r.items()} for r in read("people_2025.csv")]
checked = Counter()

# 1. role shares (named roles; the "other role" code groups the rest)
for r in read("role_share_2025.csv"):
    s = SCOPES.index(r["country"])
    pop = [p for p in people if in_scope(p, s)]
    same(f"role_share {r['country']} respondents_n", len(pop), int(r["respondents_n"]))
    same(f"role_share {r['country']} answered_n", sum(p["role"] is not None for p in pop), int(r["answered_n"]))
    if r["role"] in ROLES:
        same(f"role_share {r['country']} {r['role']} n", sum(p["role"] == ROLES.index(r["role"]) for p in pop), int(r["n"]))
    else:
        checked["role_share other-role rows (summed below)"] += 1
    checked["role_share rows"] += 1
for s, name in enumerate(SCOPES):
    other = sum(int(r["n"]) for r in read("role_share_2025.csv") if r["country"] == name and r["role"] not in ROLES)
    same(f"role_share {name} other roles", sum(p["role"] == 6 for p in people if in_scope(p, s)), other)

# 2. role x experience heatmap
for r in read("role_experience_2025.csv"):
    s, ri = SCOPES.index(r["country"]), HEAT_ROLES.index(r["role"])
    lab, lo, hi = next(b for b in HEAT_BANDS if b[0] == r["band"])
    pop = [p for p in people if in_scope(p, s) and p["role"] == ri and p["exp"] is not None]
    same(f"heatmap {r['country']} {r['role']} role_n", len(pop), int(r["role_n"]))
    same(f"heatmap {r['country']} {r['role']} {lab} n", sum(lo <= p["exp"] <= hi for p in pop), int(r["n"]))
    checked["heatmap cells"] += 1

# 3. pay by experience (professional developers, pay > 0, a WorkExp; countries only)
for r in read("pay_by_experience_2025.csv"):
    s = SCOPES.index(r["country"])
    lab, lo, hi = next(b for b in PAY_BANDS if b[0] == r["band"])
    v = sorted(p["pay"] for p in people if in_scope(p, s) and p["pro"] == 1 and p["pay"] is not None
               and p["exp"] is not None and lo <= p["exp"] <= hi)
    same(f"pay {r['country']} {lab} n", len(v), int(r["n"]))
    for q, col in [(.25, "q1"), (.5, "median"), (.75, "q3")]:
        same(f"pay {r['country']} {lab} {col}", percentile(v, q), float(r[col]))
    checked["pay bands"] += 1

# 4. languages used / want, among respondents who answered both
for r in read("languages_2025.csv"):
    s, bit = SCOPES.index(r["country"]), 1 << LANGS.index(r["language"])
    base = [p for p in people if in_scope(p, s) and p["used"] is not None and p["want"] is not None]
    same(f"languages {r['country']} base", len(base), int(r["denominator_n"]))
    same(f"languages {r['country']} {r['language']} used_n", sum(bool(p["used"] & bit) for p in base), int(r["used_n"]))
    same(f"languages {r['country']} {r['language']} want_n", sum(bool(p["want"] & bit) for p in base), int(r["want_n"]))
    checked["language rows"] += 1

# 5. AI use and trust, 2025 (the 2023 and 2024 crowds are drawn straight from ai_trends.csv)
for r in read("ai_trends.csv"):
    s, y = SCOPES.index(r["country"]), int(r["year"])
    if y != 2025:
        # the page rebuilds the count of users who trust from trust_pct x trust_answered_n: it must be a whole number
        k = float(r["trust_pct"]) * int(r["trust_answered_n"]) / 100
        same(f"ai {r['country']} {y} trusting users is a whole number", round(k, 6), float(round(k)))
        checked["ai year rows (2023, 2024)"] += 1
        continue
    pop = [p for p in people if in_scope(p, s)]
    users = [p for p in pop if p["ai"] is not None and p["ai"] <= 3]
    t_ans = [p for p in users if p["trust"] is not None]
    same(f"ai {r['country']} 2025 respondents_n", len(pop), int(r["respondents_n"]))
    same(f"ai {r['country']} 2025 use_answered_n", sum(p["ai"] is not None for p in pop), int(r["use_answered_n"]))
    same(f"ai {r['country']} 2025 users_n", len(users), int(r["users_n"]))
    same(f"ai {r['country']} 2025 trust_answered_n", len(t_ans), int(r["trust_answered_n"]))
    same(f"ai {r['country']} 2025 trust_pct", 100 * sum(p["trust"] in (4, 5) for p in t_ans) / len(t_ans), float(r["trust_pct"]))
    checked["ai year rows (2025)"] += 1

# 6. AI use by experience (professional developers who answered and gave a WorkExp)
for r in read("ai_use_by_experience_2025.csv"):
    s = SCOPES.index(r["country"])
    young = r["group"].startswith("1")
    g = [p for p in people if in_scope(p, s) and p["pro"] == 1 and p["ai"] is not None and p["exp"] is not None
         and (p["exp"] <= 5) == young]
    same(f"ai by exp {r['country']} {r['group']} n", len(g), int(r["n"]))
    same(f"ai by exp {r['country']} {r['group']} use_pct", 100 * sum(p["ai"] <= 3 for p in g) / len(g), float(r["use_pct"]))
    checked["ai-by-experience rows"] += 1

# 7. trust by frequency (respondents who answered both)
for r in read("ai_trust_by_frequency_2025.csv"):
    f, t = FREQ.index(r["frequency"]) + 1, TRUST.index(r["trust"]) + 1
    g = [p for p in people if p["ai"] == f and p["trust"] is not None]
    same(f"trust by freq {r['frequency']} group_n", len(g), int(r["group_n"]))
    same(f"trust by freq {r['frequency']} {r['trust']} n", sum(p["trust"] == t for p in g), int(r["n"]))
    checked["trust-by-frequency rows"] += 1

# 8-10 read the raw 2025 file directly
COUNTRY_FULL = ["Canada", "United States of America", "United Kingdom of Great Britain and Northern Ireland",
                "Germany", "India"]
ROW_COLUMNS = ["ResponseId", "DevType", "WorkExp", "Country", "LanguageWantToWorkWith", "AISelect", "AIAcc"]
PRO = "I am a developer by profession"


def blank(v):
    return v in ("", "NA")


if RAW_2025.exists():
    csv.field_size_limit(10 ** 7)
    with open(RAW_2025, newline="", encoding="utf-8-sig") as f:
        raw = [{k: r[k] for k in ROW_COLUMNS + ["MainBranch", "ConvertedCompYearly"]} for r in csv.DictReader(f)]
    raw.sort(key=lambda r: int(r["ResponseId"]))

    def role_of(r):
        return None if blank(r["DevType"]) else (ROLES.index(r["DevType"]) if r["DevType"] in ROLES else 6)

    def country_of(r):
        return None if blank(r["Country"]) else (COUNTRY_FULL.index(r["Country"]) + 1 if r["Country"] in COUNTRY_FULL else 6)

    def years_of(r):
        return None if blank(r["WorkExp"]) else int(float(r["WorkExp"]))

    def pay_of(r):
        return None if blank(r["ConvertedCompYearly"]) or float(r["ConvertedCompYearly"]) <= 0 else 1

    # 8. pens: the counts each scene prints beside its chart, from the raw file and from people_2025.csv
    def towers_pens(rows, role, years):
        out = Counter()
        for r in rows:
            ro, ye = role(r), years(r)
            out["no role" if ro is None else "another role or student" if ro > 4 else "no WorkExp" if ye is None else "base"] += 1
        return out

    a = towers_pens(raw, role_of, years_of)
    b = towers_pens(people, lambda p: p["role"], lambda p: p["exp"])
    for k in a:
        same(f"towers pen '{k}'", b[k], a[k])
        checked["towers pens"] += 1
    print("  towers:", dict(a))

    def pay_pens(rows, c, country, pro, pay, years):
        out = Counter()
        for r in rows:
            out["NA Country" if country(r) is None else "another country" if country(r) != c else
                "not professional" if not pro(r) else "NA pay" if pay(r) is None else
                "NA WorkExp" if years(r) is None else "base"] += 1
        return out

    for c in range(1, 6):
        a = pay_pens(raw, c, country_of, lambda r: r["MainBranch"] == PRO, pay_of, years_of)
        b = pay_pens(people, c, lambda p: p["country"], lambda p: p["pro"] == 1, lambda p: p["pay"], lambda p: p["exp"])
        for k in a:
            same(f"pay pen {SCOPES[c]} '{k}'", b[k], a[k])
            checked["pay pens"] += 1
        # the axis limit: the 97th percentile of the base, rounded up (to $50K above $200K, $25K above $50K, else $10K)
        v = sorted(p["pay"] for p in people if p["country"] == c and p["pro"] == 1 and p["pay"] is not None and p["exp"] is not None)
        q = percentile(v, .97)
        step = 50000 if q > 200000 else 25000 if q > 50000 else 10000
        limit = -(-q // step) * step
        print(f"  pay {SCOPES[c]:15s} axis limit ${limit / 1000:,.0f}K, {sum(x > limit for x in v):,} above it; pens {dict(a)}")

    # 9. the rows the page prints verbatim
    by_id = {int(r["ResponseId"]): r for r in raw}
    printed = read("file_rows_2025.csv")
    for r in printed:
        src = by_id[int(r["ResponseId"])]
        for k in ROW_COLUMNS:
            want = "NA" if blank(src[k]) else (str(int(float(src[k]))) if k == "WorkExp" else src[k])
            same(f"file row {r['ResponseId']} {k}", r[k], want)
        checked["printed rows"] += 1
    ids = {r["ResponseId"] for r in printed}
    for i in list(range(1, 41)) + list(range(len(raw) - 7, len(raw) + 1)):
        if str(i) not in ids:
            problems.append(f"file_rows_2025.csv is missing row {i}")

    # 10. nearest row: re-select by the written rule. Same role and country (else drop the country); years >= 1:
    #     closest WorkExp among those who gave one; years = 0: a blank WorkExp, not a developer by profession first;
    #     otherwise the closest WorkExp with a blank as 0; lowest ResponseId on a tie.
    pool = [(int(r["ResponseId"]), role_of(r), country_of(r), years_of(r), r["MainBranch"] == PRO) for r in raw]
    pool = [x for x in pool if x[1] is not None and x[2] is not None]
    for r in read("nearest_2025.csv"):
        role, country, y = int(r["answer_role"]), int(r["answer_country"]), int(r["answer_years"])
        cands, match = [x for x in pool if x[1] == role and x[2] == country], 0
        if not cands:
            cands, match = [x for x in pool if x[1] == role], 1
        known = [x for x in cands if x[3] is not None]
        blanks = [x for x in cands if x[3] is None]
        if y == 0 and blanks:
            pick = min([x for x in blanks if not x[4]] or blanks)[0]
        elif y >= 1 and known:
            pick = min(known, key=lambda x: (abs(x[3] - y), x[0]))[0]
        else:
            pick = min(cands, key=lambda x: (abs((x[3] or 0) - y), x[0]))[0]
        same(f"nearest {role}/{country}/{y} response_id", pick, int(r["response_id"]))
        same(f"nearest {role}/{country}/{y} match", match, int(r["match"]))
        checked["nearest rows re-selected"] += 1
        if str(pick) not in ids:
            problems.append(f"nearest row {pick} is not in file_rows_2025.csv")

    # 11. the length of each printed row (the length of its grey line in the opening)
    import io
    lens = {p["id"]: p["row_len"] for p in people}
    for r in raw:
        cells = ["NA" if blank(r[k]) else (str(int(float(r[k]))) if k == "WorkExp" else r[k]) for k in ROW_COLUMNS]
        buf = io.StringIO()
        csv.writer(buf, lineterminator="").writerow(cells)
        same(f"row_len {r['ResponseId']}", lens[int(r["ResponseId"])], len(buf.getvalue()))
    checked["row lengths"] += len(raw)
else:
    problems.append("data/raw/results_2025.csv not found: pens, printed rows and nearest rows were not checked")

print()
for k, v in checked.items():
    print(f"{v:6d}  {k}")
print(f"\n{len(people):,} respondents in people_2025.csv")
if problems:
    print(f"\n{len(problems)} differences:")
    print("\n".join(problems[:50]))
    sys.exit(1)
print("No differences.")
