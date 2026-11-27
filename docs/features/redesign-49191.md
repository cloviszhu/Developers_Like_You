# Redesign · one dot per 2025 respondent

- Issue: none yet. The work is in the fork `cloviszhu/Developers_Like_You`; whether it replaces the team page in `TheGreatCorrine/Developers_Like_You` is a team decision.
- Branch: `redesign/49191`, from `feat/6-see-where-you-are` (team PR for issue #6, which includes #4, the country switch), with `feat/5-card-pool` (issue #5) merged in.
- Status (revision 5, 2026-11-27): revised after four of the five stages of an EGM design review (a protocol in which reviewers with no project history read the spec; reports are kept locally in `.local/egm/redesign-49191/`). Data: the three new tables are built by `scripts/build_data.py`, the existing tables are byte-identical, and `scripts/check_people.py` reports no differences (output under Verification). Page: `next.html` renders milestone 1's three stills and the opening; screenshots sent to the owner on 2026-11-27, not yet approved.
- Deadline: not stated. The course due dates for the final page, process book and video are to be filled in by the owner.
- Owner: Clovis Zhu ("the owner" below). He approves milestone 1. The team (Corrine Xiang, Andy Chen, Clovis Zhu) decides whether the redesign replaces the team page.

## Problem

Prototype 1 is the current page on the team branches: a scroll-driven story about one respondent, "Alex", with chapters on roles, experience, pay, languages and AI. The course TA's feedback, recorded in the team's issue drafts (kept locally in `.local/issues/`, numbered 1–7; 7 is the tracking list):

| # | TA point (issue draft) |
| --- | --- |
| P1 | The fonts (Fraunces, Inter, JetBrains Mono), the cream background with navy and orange, the repeated `CHAPTER N` header and the `→` line read as the default output of an AI coding tool, and nothing explains why they were chosen (draft 3). |
| P2 | By the end it is unclear what the core message is (draft 4). |
| P3 | Most interaction is scrolling; the TA asked for tooltips with values, clickable roadmap stops and linked views to point to in the report (draft 5). |
| P4 | In the languages chapter, "used" and "want" dots appear row by row, interleaved. The TA asked for all "used" first, then all "want", then the languages fewer people want than use, then Rust and Go (draft 1). |
| P5 | A mouse-wheel notch jumps through animations; one notch moves about 0.8 s of story time (estimated from the page's 130 px per second and a 100 px notch, not measured) (draft 2). |
| P6 | Each design choice needs a written reason in the process book, the course's report on design decisions (draft 6). |

The page also shows one dot per 100 respondents, so a dot is not a person, and its charts leave out the people outside their base (no role, no pay answer, skipped the AI question) without showing them. Those exclusions are documented in `data/PROVENANCE.md` but invisible on the page.

## Goals

| # | Goal | Answers |
| --- | --- | --- |
| G1 | Every 2025 respondent is one dot. In scenes 2–6, the dots in a chart's base plus the dots in its pens equal 49,191 in every scope. | the hidden exclusions |
| G2 | Type, colour and layout follow from one idea (the survey as a file of people), and every token has one meaning, written with its reason at the top of the stylesheet and in the process book. | P1, P6 |
| G3 | The core message is one sentence: **"Before you plan a career, look at the people already where you're going."** It is the caption right before the questions, and scene 7 restates it next to the reader's own row with their numbers. | P2 |
| G4 | The reader's answers, the country switch and hover on aggregate marks act on every scene; tooltips give value and n. | P3 |
| G5 | The languages scene shows all "used", then all "want", then the languages fewer people want than use, then Rust and Go. | P4 |
| G6 | Story time never jumps: a wheel notch plays over several frames; a long jump still arrives within a second. | P5 |

## Non-goals

- No new statistics beyond the aggregate tables, except the pen counts and the pay axis limit with the count above it, which are counted from `people_2025.csv`, checked against the raw file and recorded in PROVENANCE.
- No 2026 data (team decision of 2026-11-19 stands).
- No hovering or clicking single dots; interaction is on aggregate marks and on the reader's own row.
- No mobile-first layout. The stage is 16:9 and scales to fit; below a 1280×720 window the page says it is best seen larger.
- No sound.

## Definitions

| Term | Meaning |
| --- | --- |
| scene | a stretch of the story with one target arrangement of the dots (table below, numbered 0–7) |
| chapter | scenes 2–6; each is introduced by the survey column or columns it is built from |
| column | a field of the survey file (`WorkExp`). A vertical group of dots is a **stack**, never a column |
| story time | seconds on the story's timeline. Scrolling moves story time; the page draws the moment at the current story time. `?t=<seconds>` freezes one moment (for screenshots) |
| hold | a stretch of story time where nothing moves; it gets 40% of the scroll distance that a moving stretch of the same length gets |
| beat | the start of a hold; presenter keys (←/→) jump between beats |
| flight | a dot's move from its place in one scene to its place in the next |
| base | the people a chart counts, as defined for that chart in `data/PROVENANCE.md` |
| pen | a labelled block of dots beside a chart, for people outside its base, one block per reason |
| scope | the setting of the country switch: all respondents, or one of the five countries. People inside it are **in scope** |
| the five roles | Developer, full-stack · Developer, back-end · Developer, front-end · Architect, software or solutions · Developer, desktop or enterprise applications (the roles of Prototype 1's heatmap) |
| the five countries | Canada · United States of America · United Kingdom of Great Britain and Northern Ireland · Germany · India |
| the eight languages | Python · SQL · HTML/CSS · JavaScript · TypeScript · Rust · Bash/Shell · Go (the languages of Prototype 1's languages chapter) |
| trusts | answered "Somewhat trust" or "Highly trust" to the trust question (`AIAcc`; `AIBen` in 2023, same wording) |
| style frame | a still of a scene, rendered by the real page with real data, used to judge the look before the rest is built |
| nearest row | the real 2025 respondent matched to the reader by the rule under Data |

## Decisions

The owner agreed to the first four rows on 2026-11-27 ("按推荐开做"). The rows marked † changed after review and are not yet confirmed by him.

| Topic | Decision |
| --- | --- |
| Central idea | One dot = one 2025 respondent (G1). A counter shows "49,191 · people in 2025, one dot each" in scenes 1–6. |
| Protagonist | The reader. Three required questions: role (the five roles, Student, or Something else), whole years of professional work (0–50; 0 = none yet), and country (the five, or Somewhere else). They become dot 49,192, and their nearest row is followed through every chapter. |
| Data grain | A per-respondent 2025 table built from the raw file already in `data/raw/`. The aggregate tables stay the source of every printed share, median and base count. |
| Pace | Milestone 1 is style frames (scenes 3, 4 and 6) plus scenes 0–1 animated; the full story follows only after the owner has seen them. Showing them to the TA is optional and not a gate. |
| Rendering † | Hand-written WebGL2 for the dots; D3 for loading, scales and layout; HTML/SVG overlay for text, axes, rings and controls (the proposal said three.js). |
| Other years † | Scene 6 adds the 2023 and 2024 respondents (89,184 and 65,437), built from `ai_trends.csv`, labelled as other people, each year with its own count. |
| Scene 6 † | Buildings hold only those who answered the use question, all the same height; skips stand in an annex. |
| Language | Page text in English. |

## Alternatives considered

| Decision | Rejected option | Why |
| --- | --- | --- |
| The idea: the survey as a file of people | Git commit graph (issue draft 3's suggestion: career = branch, chapter = commit, reader = `HEAD`) | It gives the monospace face a reason, but its marks are commits, not people; the story's subject is the people who answered, and a branch graph has no place for the people a chart leaves out. It can still shape the end screen. |
| | Application dossier (draft 3, option B) | Extends the opening inbox, but has no link to the data's own form, and the dossier is about one person, not 49,191. |
| One dot per respondent | Keep one dot per 100 (Prototype 1) | A dot that is 100 people cannot carry a person from chart to chart, and a pen of 76 dots for "skipped" hides who they are. |
| | Aggregate marks only (bars, cells) | Simpler, but cannot show the excluded people or the reader among the others, which is the point of G1 and G3. |
| Hand-written WebGL2 | Canvas 2D | Prototype 1's crowd draws 492 dots; 49,191 is 100 times that, each a separate path every frame. Not measured; the WebGL2 version was measured instead (Verification). |
| | SVG / D3 joins | Tens of thousands of DOM nodes per scene; not viable at 49k. |
| | A library (three.js, regl, PixiJS, deck.gl) | Each would work; all add 50–700 KB of vendored code and a second way of thinking for teammates. The one program needed (an instanced disc with two positions and a progress value) is about 200 lines with comments. Maintainability is a risk either way (see Risks). |
| Towers of counts with the share on each floor | Keep the heatmap of within-role shares | The heatmap hides how many people each role has; towers show both: shape from the counts, share printed on each floor. |
| True-size crowds in scene 6 | Normalise the three crowds to one size | Hides that each year is a different, smaller crowd. Equal building heights keep the shares comparable instead. |
| Country switch as a spotlight (dim in place) | Re-lay out every chart per scope | Loses the link between scenes; people would jump between scopes. Pay is the exception (USD is not comparable across countries). |
| A redesign in a fork | Issue drafts 1–6 on the current page: the P4 order and the P5 clock (two small PRs), a metaphor and token list (draft 3), the goal up front and a picker on the card pool (draft 4), shared tooltips, roadmap stops and language detail (draft 5), the decision table (draft 6) | Answers P1–P6 at a smaller cost (rough estimate: drafts 1–2 a day; 3–6 one to two weeks for the team) and keeps the team's code. It keeps one dot per 100 and the hidden exclusions, and its look stays a restyle of the same template. The redesign costs more (milestone 1 took one long working day; milestone 2 is larger) and replaces most of the page. The team chooses (Risks); drafts 1–2 are worth doing either way. |

## Concept

### The frame: a file at the start, the reader's row at the end

- **Scene 0** opens on the file itself: the header and the first 40 rows of the 2025 file, printed verbatim in the six columns of the reader's row, monospace on white, with no decoration. The camera pulls back; readable text gives way to one grey line per row (as long as that row is when printed), then to the whole file as columns of lines; each line then shrinks into its dot.
- **Scene 7** returns to the file: its last 8 rows verbatim, the reader's nearest row and the reader's own row. Beside them the core message is restated in one sentence with the reader's numbers, each with its base named (for example, for a full-stack developer in Canada with 2 years: "22% of full-stack developers in Canada are in their first five years; the median pay at 1–2 years in Canada is $55K; 73% of Canadians who answered use AI tools"). No new tables: role × band comes from `role_experience_2025.csv`, pay from `pay_by_experience_2025.csv`, AI from `ai_trends.csv`, each in its own scope. Below, an empty row with a blinking cursor: the next survey.

### The reader's row

From the moment the reader answers, one CSV-style row is pinned at the bottom of the screen with their answers in six survey columns: `DevType · WorkExp · Country · LanguageWantToWorkWith · AISelect · AIAcc`. The column of the current chapter is outlined like a selected spreadsheet cell. A question not yet reached shows `…`; an inline question the reader skips shows `NA`, as the survey records it; `WorkExp` is `NA` for 0 years, because the survey asked people with 0 years to leave it blank. Pay is never asked, so the row has no pay column.

Each cell is a roadmap stop: clicking it opens a panel with that chapter's numbers for the current scope (the share or median for the reader's group, its n, the reader's place) and a link back to the chapter.

### Chapter heads

Each chapter is introduced by the survey column or columns it is built from, set as a column header (for example `WorkExp`), with the question as it was asked beneath it, quoted verbatim from the 2025 survey schema once that wording is checked (until then the column name alone). No `CHAPTER N`, no `→` line.

### Scenes

Counts are for all respondents unless a country is named; `data/PROVENANCE.md` holds every count and its definition, and wins if this table drifts.

| # | Columns | Arrangement | Base | Pens |
| --- | --- | --- | --- | --- |
| 0 | the file | rows → lines → dots, file order | 49,191 | — |
| 1 | — | a crowd in file order (row 1 at the centre); the reader's dot drops in at the rim as row 49,192 | 49,191 + reader | — |
| 2 | `DevType` | six stacks: the five roles and Student | 28,389 in the five roles and Student | another role (dim): 15,291; `NA · DevType`: 5,511 |
| 3 | `WorkExp` | five towers, one floor per band: 1–5, 6–10, 11–15, 16–20, 21–30, 31–40, 41–50, 51 and over | 24,615 (the five roles, with a `WorkExp`) | another role or Student (dim): 18,299; `NA · DevType`: 5,511; `NA · WorkExp` within the five roles: 766 |
| 4 | `ConvertedCompYearly`, `WorkExp`, `Country`, `MainBranch` | one country; x = band 1–2, 3–5, 6–10, 11–20, 21+ years; y = pay | professional developers in that country with pay and a `WorkExp` (CA 769, US 4,341, UK 1,268, DE 1,762, IN 915) | in this order: `NA · Country` 13,754; another country (dim); not a developer by profession (dim); `NA · ConvertedCompYearly`; `NA · WorkExp` |
| 5 | `LanguageHaveWorkedWith`, `LanguageWantToWorkWith` | one block of the people who answered both; the eight-language comparison as an overlay chart beside it | 27,079 | `NA` on "worked with": 17,520; `NA` on "want" only: 4,592 |
| 6 | `AISelect`, `AIAcc` | night; three buildings, 2023, 2024, 2025 | those who answered the use question: 87,973 / 60,907 / 33,720 | `NA · AISelect` annex: 1,211 / 4,530 / 15,471 |
| 7 | the file | rows again; the reader's row at the bottom | — | — |

Scene rules that do not fit in the table:

- **Scene 3 geometry.** Every floor has the same height. A floor's width is proportional to its count (dots at a fixed pitch, filled from the ground up and centred), so a tower's outline is the role's shape and the five towers are drawn to the same scale. Each floor wide enough carries its within-role share from `role_experience_2025.csv`; the largest is bold. Bands are not all five years wide (21–30 is ten); the process book says so.
- **Scene 4 geometry.** Each person stands at their pay, binned to rows one dot high and spread sideways from the band's centre, so a band reads as a shape of people (identical answers such as $100,000 sit side by side). The axis stops at the 97th percentile of the base, rounded up to a round number; people above it stand in one counted row at the top (rule and values per country in PROVENANCE). The median of each band is a stair tread, the middle half of answers a shaded riser; a band with under 30 answers gets neither, and shows its n.
- **Scene 6 levels.** Each building holds those who answered the use question, filled from the ground up in four exclusive levels: users who trust; users who do not; users who skipped the trust question (`NA · AIAcc`); people who do not use AI tools. All buildings have the same height, so a level's height is its share of those who answered, and the widths are true to size. Two readings are printed: use among those who answered, and, for 2025, use counting skips as non-users (`users_n / respondents_n`).
- **Order of arrival.** Floors fill from the ground up; buildings fill from the bottom level up; pens fill first, so the people a chart leaves out step aside before the chart forms.
- **Flights** show where a person goes; they are not a chart of their own, and the process book says so.

What each scene should say, and its exceptions by scope, is already written as caption rules in `data/PROVENANCE.md` (role shares, heatmap, pay, languages, AI trend); captions follow those rules and are not repeated here. Two rules on top: a caption must be true in the scope on screen, and the towers caption says a tower is different people on different floors, not one person climbing.

### Where the reader and their nearest row stand

The nearest row is always the person's own dot, in the token its place calls for, with an ink ring (white at night) and its row number in the overlay.

| Scene | The reader |
| --- | --- |
| 0 | not yet present |
| 1 | on the rim of the crowd, as row 49,192 |
| 2 | in their role's stack; Something else: beside the "another role" pen |
| 3 | on their floor (five roles, 1+ years); 0 years: beside `NA · WorkExp`; Student or Something else: beside "another role or Student" |
| 4 | on the median tread of their band (it marks "the median for your years"; pay is never asked); country not the one shown: beside "another country"; Student: beside "not a developer by profession"; 0 years: beside `NA · WorkExp` |
| 5 | beside the block; their dot lights with the languages they chose in the inline question |
| 6 | in the 2025 building, on the level matching their inline answers; skipped: in the annex |
| 7 | their own row, printed under the file's last rows |

### The country switch

Options: all respondents, or one of the five countries. It starts on the reader's country, or on all respondents for Somewhere else. In scenes 2, 3, 5 and 6 it dims, in place, everyone out of scope; no dot moves, so a change applies at once, even while dots are flying, and printed shares are those of the in-scope set. Whether in-scope dots should also move to the base of their stack or floor (so a small country keeps a readable shape) is decided from one Canada still of scene 3, drawn both ways, as milestone 1 decided the look. The 2023 and 2024 crowds have no identity: under a country scope their buildings are drawn from that country's counts in `ai_trends.csv` (in-scope dots lit by level, the rest dim), which shows the counts and claims nothing about individuals. In scene 4 the switch moves people between the chart and the "another country" pen; all respondents shows the United States, labelled "United States (pay is shown one country at a time)"; a change made while dots are flying shows "applies at the next stop" and takes effect at the next hold.

### Interaction and linked views

- **Tooltips**: one style for every aggregate mark (stack, floor, stair tread, language row, building level, pen), on hover and keyboard focus, with the value and its n, in every scope.
- **Roadmap stops**: the cells of the reader's row.
- **Language detail**: choosing a language in scene 5 shows the share who want it among professional developers with 1–5 vs. 6+ years (`languages_wanted_by_experience_2025.csv`, all respondents only, base printed; Bash/Shell is not in that table and says so).
- **Linked views**: the reader's answers place their dot and nearest row in every scene; the switch acts on every scene; hovering a language lights its users, then its wanters, in the scene 5 block; the dots themselves link every 2025 scene by person.
- **Inline questions**: scene 5 asks which of the eight languages the reader wants to work with next year; scene 6 asks whether they use AI tools and how much they trust the output. Both can be skipped (`NA`).
- **The gate**: until the three questions are answered, story time stops at the questions; scrolling further shows "Answer the three questions to continue".

## Architecture

```
data/*.csv ──d3.csv──► people.js ──► layouts.js ──► gl.js (WebGL2: dots)
                         │  count check    │ one layout per scene:        ▲
                         ▼                 │ x, y, style, delay per dot   │ camera
                    aggregate tables ──────┴──► story.js ─────────────────┘
                    (every printed number)        │ scroll → story time → scene
                                                  ▼
                                    HTML/SVG overlay (text, axes, rings, controls)
```

- `people.js` loads the tables and compares the counts each scene draws with the aggregate tables; on a mismatch the dots are not drawn.
- `layouts.js` computes, for each scene, every dot's position, style and start delay with D3. Layouts depend on the reader's answers and are rebuilt when they change.
- `gl.js` holds one WebGL2 program. Each frame blends every dot from its place in one layout to its place in the next by a progress value from 0 to 1, along a short curve; each dot is an instanced capsule (a disc for a person, a thin bar for a file row).
- `story.js` turns the scroll position into story time, picks the two layouts and the progress for that time, and moves one camera (centre and zoom) shared by the dots and the overlay, so text and dots stay in register.
- During milestone 1 the new page is `next.html` beside the current `index.html`.

## Visual system

Every token has one meaning across the story; values and reasons are at the top of the stylesheet.

| Token | Meaning | Rule |
| --- | --- | --- |
| ground | the page, a sheet | white; dark only in scene 6, where light means "uses AI tools" |
| ink | a person in the current chart's base | near-black dot, the same for every respondent |
| `NA` | this field is empty in the person's row | mid-grey dot, in a pen or annex labelled `NA · <column>` |
| dim | out of the current base or out of scope, for any other reason | ink at 13% opacity, much lighter than `NA` |
| you | the reader | highlighter-yellow dot with an ink ring (white at night) and the label "you"; yellow is used for nothing else |
| nearest row | the matched respondent | their own dot; an ink ring (white at night) and the row number in the overlay |
| night levels (scene 6 only) | trusts / does not trust / `NA · AIAcc` / does not use | warm amber / cool blue / grey / dark blue-grey on the dark ground |

Exact colours, ring sizes, dot pitches and font stacks live in the code (`next.html`, `js/layouts.js`); the spec keeps only the rules.

Rings are drawn only around single dots (the reader, the nearest row) in the overlay, at a fixed screen size. In the crowds, state is shown by position and colour only.

Dots sit 2–4 stage pixels apart; below a 1280×720 window they fall under one device pixel on a 1× screen, hence the minimum window.

Type: two layers, both from the reader's own computer. The data layer (the file, column names, counts, the reader's row) uses the system monospace, the face an editor shows a CSV in. The people layer (sentences, questions) uses the system interface face, the face of the forms the reader fills in on that computer. No web fonts. Hierarchy comes from size, weight and space; numbers use tabular figures. Windows and macOS faces differ; the layout measures text at runtime.

Motion: flights follow short curves and the order of arrival above. `prefers-reduced-motion` replaces flights with cross-fades.

## Data

New outputs of `scripts/build_data.py` (ODbL 1.0, same attribution as the survey):

| File | Rows | Content |
| --- | --- | --- |
| `data/people_2025.csv` | 49,191 | one coded row per respondent: role, `WorkExp`, country, developer by profession, pay, the eight languages used and wanted, AI use and trust, and the length of the row as printed; an empty cell is a missing answer |
| `data/nearest_2025.csv` | 2,142 | for every combination of the reader's answers (7 roles × 6 countries × 51 year values), the ResponseId of their nearest row |
| `data/file_rows_2025.csv` | 1,517 | rows printed verbatim: the first 40 and last 8 rows of the file and every possible nearest row |

The codes, the nearest-row rule and every count these tables give are defined in `data/PROVENANCE.md` (sections `people_2025.csv` and `nearest_2025.csv and file_rows_2025.csv`), which wins if this summary drifts. In short, the nearest row has the reader's role and country and the closest `WorkExp`; for 0 years it is someone who left `WorkExp` blank, as the question asks, preferring people who are not developers by profession; ties go to the lowest ResponseId. Full-stack, Canada, 2 years gives #336, the respondent Prototype 1 called Alex.

Where numbers come from: printed shares, medians, quartiles and base counts from the aggregate CSVs, as before; the derived values listed under Non-goals from `people_2025.csv`; the night's 2023 and 2024 counts from `ai_trends.csv` (users who trust = `trust_pct × trust_answered_n / 100`, a whole number in every row).

`scripts/check_people.py` (Python standard library only, no code shared with the build) recomputes from `people_2025.csv` every count a scene draws and compares it with the aggregate tables, and from the raw 2025 file the pens, the pay axis limits, the printed rows, the row lengths and the nearest rows; what it covers and what it does not is in its docstring and in PROVENANCE ("Checking").

Two checks run in the page: `layouts.js` asserts in development that base + pens = 49,191 in every chart scene (true by construction, so it is a test of the layout code); `people.js` compares the scene 3 and scene 6 base counts with the aggregate tables on load, which catches an old cached data file. If that comparison fails, the page shows a notice asking for a reload and still draws the story.

PROVENANCE rules this redesign changes, to update there when `next.html` replaces `index.html`: "the crowd of dots always uses all respondents" (the switch now acts on the crowd scenes) and "with all respondents the page shows a note instead of the pay chart" (it now shows the United States, labelled).

## Privacy

The page prints real respondents' rows verbatim from the public survey file (ODbL), with their ResponseId and no added names. The reader's answers stay in the page's memory: nothing is stored or sent, and reloading the page forgets them (the `?role=&years=&country=` parameters exist for screenshots and are never written by the page).

## Replaced and removed

| Prototype 1 part | Fate |
| --- | --- |
| The inbox / recruiter opening | replaced by the file (scene 0) |
| The card fan (Alex plus five cards from a pool of 100) and `?seed=` | replaced by the questions and the nearest row; `story_cards_2025.csv` and the card code stay unused on this branch |
| One dot per 100 respondents ("Who's in the room?") | replaced by one dot per respondent; README and PROVENANCE text on the crowd to be updated |
| Role bars (Chapter 1) | scene 2 stacks |
| Heatmap and peer locator (Chapter 2) | scene 3 towers |
| Pay chart and country chips (Chapter 3) | scene 4, one country at a time |
| Language dumbbell (Chapter 4) | scene 5 overlay chart, reordered (G5) |
| AI lines (Chapter 5) | scene 6 buildings |
| AI use by experience, 1–5 vs. 6+, with its 95%-interval caption rule | kept as a tooltip and a roadmap panel in scene 6; the caption rule is unchanged |
| "The aha" roadmap (S11) | replaced by the reader's row and its roadmap stops |
| "See where you are", two pages (issue #6) | absorbed: the reader's dot stands in every chapter |
| `?country=` | kept: sets the switch |

## Acceptance

### Milestone 1 (style frames)

1. These stills render from real data with no console errors: `next.html?t=37&role=0&years=2&country=1` (scene 3, with the reader and nearest row #336), `?t=49&role=0&years=2&country=2` (scene 4, United States, with all pens) and `?t=62&role=0&years=2&country=1` (scene 6, three buildings and annexes). Without the reader parameters, a still past the questions uses those defaults. The owner approves them.
2. Scenes 0–1 play by scrolling: file → lines → 49,191 dots → the G3 sentence → the questions → the reader's dot drops in and the nearest row is ringed. The counter shows 49,191.
3. Frame interval, measured with `requestAnimationFrame` timestamps while scrolling through the transition into scene 6 (203,813 dots: 89,184 + 65,437 + 49,191 + the reader), has a 95th percentile no higher than one refresh interval of the display, on the owner's laptop (NVIDIA GeForce RTX 4060 Laptop GPU, Chromium 156, device pixel ratio 2, window 1920×1080). A low-end target (integrated GPU, 1366×768, ratio 1) is recorded as unverified.
4. A wheel notch moves story time over at least 6 frames (no single frame advances more than half the notch); pressing End reaches the last moment of `next.html` within one second.
5. Every `data/*.csv` request returns 200 and the on-load count check passes.
6. The token list with a reason for each is at the top of the stylesheet.
7. `python scripts/build_data.py` leaves every existing CSV byte-identical, and `python scripts/check_people.py` ends with "No differences."

### Milestone 2 (the full story)

Must have:

1. Scenes 2, 5 and 7 render; in scenes 2–6 and every scope, base + pens = 49,191 (development assertion).
2. Scene 5 shows the four steps in order; the "fewer want than use" set is every language whose want share is below its used share in that scope (with the 2025 data: Python, SQL, HTML/CSS, JavaScript, TypeScript, Bash/Shell in every scope), and Rust and Go are the only languages wanted more than used. (P4)
3. Every aggregate mark shows a tooltip with value and n on hover and on keyboard focus, in all six scopes, matching `data/*.csv`. (P3)
4. Each cell of the reader's row opens its panel; panel numbers match `data/*.csv`. (P3)
5. The switch dims out-of-scope dots in place in scenes 2, 3, 5 and 6, moves people in scene 4, and shows the pending label there when changed mid-flight; captions follow the PROVENANCE scope rules in all six scopes. (P3)
6. Scene 7 restates the G3 sentence with the reader's numbers, each base named. (P2)
7. Inline questions write their answers or `NA` into the reader's row and move the reader's dot. (P3)
8. The process book entry gives the reason for each design choice, with before/after screenshots. (P6)
9. No colour or token carries two meanings (checked against the token table). (P1)

If time allows (each names what it serves):

10. Packing in-scope dots to the base, if the Canada still shows it helps. (P3, readability)
11. The wheel criterion of milestone 1 checked on a trackpad. (P5)
12. `prefers-reduced-motion` replaces flights with cross-fades. (accessibility)
13. A text-and-numbers version of the story for no WebGL2 and screen readers, beyond the plain notice that exists. (accessibility)

The `?t=` times of the milestone 1 stills will shift when scenes 2 and 5 enter the timeline; the process book records the URLs used for its screenshots.

### Traceability

| Problem | Goal | Where | Checked by |
| --- | --- | --- | --- |
| hidden exclusions | G1 | Scenes, Data | M1-1, M1-5, M1-7, M2-1 |
| P1 | G2 | Visual system, Chapter heads | M1-6, M2-9 |
| P2 | G3 | the G3 sentence: scene 1 caption, scene 7 | M1-2, M2-6 |
| P3 | G4 | Interaction, Country switch | M2-3, M2-4, M2-5, M2-7 |
| P4 | G5 | Scene 5 | M2-2 |
| P5 | G6 | Architecture (`story.js`) | M1-4, M2-11 |
| P6 | G2 | stylesheet tokens, process book | M1-6, M2-8 |

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| 203,813 dots on a weak GPU (the TA's machine, a classroom projector); M1-3 is measured on a strong one | Before milestone 2, the owner runs the same measurement with the browser set to the laptop's integrated GPU (Windows Settings → Display → Graphics) at 1366×768 and pixel ratio 1. If the 95th percentile fails, the 2023 and 2024 buildings (no identity, never flying) are drawn once into a texture, which removes 154,621 instances per frame without changing the look; the dot count is never lowered. |
| No deadline; two milestones may not fit before the course dates | The owner sets a go/no-go date for milestone 2 after seeing milestone 1. |
| The team may not adopt the redesign | Milestone 1 is shown to the team before more work; the alternatives table gives both paths' costs. Independently, fix P4 and P5 on the team page with two small PRs now (the clock in `js/story.js` can be reused). |
| A hand-written WebGL2 engine is harder for teammates to maintain | One program, about 200 lines, commented; the layouts are plain D3 code; the architecture above is the map. |
| Question wording must be verbatim; the 2025 schema is not in `data/raw/` | Until checked against the official archive, a chapter head shows the column name only. |
| System fonts differ by platform | Text is measured at runtime; screenshots are checked on Windows; macOS is unchecked. |
| The canvas is invisible to screen readers until milestone 2 | M2-9 adds the text version; milestone 1 is a preview only. |
| A stale cached data file next to rebuilt tables | The on-load count check refuses to draw the dots. |

## Detailed Implementation Plan

### Environment

- Python: the repository's `.venv` (Python 3.12 with pandas and numpy; `AGENTS.md` says how to rebuild it).
- Raw files: `data/raw/results_{2023,2024,2025}.csv`, present on the owner's machine. On a fresh clone `python scripts/download_raw.py` fetches them (about 460 MB, checked by SHA-256); ask the owner first.
- Local server: `.venv/Scripts/python -m http.server 8000` (or the uncommitted `story-page` entry in `.claude/launch.json`, which runs the same command). The new page is `http://localhost:8000/next.html`.

### Files

| File | Change |
| --- | --- |
| `scripts/build_data.py` | adds `people_2025`, `nearest_2025`, `file_rows_2025`; existing outputs byte-identical |
| `scripts/check_people.py` | new; the checks under Data |
| `data/PROVENANCE.md`, `README.md` | the new tables, codes, the nearest-row rule, pen counts, axis limits; the crowd text |
| `next.html` | the new page, beside the current `index.html`; it replaces `index.html` only after milestone 2 is accepted and the team has decided |
| `js/people.js` | loads the tables; runs the on-load count check |
| `js/layouts.js` | each scene's position, style and delay for every dot |
| `js/gl.js` | the WebGL2 program and the shared camera |
| `js/story.js` | built from Prototype 1's timeline code (`HOLDS`, the scroll-to-time map, `?t=`, stage scaling); story time follows the scroll with a speed limit that grows with the gap, so a notch plays over several frames and a long jump arrives within a second; beats and presenter keys; the reader parameters; the overlay |
| `js/data.js`, `js/vendor/d3.v7.9.0.min.js` | unchanged; `data.js` stays for the current page |

### Steps (milestone 1)

| Step | Work | State (2026-11-27) |
| --- | --- | --- |
| 1 | Data tables in `build_data.py`; `check_people.py`; PROVENANCE and README | done; build run twice, byte-identical; checker: no differences |
| 2 | Engine: dots on the scaled stage, transitions, shared camera | working in `next.html` |
| 3 | Story clock, gate, presenter keys | working; measured with scripted 100 px scroll steps; a physical mouse wheel and a trackpad not yet tried |
| 4 | Scenes 0–1 | working |
| 5 | Questions, reader dot, nearest row ring and card | working |
| 6 | Stills: scenes 3, 4, 6 with labels and pens | rendering; screenshots in `.local/shots/redesign-m1/`; waiting for the owner |
| 7 | Tokens and reasons at the top of the stylesheet | written |

### Verification

- Data (2026-11-27): `python scripts/build_data.py` exit 0; `git diff --stat data/` empty for the existing tables, `git status --short data/` lists the three new files; `python scripts/check_people.py`: 192 role-share rows, 240 heatmap cells, 25 pay bands, 48 language rows, 18 AI rows, 12 AI-by-experience rows, 25 trust rows, 4 tower pens, 30 pay pens, 1,517 printed rows, 2,142 nearest rows, 49,191 row lengths, "No differences."
- Page (2026-11-27, built-in browser of the Claude desktop app, Chromium 156, window emulated at 1920×1080, pixel ratio 2, NVIDIA GeForce RTX 4060 Laptop GPU, 165 Hz display):
  - the three stills and the opening render; console shows only `[check] 44 dot counts match the aggregate tables`; all `data/*.csv` requests 200;
  - frame intervals while scrolling through the transition into scene 6 in 100 px steps: median 6.1 ms, 95th percentile 6.2 ms, maximum 6.2 ms (one refresh interval); scenes 0–1: the same;
  - one 100 px scroll step moves story time over 30–33 frames, the largest single frame carrying 5% of the step (at t = 5, 13 and 35);
  - a jump from t = 10 to the end arrives in 0.7 s;
  - the questions answered through the real controls (front-end, India, 4 years) add the reader's row, pick #6277, and play the entrance.
- Not yet measured: a physical mouse wheel and trackpad (`deltaY` per notch), the integrated GPU (Risks), macOS.

### Recovery

Branch `redesign/49191` in the fork (git remote `fork`). The previous page is `index.html` on this branch until it is replaced, and on `feat/6-see-where-you-are`. Data: `python scripts/build_data.py`, then `python scripts/check_people.py`.
