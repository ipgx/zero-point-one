# Option A: The living network

Built by Claude Fable 5.2. Test port 4181.

## The concept

The cover is one real computation, drawn as an organism. The page takes the 25,976 road links of the regional
model (CFRPM v7, `data/cover.js`), runs Dijkstra's shortest-path search from downtown Orlando in the visitor's
browser, and draws every road at the moment the search reaches it. The growing edge is a line of equal travel
time. Then every mile of road sends one traveler to the root, and a road is drawn as thick as the cube root of
what drains through it (Murray's law, the rule that sizes blood vessels). Nobody draws the trunk: I-4, the
Turnpike and the toll roads become the trunk because they are fast. It looks like a root system because it is one.

Everything after the cover is calm: plain first-person copy, large type, wide margins, and a section near the
end called "What this page can't tell you".

## How to run it

```
cd option-a-fable
python -m http.server 4181
```

Open `http://localhost:4181/`. The studies map is `http://localhost:4181/map.html`.

Checks:

```
node tools/test_network.mjs    # the graph, the search, and the numbers the page prints about them
node tools/test_mock_kit.mjs   # unchanged
python tools/page_living.py    # rebuilds index.html from the generated page kept in Delte_This/
```

## index.html: generator or hand edit

Neither. `index.html` was not edited by hand, and the generator files were not changed. `index.html` is the
generator's page passed through a new layer, `tools/page_living.py`. The step `page` of `tools/build.py` now
calls it, so `python tools/build.py page` writes the Option A page.

This copy of the site has no `_work/content`, so the generator itself cannot run here. To rebuild, the layer
reads the page as the generator wrote it on 2026-12-07, which now sits in `Delte_This/index.html`.
The layer stops with an error if any piece of the generator's markup it expects is missing, so it cannot
write a half-changed page.

The checked copy passes through untouched: the 9 sheets, 32 figures, 3 films, 26 studies, the index table,
the tool list and the About lists are byte-for-byte the generator's (sheet numbers became Roman numerals).

## What changed

New files

| File | What it is |
|---|---|
| `js/network.js` | The roads as a graph, and the fastest-path tree from one place. No DOM. |
| `js/cover.js` | The new cover: growth, lights, pressure view, hover path, re-rooting. Replaces the old file of this name. |
| `js/cover-iso.js` | The original cover's MapLibre scene (downtown Orlando in isometric, v/c walls), kept as the "Downtown" view. Loaded only when asked for. |
| `css/cover.css` | The cover's styles. Replaces the old file of this name. |
| `tools/page_living.py` | The layer that turns the generator's page into this one. |
| `tools/test_network.mjs` | Self-check of `js/network.js`. |
| `DESIGN-NOTES.md`, `shot-desktop.png`, `shot-phone.png` | This file and the two screenshots. |

Rewritten or edited

| File | Change |
|---|---|
| `css/site.css` | New tokens (deep ground, bone, ember, glow), Fraunces for display type, pill controls, the taproot line, and the Reading, Roots, creed, instrument and Limits sections. Every class the sheets use is kept. |
| `index.html` | Rebuilt by the layer. |
| `map.html` | Font link and theme color only. |
| `css/map.css`, `js/map.js` | The map's colors and three type rules, to match. `js/map.js` changed in one constant. |
| `js/site.js` | Two comments. No logic changed. |
| `tools/build.py` | Two lines: the `page` step calls the layer. |
| `assets/favicon.svg` | A root mark in the new colors. |

Moved to `Delte_This/` (nothing was deleted): the original `index.html`, `js/cover.js`, `css/cover.css`
and `assets/favicon.svg`. The other files in the table above were edited in place, so their earlier
text is only in the site this folder was copied from.

Not touched: `data/`, `vendor/`, `films/`, `assets/` (except the favicon), the tool mimics, `js/plate.js`,
`js/tools.js`, and the generator files `tools/page.py`, `tools/page_cover.py`, `tools/page_tools.py`.

## Page structure

1. **Cover.** "I model how Central Florida moves." over the growing network. A small key at the top right:
   a clock that counts minutes of travel time as the drawing grows, three views (Paths, Pressure, Downtown)
   and five places to grow from. Clicking the drawing grows it again from that road. Pointing at a road
   traces its fastest path to the root and reads its minutes.
2. **What you just watched** (new). What the drawing is, in two paragraphs, and what it is not, in four lines.
   The three counts from the old cover live here now.
3. **Roots** (new). A timeline from Nazca to the model's 2025 network, then four ideas with a drawn figure
   and one line of mathematics each: Euler's bridges, the gravity model, Wardrop's equilibrium, Dijkstra.
4. **Three rules** (new). "Count what is there. Check it against the ground. Say what you do not know."
   Each line carries its evidence from the sheets.
5. **Formats, the six work sheets, Traffic studies, Tools** (kept). Restyled only. The Tools head gains three
   lines on how the assistant is kept an instrument, quoted from the feature lists.
6. **What this page can't tell you** (new). Six limits, each already stated somewhere on the original page.
7. **About** (kept, in the first person) and the footer.

A thin line, the taproot, runs down the left gutter from the cover to the footer. Each section branches
off it, and a small light rides it at reading height.

## How each part of the prompt shows up

| Prompt | Where |
|---|---|
| Biomorphic | The cover grows like roots or veins from real network data, with line weight from Murray's law. Lights ride the paths in rings of equal travel time. The taproot. The 26 study discs read as cells. Controls are round. |
| Pristine, god-like | One sentence at up to 136 px. Fraunces Light. Wide margins. One accent for what was studied, one for what moves. The creed set as large as the page allows. The name across the full footer. |
| The region | The drawing is the region's own network. The lakes are the holes the roads leave, and are named. The palette is local: blackwater (the St. Johns), bone (the limestone), the lagoon's summer glow, and ember. The footer says so. |
| Desert sci-fi epic | Evoked, not quoted: vast dark ground, ember and bone, slow rings from the root, the bone mode's sand and ink, the creed's three carved lines, Roman numerals. No names, art or text from any film or book. |
| Ancient roots and mathematics | The Roots section. Dates and statements were kept to what is well established: Nazca, the Via Appia (312 BC), the Silk Road, Newton (1687), Euler (1736), Wardrop (1952), Dijkstra (1959), the BPR curve (1964), Murray (1926). |
| Artificial intelligence | Quiet. The Tools section opens with three habits: preview before editing, wait for a yes, show where a number came from. The cover is a computation the visitor can question, not a claim. |
| Karpathy's humility | First-person, plain copy. "None of them are mine. I use them every day." The cover is explained right under itself, with what it is not. A whole section of limits. |
| Elevated experience | The first load: the sentence resolves, a seed lights at downtown Orlando, and the region grows out of it in about ten seconds. |

## New copy to check

I added no facts about the work. New sentences fall in three groups:

- **Tone only.** Cover lede and About, in the first person, same facts.
- **About the drawing.** "About 10,100 miles of road" and "153 minutes to the farthest road" are measured
  from `data/cover.js` by `js/network.js`, at speeds I assumed (65, 40, 30, 25 mph by road class).
  `tools/test_network.mjs` fails if the page and the data disagree. The page says these are assumptions.
- **History and mathematics** in the Roots section. Please read these once.

The Limits section and the creed quote the sheets. The layer checks that each quoted line is still on the page.

## Accessibility and performance

- Contrast: all 963 text elements pass WCAG AA in both modes (computed in the browser, tool mimics excluded).
- Keyboard: every control on the cover is a button. The click and hover on the drawing are extras;
  the "Grow from" buttons do the same job.
- Reduced motion: the finished drawing appears at once, no lights, no rings, figures drawn.
- No new libraries. The cover no longer loads MapLibre on first paint (it loads only for the Downtown view).
- Checked in headless Chrome at 1440 x 900, 1280 x 720, 1920 x 1080, 1024 x 768, 820 x 1180 and 375 x 812,
  in both modes: no console errors, no failed requests, no sideways scroll.

## What I did not get to

- **The generator end to end.** `tools/build.py page` could not be run here (no `_work/content`).
  The layer is tested only against the saved page.
- **Other browsers.** Only headless Chrome was used. Safari and Firefox were not opened.
  The page uses `color-mix()`, `backdrop-filter` and the `translate` and `scale` properties.
- **A real phone.** Phone width was emulated. Frame rate on a slow phone was not measured;
  building the graph takes one task of roughly 80 to 140 ms on this desktop.
- **A screen reader pass.** Roles, labels and focus order were checked by script, not by ear.
- **The joins are a rebuild.** `data/cover.js` holds merged, simplified lines, so `js/network.js` rejoins
  roads where they cross or where a line stops on another, and lets freeways pass over. About 0.02% of the road
  length stays unreached, and a junction can be missed or invented here and there.
  Exact joins need the model's node numbers, which `tools/cover.py` would have to export.
- **Touch has no hover.** On a phone, a tap grows the drawing from that road; the path readout needs a mouse.
- **Films and mimics** keep their own colors. They were not re-rendered.
- **Fonts** come from Google Fonts. Offline, the page falls back to Palatino and Arial.
