# Option B: the desert monument ("Geoglyph")

## Concept

Central Florida's road network carved into sand, the way the Nazca lines were cut into a desert floor: a figure you only read from above.
On load, a real shortest-path search (Dijkstra) runs from downtown Orlando across the regional model's 25,976 road links, and each road is
cut into the sand at the moment the search reaches it: the network grows outward like roots, with glowing tips. Then the day heats up and
the 266 county segments over capacity glow like embers. The visuals are monumental (wide, light lettering; a low sun; stone tablets), and
the words stay plain and first person, with a caption that says how the drawing is made and where it falls short.

## How to run

```
cd option-b-opus
python -m http.server 4182
```
Open http://localhost:4182/ (portfolio) and http://localhost:4182/map.html (studies map). No build step and no new libraries.

## What changed

| File | Change |
|---|---|
| `js/geoglyph.js` | **New.** The opening. Decodes `data/cover.js`, builds a graph from the CFRPM v7 chains, runs Dijkstra from downtown Orlando, paints a data texture (groove, arrival time, heat), and lights it with one WebGL2 fragment shader: relief from a slow-moving low sun, wind ripples, grain, ember tips at the frontier, heat haze over hot roads. It also places the study sites, lakes and springs as SVG marks. 2D canvas fallback without WebGL2; finished and still under reduced motion; Pause and Carve again controls; stops when off screen. |
| `css/monument.css` | **New.** The whole visual system for `index.html`: day and night palettes, three type voices, the hero, sheets, tablets, footer, motion, responsive rules. It is scoped to `html.index`, so `map.html` is not affected by it. |
| `index.html` | Head (fonts, styles, favicon), bar (Euler mark, Ideas link, Day/Night switch), new hero, new "Seven ideas" section, tone edits to the hero, About and footer. Script `js/cover.js` → `js/geoglyph.js`. |
| `tools/monument.py` | **New.** Applies every `index.html` change above as exact, checked replacements on the page `build.py` writes. Running it on the original page gives the current `index.html` byte for byte (checked). |
| `map.html`, `css/map.css`, `js/map.js` | The studies map now uses the same desert-at-night look: a warm palette in `map.js` (colour constants only), tokens and type in `map.css`, fonts and the Euler mark in `map.html`. Its behaviour is unchanged. |
| `assets/favicon-monument.svg` | **New.** The Königsberg graph as the favicon. |
| `shot-desktop.png`, `shot-phone.png` | The first screen at 1440 × 900 and 375 × 812 (2x), after the carving finishes. |
| `Delte_This/` | Copies of `index.html`, `map.html`, `map.css` and `map.js` from before the redesign, kept for comparison. Nothing was deleted. |

**Generator vs. hand edit:** `index.html` was changed by a script, not by editing `tools/page*.py`. This copy has no `_work/content/`, so `build.py page` can't run here. In the full repository, run `python tools/build.py page && python tools/monument.py` (the script stops if it has already been applied). `map.html` was edited by hand, because it is not generated. `js/cover.js` and `css/cover.css` are still in place but `index.html` no longer loads them.

## How the prompt shows up

- **Biomorphic.** The shortest-path tree grows from one seed the way roots or mycelium spread. Its tips glow as they advance, and the over-capacity segments "breathe" (a slow pulse). The stone slab in Formats changes shape organically, and the study discs are pressed like seals.
- **Pristine, god-like.** You look straight down on the whole region. The name is set in very light, very wide capitals (Lexend Zetta 200) at monumental size. There are few elements, lots of sand, and a sun that drifts about 18° over two minutes. The motion is slow (1.1 to 2.6 s eases, no bounce).
- **The region, real data.** It uses the CFRPM v7 2025 base network (`data/cover.js`), 3,204 county v/c segments and the 26 study sites. The lakes (Apopka, Harris, Jesup, Monroe, Tohopekaliga, East Toho, Kissimmee, George) show up as voids in the network and are labelled in italic, as maps set water. Springs (Wekiwa, Blue, Silver) get a ring glyph. The I-4 diagonal is the spine of the drawing. The first idea tablet notes that Central Florida's ridges are old dunes and beaches.
- **Desert epic (original, no Dune material).** The palette is sand, spice and ember. A low raking sun and heat haze sit over the hot roads. Wide capitals evoke the vastness, and a basalt slab stands in Formats. Night mode is the same desert after dark, with the grooves glowing like embers.
- **Ancient roots and mathematics.** The section "Seven ideas" is a set of stone tablets, each with a line diagram drawn in on arrival:
  1. Nazca lines
  2. Euler's seven bridges (1736), with the true degrees 5-3-3-3
  3. Newton and the gravity model, with the formula
  4. Wardrop's equilibrium (1952)
  5. Dijkstra (1959), which is the search that draws the hero
  6. AI as an instrument
  7. What a model can't tell you

  Other ancient touches: Roman numerals on sheets and method steps, the Königsberg graph as the logo, and survey tick rules under the headings.
- **AI as a quiet instrument.** Tablet VI uses only facts from the Visum sheet: 142 tools, preview and undo, and confirmation before deletes, runs and saves. The tool sheets are unchanged, and their mocks keep their own interface look.
- **Karpathy humility.** The voice is first person in the hero and About ("Below is the work as it stands, with its numbers and their limits"). The hero caption says exactly what the drawing is and isn't: road length rather than travel time, v/c measured differently by each county, lake positions placed by hand. The last tablet is "What a model can't tell you".
- **Elevated experience.** The first few seconds are one moment: the name is cut from left to right, the origin pings, the region grows out of the sand over 9 s, the heat rises, and the lakes are named. Below the hero, the sections are calm and readable.

## Accuracy notes

- **Facts kept as they were.** Every project, study, tool, film, figure and the About facts are kept, and no numbers were changed.
- **Tone edits.** These are the only copy changes:
  - hero lede, now in first person
  - first sentence of the About bio, now "I'm a Senior Transportation Planner/Modeler at …"
  - the footer's figure/ground note, now day/night, plus the fonts and the hero's data credit
  - new copy: the hero caption and the seven tablets. They are general explanations, and they reuse only numbers already on the page or in `data/cover.js`: 25,976 links, 3,204 segments, 266 over 1.0, 10,094 road miles.
- **History used.** All of these are widely documented:
  - Euler's Königsberg problem (1736): four land masses, all of odd degree.
  - Newton's *Principia* (1687).
  - Wardrop's first principle (1952).
  - Dijkstra's algorithm (published 1959).
  - Nazca lines, made by clearing the dark surface stones, roughly 2,000 years old.
  - The trip-distribution form `T_ij = P_i · A_j F_ij / Σ_k A_k F_ik`.
- **The search.** Junctions are vertices that chains share. A dead end within 25 m of another road's segment is joined to it, which gives 3,329 snaps; a few of these may join roads that cross on overpasses. 31,680 of 31,757 vertices are reached. The other 77 are timed by straight-line distance × 1.3. The code checks itself on load: every edge between reached vertices satisfies the shortest-path condition.

## Checked

- Rendered in headless Chrome (WebGL2 through SwiftShader) at 1440, 1280, 820 and 375 px wide, in day and night.
- No console errors on `index.html` after a full scroll, nor on `map.html` after keys, views and layers.
- No horizontal overflow at 375 px.
- An automated text-contrast pass found no text below WCAG AA, in either mode.
- Reduced motion shows the finished, still drawing, with no controls and static tablets.
- With WebGL turned off, the 2D fallback draws.
- Pause, Play and Carve again work. A mode switch or resize while paused keeps the paused moment.

## Not done / known gaps

- **The 3D downtown view.** The cover's MapLibre plan-to-isometric flight over downtown Orlando is gone from `index.html`. Its data (roads, v/c, sites) is all in the new drawing; the 3D buildings view is not.
- **Lake and spring labels** are placed from their published coordinates (about ±1 km) and are not computed from water data.
- **Performance.** Frame rate wasn't measured on a real GPU, because headless testing used software GL. The shader is one full-screen pass, capped at 30 fps once the carving ends, paused off screen, and capped at 1.75x resolution (1.5x on phones). Very low-end phones may still find it heavy.
- **Browsers.** Only Chromium was tested. Safari and Firefox were not checked. The chiselled section-title reveal uses scroll-driven animations, so browsers without them simply show the titles.
- **Films.** The three films and the tool mocks were not restyled: their frames keep the previous visual style.
- **Launch config.** `.claude/launch.json` still names port 4173, as copied.
