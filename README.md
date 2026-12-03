<div align="center">

<a href="https://cloviszhu.github.io/Developers_Like_You/"><img src=".github/readme/hero.gif" width="100%" alt="The story playing: the opening titles, the survey sentence being filled in, the answers becoming row 49,192 of the results file, and the reveal of 85 developers like you in Canada"></a>

<h1>Developers Like You</h1>

<p><b>How many of the 49,191 developers who answered the 2025 Stack Overflow survey are like you?</b></p>

<p>An interactive data story. You answer three of the survey's own questions and take a guess.<br>Your answers become one more row in the results, and every chart after that keeps a marker on you.</p>

<a href="https://cloviszhu.github.io/Developers_Like_You/"><img src="https://img.shields.io/badge/%E2%96%B6%20%20open%20the%20story-0c7b93?style=for-the-badge" alt="Open the story"></a>

<br><br>

<img alt="D3.js v7.9" src="https://img.shields.io/badge/D3.js-v7.9-1f2328?style=flat-square&logo=d3dotjs&logoColor=white">
<img alt="Vanilla JS, no build step" src="https://img.shields.io/badge/vanilla_JS-no_build_step-1f2328?style=flat-square&logo=javascript&logoColor=white">
<img alt="Data: Stack Overflow Developer Survey 2023 to 2025" src="https://img.shields.io/badge/data-Stack_Overflow_Survey_2023%E2%80%932025-1f2328?style=flat-square&logo=stackoverflow&logoColor=white">
<a href="https://github.com/cloviszhu/Developers_Like_You/actions/workflows/pages.yml"><img alt="Deploy status" src="https://img.shields.io/github/actions/workflow/status/cloviszhu/Developers_Like_You/pages.yml?branch=main&style=flat-square&label=deploy"></a>

</div>

<br>

## The idea

The opening asks what most developers have wondered at some point: *Am I paid enough? Am I falling behind? Will AI replace me?* Survey reports answer those questions for the average respondent. This story answers them for you.

You fill in one sentence, *"I've worked as a developer for __ years, mostly __, in __,"* and guess how many respondents share all three answers. The page appends your answers to `survey_results_public.csv` as row **49,192**, checks your guess against the real count, and turns a globe to your country. From there it walks you through the room you just joined: which roles people hold, where your peers sit by years of experience, how pay grows with experience, which languages people use and which they want, and how AI use keeps climbing while trust in it falls. It ends with a roadmap and the story's own `git log`, written from your numbers.

## A story told as a repository

The readers are developers, so the story borrows the language of the tool they use every day. You are `HEAD`.

| On the page | In git |
| --- | --- |
| You, the reader | `HEAD`, on the main branch `you` |
| Each section | a commit on the graph down the left edge |
| The line that leads to the next chart | `git checkout peers`, `git checkout pay`, … |
| Meeting a real respondent | `git checkout -b <someone>`: every HEAD marker follows them |
| Languages that more people want than use, or fewer | a diff's added `+` (green) and removed `−` (red) lines |
| Changing your answers | `git config --edit` |
| Colour-vision settings | `git config color.ui` |
| The ending | `git log --oneline --graph --all`, with your numbers in the messages |

Prose is set in Mona Sans, GitHub's own typeface, and code in the reader's editor monospace. The five chart hues start from one palette and are tuned so that any two sharing a chart stay distinct for red-blind, green-blind and blue-blind readers.

## How it reads

<table>
<tr>
<td width="50%" valign="top"><img src=".github/readme/survey.webp" alt="The survey sentence filled in: 0–5 years, full-stack, Canada, and a guess of 100"><br><b>Three blanks and a guess.</b> The survey's own questions, written as one sentence. Each blank starts empty and opens its own small menu.</td>
<td width="50%" valign="top"><img src=".github/readme/row.webp" alt="A table of real survey rows with the reader's answers added at the bottom as row 49,192"><br><b>Your answers are now one row.</b> They land under real rows from the results file, as respondent 49,192.</td>
</tr>
<tr>
<td valign="top"><img src=".github/readme/reveal.webp" alt="You guessed 100; 85 developers like you, with a dotted globe turned to Canada"><br><b>The reveal.</b> Your guess against the real count. The globe turns to your country and raises a column over it.</td>
<td valign="top"><img src=".github/readme/room.webp" alt="Dot towers of respondents by role, the reader's tower tagged HEAD"><br><b>Who's in the room?</b> Every respondent as a dot, one per hundred people, stacked by role.</td>
</tr>
<tr>
<td valign="top"><img src=".github/readme/peers.webp" alt="Heatmap of five roles by years of experience with the reader's cell outlined"><br><b>Find your peers.</b> Role by years of experience, in the five-step blues of a contribution graph. The HEAD tag marks your cell.</td>
<td valign="top"><img src=".github/readme/pay.webp" alt="Median pay and middle 50% range by years of experience in Canada"><br><b>Experience and pay.</b> Median and middle 50% by years of work, always within one country, because dollar amounts from different countries don't compare.</td>
</tr>
<tr>
<td valign="top"><img src=".github/readme/languages.webp" alt="Dumbbell chart of languages used versus wanted; Rust and Go highlighted green"><br><b>Use versus interest.</b> Worked with this year against want to work with next year. Rust and Go are the two that more people want than use.</td>
<td valign="top"><img src=".github/readme/ai.webp" alt="Line chart from 2023 to 2025: AI use rising, trust in AI output falling, the gap shaded"><br><b>The rise of AI.</b> Use climbs every year while trust in AI output falls, and the gap between them is shaded.</td>
</tr>
<tr>
<td valign="top"><img src=".github/readme/roadmap.webp" alt="A winding road with four stops from a common entry role to an advanced role, a small car on it"><br><b>Your roadmap.</b> The coder from the reveal drives the route. Each stop opens the chart that backs it.</td>
<td valign="top"><img src=".github/readme/log.webp" alt="Terminal-style git log of the story, each commit summarising one chart with the reader's numbers"><br><b>The log.</b> The story closes as its own commit history, written from your answers and the country on screen.</td>
</tr>
</table>

## Made to be explored

<table>
<tr>
<td width="33%" valign="top"><img src=".github/readme/explore.webp" alt="Explore others panel with six cards of real respondents"><br><b>Explore others.</b> Draw real respondents and open a branch for any of them. Every chart follows that person until you switch back to <code>you</code>.</td>
<td width="33%" valign="top"><img src=".github/readme/dark.webp" alt="The peers heatmap in the dark theme"><br><b>Dark theme.</b> GitHub's dark surfaces, with the same five hues made lighter.</td>
<td width="33%" valign="top"><img src=".github/readme/a11y.webp" alt="Accessibility panel with colour-vision options over the languages chart"><br><b>Colour vision.</b> Red-green, blue-yellow and greyscale modes move only the colour pairs that reader can't tell apart.</td>
</tr>
</table>

- **Scroll, or let it play.** Scroll position is story time. Let go between two frames and a playhead finishes the move at the story's own tempo, picking up from the speed you left it at. Press <kbd>p</kbd> to autoplay.
- **One switch for five countries.** Canada, the United States, the United Kingdom, Germany, India, or everyone. Axes and colour scales are shared across scopes, so switching compares like with like.
- **Keyboard.** <kbd>j</kbd> / <kbd>k</kbd> step through commits, <kbd>space</kbd> moves one frame, <kbd>⌘K</kbd> / <kbd>Ctrl K</kbd> or <kbd>/</kbd> opens a command palette, <kbd>e</kbd> edits your answers.
- **Links to a moment.** [`?t=69`](https://cloviszhu.github.io/Developers_Like_You/?t=69) holds one moment of the timeline. `?country=India`, `?theme=dark` and `?cvd=rg|by|mono` set the view for one visit.
- **Calm when asked.** With `prefers-reduced-motion`, the opening titles are skipped and every jump cuts straight to its frame.

## What the data says

For all 2025 respondents:

- **Full-stack is the most common role.** 28.3% of the 43,680 who named a role, and it comes first in each of the five countries as well.
- **AI use keeps rising while trust falls.** Among those who answered, 44% used AI tools in 2023, 62% in 2024 and 78% in 2025. Among users, the share who trust the output went from 48% to 43% to 39%.
- **Rust and Go are wanted more than they are used.** Rust: 16% use it, 34% want to. Go: 17% and 27%. Every other language in the chart is used by more people than want it.
- **Pay in Canada roughly doubles with experience,** from a median of $55K at 1–2 years of work to $109K at 11–20 years.

These figures describe the volunteers who answered, not all developers, and each survey year is a different group of people.

## The data

Every number on the page can be rebuilt from the raw survey files, and [`data/PROVENANCE.md`](data/PROVENANCE.md) records where each one comes from.

- **Pinned source.** The three public files come from the official [StackExchange/Survey](https://github.com/StackExchange/Survey) archive at a fixed commit, and `scripts/download_raw.py` checks each against its SHA-256 before anything is built.
- **One script writes every table.** `scripts/build_data.py` (pandas) produces the CSVs the page reads. Nothing in `data/` is edited by hand.
- **Checked twice.** A second pandas script, sharing no code with the build, recomputed every per-country number. All of them matched.
- **Honest denominators.** A missing answer is left out of that question's base and never counted as "no". A group with fewer than 30 answers fades and shows its count instead of a value.
- **No false comparisons.** Pay appears only within one country. A gap between career stages is called a difference only when its 95% interval excludes zero.
- **Real people.** The story cards are real 2025 respondents. The only thing added is a first name.

<details>
<summary><b>Data dictionary</b></summary>

<br>

Shared fields: `country` is `All respondents` or one of five countries; `*_order` is display order; percentages are 0–100; `displayed = False` means fewer than 30 answers.

- **`role_share_2025.csv`**: `year`; `role`; `n` respondents with the role; `answered_n` respondents who gave a role; `respondents_n` all respondents; `pct_of_answered`, `pct_of_all`.
- **`role_experience_2025.csv`**: `role`; `band` years of work experience; `n` respondents in the cell; `role_n` respondents in the role; `pct` = n / role_n.
- **`pay_by_experience_2025.csv`**: `band` years of work experience; `n`; `q1`, `median`, `q3` yearly pay in USD.
- **`languages_2025.csv`**: `language`; `used_n` / `want_n` respondents who use / want it; `used_pct`, `want_pct`; `denominator_n` respondents who answered both.
- **`ai_trends.csv`**: `year`; `respondents_n`; `use_answered_n` answered the AI-use question; `users_n` use AI; `adoption_pct`; `trust_answered_n`; `trust_pct` users who somewhat or highly trust AI; `trust_field` survey column used.
- **`ai_use_by_experience_2025.csv`**: `group` 1–5 or 6+ years; `n`; `use_pct`; `gap_pts` difference between groups; `gap_lo`, `gap_hi` 95% interval.
- **`story_cards_2025.csv`**: one real respondent per row. `slot` card position; `pool` 0 = Alex, 1 = random pool; `name` (added by us); `response_id`; `candidates_n` respondents fitting the card rule; survey answers `main_branch`, `dev_type`, `work_exp`, `years_code`, `ed_level`, `country`, `languages`; `learn_featured`, `learn_selected_n` learning sources; `heat_role`, `heat_band`, `pay_band` the person's place in the charts.
- **`globe_2025.json`**: `countries`; `outlines` (GeoJSON); `centers`; `zoom`; `step` dot spacing; `dots` [lon, lat, country index]; `focus` finer dots for small countries.
- **`ai_trust_by_frequency_2025.csv`**, **`languages_wanted_by_experience_2025.csv`**: drafts for the process book, not shown on the page.

</details>

## How it's built

No framework and no build step. The site is one `index.html`, two small scripts (`js/data.js` loads and shapes the CSVs, `js/globe.js` draws the globe) and D3.js v7, bundled locally.

```mermaid
flowchart LR
  A["Stack Overflow survey archive<br/>pinned commit + SHA-256"] --> B["download_raw.py"]
  B --> C["build_data.py<br/>pandas"]
  C --> D["data/*.csv<br/>PROVENANCE.md"]
  E["Natural Earth 1:110m<br/>world-atlas"] --> F["build_globe.mjs"]
  F --> G["globe_2025.json"]
  D --> H["index.html<br/>D3 v7 · SVG · Canvas"]
  G --> H
  H --> I["GitHub Pages"]
```

- **A fixed stage.** Everything is composed on one 1920 × 1080 stage that scales to fit the window, so the layout reads the same at any size.
- **One clock.** Scroll position maps to story time, with less scroll distance across still frames than across motion. Every animated value is a function of that time, so any moment can be drawn directly, which is what `?t=` does.
- **A motion map.** After load, one pass over the timeline records where things move. Playback spends its time on motion and hurries through the still stretches, along one easing curve.
- **A globe made of dots.** Land is an even lattice of dots, tagged with the survey country each falls in, drawn on canvas under every scene. It stays quiet while a chart is read and comes forward between chapters.

## Run it locally

```bash
git clone https://github.com/cloviszhu/Developers_Like_You.git
cd Developers_Like_You
python -m http.server 8000      # then open http://localhost:8000
```

A local server is needed because the page loads its CSVs with `d3.csv`.

To rebuild `data/` from the raw survey (optional, downloads about 460 MB):

```bash
pip install pandas numpy
python scripts/download_raw.py && python scripts/build_data.py
```

The globe has its own build: `npm i --no-save world-atlas@2.0.2 topojson-client@3.1.0 d3-geo@3.1.1 && node scripts/build_globe.mjs`.

<details>
<summary><b>Project layout</b></summary>

```
index.html            the whole story: layout, timeline and every scene
js/data.js            loads the CSVs with d3.csv and shapes them
js/globe.js           the dotted globe under every scene
js/vendor/            D3.js v7.9.0, bundled for offline use
data/*.csv            tables written by the pipeline
data/globe_2025.json  land as dots, country outlines and centres
data/PROVENANCE.md    where every number comes from
scripts/              download_raw.py · build_data.py · build_globe.mjs
.github/workflows/    deploys to GitHub Pages on every push to main
```

</details>

## Credits

**Contributors** (listed in no particular order): [Corrine Xiang](https://github.com/TheGreatCorrine), [Andy Chen](https://github.com/GravitationChen), [Clovis Zhu](https://github.com/cloviszhu)

Made as the final project for CSC316 Data Visualization at the University of Toronto, Fall 2026. The team's repository is [TheGreatCorrine/Developers_Like_You](https://github.com/TheGreatCorrine/Developers_Like_You).

**Data:** [Stack Overflow Annual Developer Survey](https://survey.stackoverflow.co/) 2023–2025, © Stack Exchange Inc. Database licensed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), contents under [DbCL 1.0](https://opendatacommons.org/licenses/dbcl/1-0/).

**Libraries and assets:** [D3.js](https://d3js.org/) (ISC), [Mona Sans](https://github.com/github/mona-sans) (SIL Open Font License), Natural Earth (public domain) through [world-atlas](https://github.com/topojson/world-atlas).
