# ImpactLens film: brief (one page)

**What it shows.** ImpactLens is a concept, not a product: a one-page executive report built from a study's segment results
(prop share, trips added) and its Synchro intersection results (LOS, delay, v/c). The film walks through that idea with
illustrative data and says so on screen the whole time. Made like the ShareFlow AI film (`_work/results/briefs/film-reference.md`):
1920x1080, 30 fps, 120 BPM bars (2 s), a two-line headline per scene with the accent on line 2, enter-pop motion, the same
cursor, effects-only sound, a context pill and a chapter bar, and an end card where the name lands letter by letter.
There is no product to capture, so every interface is drawn in HTML from the deck mock-up's anatomy (brief section 4), the same
look as the page mimic (`js/mock-impactlens.js`). Length 52 s.

## Storyline (film seconds)
| Scene | Time | Chapter | Headline (accent on line 2) | What happens | Sound |
|---|---|---|---|---|---|
| s01 | 0-8 | Problem | A traffic study / is long. Then: Decisions need / one page. | Purple loader: badge, wordmark, the pill opens as a window onto a scrolling stack of grey study pages and tables (no readable text). Sub-line "Long study PDFs and LOS tables". The stack slows and dims; an empty one-page report pops in front. | pop, whoosh, pop |
| s02 | 8-16 | Segments | Every segment, / at a glance. | Sub-line "Trips added and prop share for each segment". Four rows count up (120, 85, 60, 35 trips; prop share "$X"). The trips become bars; "Prop share: $X (illustrative)" lands in the top bar. | pops |
| s03 | 16-24 | Intersections | Synchro results, / LOS, delay, v/c. | A results table (Int. 1-5). Each row folds into one LOS tile in a single row, delay and v/c under it; the E tile pulses once. | pops, one whoosh |
| s04 | 24-34 | Report | One click. / One report. | Sub-line "Downloads the visual executive summary". The report assembles; the cursor clicks "Download report"; the card lifts and drops as a one-page sheet with a "PDF" tag. | pops, click, riser into the drop, the one big impact |
| s04 | 34-39 | Readers | Read in / five minutes. | Chips County engineer, Commissioner, Developer; "The decision: Approve, condition or mitigate" types in. | pops, typing |
| s04 | 39-44 | Readers | Same format, / every study. | Sample Study B, then C, slide in and land on top of the first sheet: same layout, other values. | one whoosh, pops |
| s05 | 44-52 | (none) | end card | The cursor clicks the purple badge, purple floods the frame, "ImpactLens" lands letter by letter, "A study's impact at a glance", chips "Concept" and "Illustrative data", the owner's name. Holds. | click, soft impact, pops |

Context pill (3.4-44 s): "ImpactLens · Concept · Illustrative data". Footnote while the report is on screen (24-44 s): "Report layout is illustrative".

## Facts used (all from `_work/results/briefs/impactlens.md`, which cites the deck files)
| On screen | Source |
|---|---|
| "A study's impact at a glance" | il-cover.html line 5 (tagline) |
| Segments: prop share for each segment and the trips the project adds | q-what.html line 10 |
| Intersections: Synchro results, LOS, delay and v/c ("our Synchro analysis tool", no version) | q-what.html line 14 |
| One click downloads the visual executive summary | q-what.html line 18 |
| Read in five minutes | q-what.html line 4 |
| County engineers, commissioners and developers | client-value.html line 15 |
| Approve, condition or mitigate (a development) | client-value.html line 24 |
| One page | client-value.html line 19 |
| Long study PDFs and LOS tables (what clients use today) | why-now.html line 26 |
| Report layout is illustrative | q-what.html line 45 |
| Same format every study | q-value.html line 10 (brief section 3, feature 5) |
| Card anatomy: header, purple rule, bars, five LOS tiles, "Download report" | q-what.html lines 21-42 (brief section 4) |
| Owner on the end card: "Parag Gupta, PTP, RSP1" | `_work/content/about.json` name and credentials |

Illustrative values, copied from the page mimic so page and film agree: Sample Study A trips 120 / 85 / 60 / 35, prop share "$X";
Int. 1-5: B 14 s 0.52, C 24 s 0.68, C 29 s 0.74, D 43 s 0.86, E 62 s 0.98. Study B trips 90 / 60 / 30 / 20, LOS C B D C C.
Study C trips 70 / 55 / 25 / 15, LOS B B C D D. LOS and delay pairs follow the HCM signalized bands.

**Held back (spec POLICY).** No pricing, market or revenue, no agency or client names, no roadmap, "90 days" or "live TIAs",
no "Synchro 12" or "HCM 7th" (the deck says only "our Synchro analysis tool"), no employer, no deck byline, no claim that the
tool exists, no "launch", "now available" or "trusted by". No real study, road, county or dollar figure.

**Storylines not built.** B, "Before and after": the old way as a full scene (a reader buried in study PDFs), then the one page (needs a person on screen).
C, "A number lands": one E tile carried from the Synchro table to the commissioner (too thin for 45 s).

**Run.** Set `HYPERFRAMES_CLI` to the path of `hyperframes/bin/hyperframes.mjs` (a local install or the npx cache), then `npm run check` or `npm run render`.
