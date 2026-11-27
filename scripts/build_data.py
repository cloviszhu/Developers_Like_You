"""Build the aggregated CSVs used by the website from the raw Stack Overflow survey files.

Input : data/raw/results_{2023,2024,2025}.csv  (official StackExchange/Survey archive, commit 32a1145)
Output: data/*.csv  (small, chart-ready tables loaded by the site with d3.csv)

Year rule: the AI trend uses 2023-2025. Every other table uses 2025 only.
Scope rule: the tables behind the story charts have one block for all respondents and one per country in
COUNTRIES (pay: countries only, because pay in USD is not comparable across countries).
Definitions, denominators and caveats for each table are in data/PROVENANCE.md.

Run from the prototype folder:  python scripts/build_data.py
"""
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data"
YEAR = 2025
TREND_YEARS = (2023, 2024, 2025)
PRO = "I am a developer by profession"
MIN_N = 30          # groups smaller than this are flagged displayed=False

# long survey labels -> short labels used on the page
COUNTRIES = {
    "Canada": "Canada",
    "United States of America": "United States",
    "United Kingdom of Great Britain and Northern Ireland": "United Kingdom",
    "Germany": "Germany",
    "India": "India",
}
ALL_COUNTRIES = "All respondents"   # includes the 28% of 2025 respondents who gave no country
Z95 = 1.96                          # two-sided 95% normal interval


def load(year, cols):
    return pd.read_csv(RAW / f"results_{year}.csv", usecols=cols, low_memory=False)


def scopes(d):
    """(order, label, rows): all respondents first, then one block per country in COUNTRIES order."""
    yield 0, ALL_COUNTRIES, d
    for i, (full, short) in enumerate(COUNTRIES.items(), start=1):
        yield i, short, d[d.Country == full]


def work_years(s):
    """2025 WorkExp: whole years of professional work experience. Blank means no answer or zero years."""
    return pd.to_numeric(s, errors="coerce")


def split_multi(s):
    return s.dropna().str.split(";")


# ---------------------------------------------------------------- 1. role shares (2025)
def role_shares():
    d = load(YEAR, ["DevType", "Country"])
    rows = []
    for c_i, country, s in scopes(d):
        ans = s["DevType"].dropna()
        rows += [dict(country=country, country_order=c_i, year=YEAR, role=role, n=int(n), answered_n=len(ans),
                      respondents_n=len(s), pct_of_answered=100 * n / len(ans), pct_of_all=100 * n / len(s))
                 for role, n in ans.value_counts().items()]
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "role_share_2025.csv", index=False)
    return df


# ---------------------------------------------------------------- 2. role x experience heatmap (2025)
ROLE_MAP = {
    "Developer, full-stack": "Full-stack",
    "Developer, back-end": "Back-end",
    "Developer, front-end": "Front-end",
    "Architect, software or solutions": "Architect",
    "Developer, desktop or enterprise applications": "Enterprise / desktop",
}
BANDS = [(0, 5, "1–5"), (5, 10, "6–10"), (10, 15, "11–15"), (15, 20, "16–20"),
         (20, 30, "21–30"), (30, 40, "31–40"), (40, 50, "41–50"), (50, 1e9, "50+")]


def band_of(x):
    for lo, hi, lab in BANDS:
        if lo < x <= hi:
            return lab
    return None


def heatmap():
    """Within each role, the share of respondents in each WorkExp band. One block for all
    respondents and one per country."""
    d = load(YEAR, ["DevType", "WorkExp", "Country"])
    d = d[d["DevType"].isin(ROLE_MAP)].copy()
    d["exp"] = work_years(d["WorkExp"])
    d = d.dropna(subset=["exp"])
    d["band"] = d["exp"].apply(band_of)
    d["role"] = d["DevType"].map(ROLE_MAP)
    rows = []
    for c_i, country, block in scopes(d):
        for r_i, role in enumerate(ROLE_MAP.values()):
            sub = block[block.role == role]
            for b_i, (_, _, lab) in enumerate(BANDS):
                n = int((sub.band == lab).sum())
                rows.append(dict(country=country, country_order=c_i, role=role, role_order=r_i, band=lab, band_order=b_i,
                                 n=n, role_n=len(sub), pct=100 * n / len(sub), displayed=len(sub) >= MIN_N))
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "role_experience_2025.csv", index=False)
    return df


# ---------------------------------------------------------------- 3. pay by experience (2025)
# 2025 has no "less than 1 year" answer, so the first band starts at 1.
PAY_BANDS = [(0, 2, "1–2"), (2, 5, "3–5"), (5, 10, "6–10"), (10, 20, "11–20"), (20, 1e9, "21+")]


def pay():
    d = load(YEAR, ["MainBranch", "Country", "WorkExp", "ConvertedCompYearly"])
    d = d[d.MainBranch == PRO].copy()
    d["exp"] = work_years(d["WorkExp"])
    d = d.dropna(subset=["exp", "ConvertedCompYearly"])
    d = d[d.ConvertedCompYearly > 0]
    rows = []
    for c_i, country, c in list(scopes(d))[1:]:          # countries only: USD pay is not comparable across countries
        for i, (lo, hi, lab) in enumerate(PAY_BANDS):
            v = c[(c.exp > lo) & (c.exp <= hi)]["ConvertedCompYearly"]
            q1, med, q3 = np.percentile(v, [25, 50, 75]) if len(v) else (np.nan,) * 3
            rows.append(dict(country=country, country_order=c_i, band=lab, band_order=i, n=len(v), q1=q1, median=med,
                             q3=q3, displayed=len(v) >= MIN_N))
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "pay_by_experience_2025.csv", index=False)
    return df


# ---------------------------------------------------------------- 4. languages: used vs wanted (2025)
LANGS = ["Python", "SQL", "HTML/CSS", "JavaScript", "TypeScript", "Rust", "Bash/Shell (all shells)", "Go"]


def languages():
    """Both percentages use the same people: respondents who answered both language questions."""
    d = load(YEAR, ["LanguageHaveWorkedWith", "LanguageWantToWorkWith", "Country"])
    both = d[d.LanguageHaveWorkedWith.notna() & d.LanguageWantToWorkWith.notna()]
    rows = []
    for c_i, country, base in scopes(both):
        used = split_multi(base.LanguageHaveWorkedWith).explode().value_counts()
        want = split_multi(base.LanguageWantToWorkWith).explode().value_counts()
        rows += [dict(country=country, country_order=c_i, language=l.replace(" (all shells)", ""),
                      used_n=int(used.get(l, 0)), want_n=int(want.get(l, 0)),
                      used_pct=100 * used.get(l, 0) / len(base), want_pct=100 * want.get(l, 0) / len(base),
                      denominator_n=len(base)) for l in LANGS]
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "languages_2025.csv", index=False)
    return df


# ---------------------------------------------------------------- 5. AI adoption + trust (2023-2025)
TRUST_FIELD = {2023: "AIBen", 2024: "AIAcc", 2025: "AIAcc"}   # same question, column renamed after 2023


def ai_trends():
    rows = []
    for year in TREND_YEARS:
        f = TRUST_FIELD[year]
        for c_i, country, d in scopes(load(year, ["AISelect", f, "Country"])):
            ans = d[d.AISelect.notna()]
            users = ans[ans.AISelect.str.startswith("Yes")]
            t = users[f].dropna()
            trust = t.isin(["Somewhat trust", "Highly trust"]).sum()
            rows.append(dict(country=country, country_order=c_i, year=year, respondents_n=len(d),
                             use_answered_n=len(ans), users_n=len(users), adoption_pct=100 * len(users) / len(ans),
                             trust_answered_n=len(t), trust_pct=100 * trust / len(t), trust_field=f))
    df = pd.DataFrame(rows).sort_values(["country_order", "year"])
    df.to_csv(OUT / "ai_trends.csv", index=False)
    return df


# ---------------------------------------------------------------- 6. AI use by experience (2025)
def ai_by_experience():
    """AI use, 1-5 vs 6+ years of work. gap_* is the difference (1-5 minus 6+) in points with a 95% interval
    (difference of two independent proportions, normal approximation); the page only says one group uses AI
    more when the interval does not include zero."""
    d = load(YEAR, ["MainBranch", "WorkExp", "AISelect", "Country"])
    d = d[(d.MainBranch == PRO) & d.AISelect.notna()].copy()
    d["exp"] = work_years(d["WorkExp"])
    d = d.dropna(subset=["exp"])
    rows = []
    for c_i, country, s in scopes(d):
        groups = [(lab, s[m]) for lab, m in [("1–5 years", s.exp <= 5), ("6+ years", s.exp > 5)]]
        p = [g.AISelect.str.startswith("Yes").mean() for _, g in groups]
        n = [len(g) for _, g in groups]
        gap = 100 * (p[0] - p[1])
        half = 100 * Z95 * np.sqrt(p[0] * (1 - p[0]) / n[0] + p[1] * (1 - p[1]) / n[1])
        for (lab, _), n_i, p_i in zip(groups, n, p):
            rows.append(dict(country=country, country_order=c_i, group=lab, n=n_i, use_pct=100 * p_i,
                             gap_pts=gap, gap_lo=gap - half, gap_hi=gap + half))
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "ai_use_by_experience_2025.csv", index=False)
    return df


# ---------------------------------------------------------------- 7. trust by AI-use frequency (2025, draft A)
TRUST_ORDER = ["Highly distrust", "Somewhat distrust", "Neither trust nor distrust", "Somewhat trust", "Highly trust"]
FREQ = {"Yes, I use AI tools daily": "Daily", "Yes, I use AI tools weekly": "Weekly",
        "Yes, I use AI tools monthly or infrequently": "Monthly or less",
        "No, but I plan to soon": "Not yet, planning", "No, and I don't plan to": "No plans"}


def trust_by_frequency():
    d = load(YEAR, ["AISelect", "AIAcc"]).dropna()
    rows = []
    for i, (k, lab) in enumerate(FREQ.items()):
        s = d[d.AISelect == k]
        for j, t in enumerate(TRUST_ORDER):
            rows.append(dict(frequency=lab, freq_order=i, trust=t, trust_order=j,
                             n=int((s.AIAcc == t).sum()), group_n=len(s), pct=100 * (s.AIAcc == t).mean()))
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "ai_trust_by_frequency_2025.csv", index=False)
    return df


# ---------------------------------------------------------------- 8. wanted languages by experience (2025, draft B)
def languages_by_experience():
    d = load(YEAR, ["MainBranch", "WorkExp", "LanguageWantToWorkWith"])
    d = d[d.MainBranch == PRO].copy()
    d["exp"] = work_years(d["WorkExp"])
    d = d.dropna(subset=["exp"])
    rows = []
    for lab, m in [("1–5 years", d.exp <= 5), ("6+ years", d.exp > 5)]:
        base = d[m & d.LanguageWantToWorkWith.notna()]
        vc = split_multi(base.LanguageWantToWorkWith).explode().value_counts()
        for l in ["Python", "JavaScript", "TypeScript", "SQL", "HTML/CSS", "Rust", "Go", "Java", "C#"]:
            rows.append(dict(group=lab, language=l, want_pct=100 * vc.get(l, 0) / len(base), n=len(base)))
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "languages_wanted_by_experience_2025.csv", index=False)
    return df


# ---------------------------------------------------------------- 9. story cards: real respondents (2025)
SCHOOL = "School (i.e., University, College, etc)"
COURSES = "Online Courses or Certification (includes all media types)"
BOOKS = "Books / Physical media"
VIDEOS = "Videos (not associated with specific online course or certification)"
LEARN_ORDER = [SCHOOL, COURSES, BOOKS, VIDEOS]   # the card shows the first of these the person selected
CARD_FIELDS = ["DevType", "YearsCode", "LearnCode", "LanguageHaveWorkedWith", "EdLevel", "Country"]
# Alex, the story's main person, is always the centre card (slot 3): the lowest ResponseId that fits this rule.
ALEX = dict(name="Alex", role="Developer, full-stack", country="Canada", exp=(1, 2), edu="Bachelor", learn=SCHOOL)
# The other five cards are drawn on the page from a pool: one slot per role, in fan order.
POOL_SLOTS = {0: "Developer, front-end", 1: "Developer, back-end", 2: "Architect, software or solutions",
              4: "Developer, desktop or enterprise applications", 5: "Student"}
POOL_PER_CELL = 4      # lowest ResponseIds per role x country: 5 roles x 5 countries x 4 = 100 people
# Names added for the story (nothing else is added). Short, so they fit the layout; not matched to countries.
POOL_NAMES = [
    "Maya", "Sam", "Priya", "Jordan", "Lee", "Noor", "Kai", "Ravi", "Lena", "Omar",
    "Mei", "Tomas", "Ines", "Arjun", "Sofia", "Yuki", "Leo", "Amara", "Felix", "Hana",
    "Diego", "Zara", "Ivan", "Nia", "Theo", "Anya", "Malik", "Elena", "Kofi", "Lina",
    "Mateo", "Asha", "Jonas", "Rosa", "Hugo", "Sana", "Ben", "Iris", "Raj", "Clara",
    "Emil", "Dana", "Tariq", "Nora", "Luca", "Mina", "Erik", "Aisha", "Paulo", "Ada",
    "Karim", "Lia", "Oscar", "Riya", "Finn", "Esme", "Jae", "Talia", "Nikhil", "Greta",
    "Ali", "June", "Marco", "Selin", "Rohan", "Ella", "Dev", "Aiko", "Pablo", "Vera",
    "Kiran", "Maeve", "Ilya", "Rana", "Jamal", "Lucia", "Tom", "Freya", "Ahmed", "Ana",
    "Nils", "Meera", "Cole", "Yara", "Mario", "Hiro", "Leila", "Owen", "Sara", "Bilal",
    "Rhea", "Kamal", "Ruth", "Anil", "Elif", "Pedro", "Lotte", "Sunil", "Ivy", "Gabe",
]
assert len(set(POOL_NAMES)) == len(POOL_NAMES) == 100 and max(map(len, POOL_NAMES)) <= 6 and "Alex" not in POOL_NAMES


def story_cards():
    """Alex (fixed) plus a pool of 100 real respondents for the five other cards. For each pool role and each
    country in COUNTRIES, the POOL_PER_CELL lowest ResponseIds that have all six card fields, selected at least
    one of the four learning sources, and (developer roles) are developers by profession with a WorkExp.
    Nobody is picked by hand; the page draws one per slot."""
    d = load(YEAR, ["ResponseId", "MainBranch", "WorkExp"] + CARD_FIELDS)
    d["exp"] = work_years(d["WorkExp"])
    complete = d.dropna(subset=CARD_FIELDS).sort_values("ResponseId")
    picks = complete.LearnCode.str.split(";")

    def card(r, slot, name, pool, learn, candidates_n):
        has_exp = not pd.isna(r.exp)
        return dict(slot=slot, pool=pool, name=name, response_id=int(r.ResponseId), candidates_n=candidates_n,
                    main_branch=r.MainBranch, dev_type=r.DevType,
                    work_exp=int(r.exp) if has_exp else "", years_code=int(float(r.YearsCode)),
                    learn_featured=learn, learn_selected_n=len(r.LearnCode.split(";")),
                    languages=r.LanguageHaveWorkedWith, ed_level=r.EdLevel, country=r.Country,
                    # where this person sits in the heatmap and the pay chart (same bands as those tables)
                    heat_role=ROLE_MAP.get(r.DevType, ""), heat_band=band_of(r.exp) if has_exp else "",
                    pay_band=next((lab for lo, hi, lab in PAY_BANDS if lo < r.exp <= hi), "") if has_exp else "")

    m = ((complete.DevType == ALEX["role"]) & (complete.Country == ALEX["country"]) & (complete.MainBranch == PRO)
         & picks.apply(lambda p: ALEX["learn"] in p) & complete.exp.between(*ALEX["exp"])
         & complete.EdLevel.str.startswith(ALEX["edu"]))
    rows = [card(complete[m].iloc[0], 3, ALEX["name"], 0, ALEX["learn"], int(m.sum()))]

    learnt = picks.apply(lambda p: next((s for s in LEARN_ORDER if s in p), None))
    names = iter(POOL_NAMES)                     # each name used once
    for slot, role in POOL_SLOTS.items():
        m = (complete.DevType == role) & learnt.notna()
        if role != "Student":
            m &= (complete.MainBranch == PRO) & complete.exp.notna()
        for full in COUNTRIES:
            found = complete[m & (complete.Country == full)]
            for _, r in found.head(POOL_PER_CELL).iterrows():
                rows.append(card(r, slot, next(names), 1, learnt[r.name], len(found)))
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "story_cards_2025.csv", index=False)
    return df


# ---------------------------------------------------------------- 10. one row per respondent (2025)
# The redesign draws one dot per 2025 respondent. Codes are small integers so the file stays small; an empty cell
# is a missing answer, as in the raw file. Every printed number still comes from the tables above.
PEOPLE_ROLES = list(ROLE_MAP) + ["Student"]      # role 0-4: the five heatmap roles, 5: Student, 6: any other role
PEOPLE_COUNTRIES = list(COUNTRIES)               # country 1-5 in COUNTRIES order, 6: any other country
AI_CODES = {"Yes, I use AI tools daily": 1, "Yes, I use AI tools weekly": 2,
            "Yes, I use AI tools monthly or infrequently": 3,
            "No, but I plan to soon": 4, "No, and I don't plan to": 5}
TRUST_CODES = {"Highly distrust": 1, "Somewhat distrust": 2, "Neither trust nor distrust": 3,
               "Somewhat trust": 4, "Highly trust": 5}
# The columns of the reader's row on the page (the three opening questions and the two inline ones).
ROW_COLUMNS = ["ResponseId", "DevType", "WorkExp", "Country", "LanguageWantToWorkWith", "AISelect", "AIAcc"]
FILE_HEAD, FILE_TAIL = 40, 8        # rows printed at the start and the end of the story
MAX_YEARS = 50                      # the reader's years answer runs from 0 (none yet) to 50


def _code(series, mapping, other=None):
    """Answers -> codes; answers not in `mapping` get `other`; missing answers stay missing."""
    out = series.map(mapping)
    if other is not None:
        out = out.where(series.isna() | out.notna(), other)
    return out.astype("Int64")


def _role_code(s):
    return _code(s, {r: i for i, r in enumerate(PEOPLE_ROLES)}, other=len(PEOPLE_ROLES))


def _country_code(s):
    return _code(s, {c: i for i, c in enumerate(PEOPLE_COUNTRIES, start=1)}, other=len(PEOPLE_COUNTRIES) + 1)


def _lang_bits(s):
    """Bitmask over LANGS (bit i = LANGS[i]); a skipped question stays missing; 0 = answered, none of the eight."""
    return s.map(lambda v: sum(1 << i for i, l in enumerate(LANGS) if l in set(v.split(";"))),
                 na_action="ignore").astype("Int64")


def _row_text(d):
    """Each row as the page prints it: ROW_COLUMNS as CSV, missing answers written NA."""
    w = work_years(d.WorkExp).map(lambda v: "NA" if pd.isna(v) else str(int(v)))
    cells = d[ROW_COLUMNS].astype(object).where(d[ROW_COLUMNS].notna(), "NA").assign(WorkExp=w)
    q = lambda v: '"' + v.replace('"', '""') + '"' if any(ch in v for ch in ',"\n') else v
    return cells.apply(lambda r: ",".join(q(str(v)) for v in r), axis=1)


def people_2025():
    d = load(YEAR, ["MainBranch", "ConvertedCompYearly", "LanguageHaveWorkedWith"] + ROW_COLUMNS).sort_values("ResponseId")
    df = pd.DataFrame({
        "id": d.ResponseId.astype(int),
        "role": _role_code(d.DevType),
        "exp": work_years(d.WorkExp).astype("Int64"),
        "country": _country_code(d.Country),
        "pro": (d.MainBranch == PRO).astype(int),
        "pay": d.ConvertedCompYearly.where(d.ConvertedCompYearly > 0).round().astype("Int64"),
        "used": _lang_bits(d.LanguageHaveWorkedWith),
        "want": _lang_bits(d.LanguageWantToWorkWith),
        "ai": _code(d.AISelect, AI_CODES),
        "trust": _code(d.AIAcc, TRUST_CODES),
        "row_len": _row_text(d).str.len(),        # length of the printed row: the length of its grey line
    })
    assert df.ai.notna().sum() == d.AISelect.notna().sum() and df.trust.notna().sum() == d.AIAcc.notna().sum()
    assert (df.id.to_numpy() == np.arange(1, len(df) + 1)).all()
    df.to_csv(OUT / "people_2025.csv", index=False)
    return df


# ---------------------------------------------------------------- 11. the reader's nearest row (2025)
def nearest_2025():
    """For every combination of the reader's answers (role code 0-6, country code 1-6, years 0-MAX_YEARS), one real
    2025 respondent with the same role code and the same country code (6 = any country outside the five):
      years >= 1: the closest WorkExp among those who gave one;
      years = 0 : someone who left WorkExp blank (the question says to leave 0 years blank), preferring people who
                  are not developers by profession, because a blank can also be a skipped answer;
    lowest ResponseId on a tie. When that group is empty the rule falls back to the closest WorkExp, a blank counting
    as 0. If nobody has that role and country, the country condition is dropped (match = 1). People who gave no role
    or no country are never picked."""
    d = load(YEAR, ["MainBranch"] + ROW_COLUMNS).sort_values("ResponseId").copy()
    d["role"] = _role_code(d.DevType)
    d["country_c"] = _country_code(d.Country)
    d["exp"] = work_years(d.WorkExp)
    d = d.dropna(subset=["role", "country_c"])
    rows = []
    for role in range(len(PEOPLE_ROLES) + 1):
        by_role = d[d.role == role]
        for country in range(1, len(PEOPLE_COUNTRIES) + 2):
            pool, match = by_role[by_role.country_c == country], 0
            if pool.empty:
                pool, match = by_role, 1
            known, blank = pool[pool.exp.notna()], pool[pool.exp.isna()]
            for years in range(MAX_YEARS + 1):
                if years == 0 and len(blank):
                    learners = blank[blank.MainBranch != PRO]
                    pick = (learners if len(learners) else blank).iloc[0]
                elif years >= 1 and len(known):
                    gap = (known.exp - years).abs()
                    pick = known.loc[gap[gap == gap.min()].index].iloc[0]
                else:
                    gap = (pool.exp.fillna(0) - years).abs()
                    pick = pool.loc[gap[gap == gap.min()].index].iloc[0]
                rows.append(dict(answer_role=role, answer_country=country, answer_years=years, match=match,
                                 response_id=int(pick.ResponseId)))
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "nearest_2025.csv", index=False)
    return df


# ---------------------------------------------------------------- 12. rows printed verbatim (2025)
def file_rows_2025(nearest_ids):
    """Every 2025 row the page prints verbatim, in ROW_COLUMNS: the first FILE_HEAD and last FILE_TAIL rows of the
    file (shown at the start and the end) and every respondent nearest_2025() can pick. Missing answers: NA."""
    d = load(YEAR, ROW_COLUMNS)[ROW_COLUMNS].sort_values("ResponseId")
    keep = set(d.ResponseId.head(FILE_HEAD)) | set(d.ResponseId.tail(FILE_TAIL)) | set(nearest_ids)
    df = d[d.ResponseId.isin(keep)].copy()
    df["WorkExp"] = work_years(df.WorkExp).astype("Int64")
    df.to_csv(OUT / "file_rows_2025.csv", index=False, na_rep="NA")
    return df


if __name__ == "__main__":
    pd.set_option("display.width", 200)
    for fn in [role_shares, heatmap, pay, languages, ai_trends, ai_by_experience, trust_by_frequency,
               languages_by_experience, story_cards, people_2025, nearest_2025]:
        df = fn()
        print(f"\n== {fn.__name__}: {len(df)} rows")
        if fn is role_shares:
            print(df.head(8).round(2).to_string(index=False))
        elif fn is heatmap:
            top = df[df.country == ALL_COUNTRIES]
            print(top.pivot(index="role", columns="band", values="pct")[[b[2] for b in BANDS]].round(0).to_string())
        elif fn is people_2025:
            print(df.notna().sum().to_string())
        elif fn is nearest_2025:
            print(df.match.value_counts().sort_index().to_string(), f"\n{df.response_id.nunique()} distinct people")
            nearest = df
        else:
            print(df.round(1).to_string(index=False))
    rows = file_rows_2025(nearest.response_id)
    print(f"\n== file_rows_2025: {len(rows)} rows")
