# NLI film: brief (one page)

Film of the natural language interface for PTV Visum (visum-mcp, chat panel "TDM - Assistant"), made like the ShareFlow AI film:
same reference and recipe (`_work/results/briefs/film-reference.md`), same acts (opening loader, one chapter per feature, end card),
same kit (`assets/kit.css`: Inter, ground #F5F7F6, ink #0B1F17, accent #0E8F5B, lime #C8F36A), same headline, cursor, chrome and sound rules.
Facts only from `_work/results/briefs/nli.md` (below: NLI §n) and the site's checked copy `_work/content/nli.json`.

GOAL     a planner sees what it is like to ask Visum for something in plain English and watch Visum do it, safely.
OUTPUT   HyperFrames, 1920x1080, 30 fps, 68 s = 2,040 frames, 120 BPM grid: every scene starts on a 2 s bar line.
LOOK     the frame is the planner's screen: a Visum 2025 window (left, x 0-1236) with the chat panel docked on its right (x 1236-1920),
         as the real panel docks (NLI §1). Both are built in HTML for the film. The map inside Visum is drawn from the real TBRPM
         network export (links, nodes, zones, connectors). Headline over a white veil, top left; chapter bar bottom left.
BANNED   ShareFlow's list (glow, particles, glass, serif, mono caps labels, "01/02" labels, three cards in a row, docked logo,
         text moving while read), plus: any model result printed as real (site policy: held back), the scenario label, any
         employer or client name, an arrow glyph the bundled font lacks.

## Storyline (seconds)
| Scene | Time | Chapter | Headline (line 2 accent) | What happens |
|---|---|---|---|---|
| s01 | 0-12 | Ask | Ask in plain / English. | Loader on ink: lime badge with the panel's circle mark, "visum-mcp" rises, the pill opens onto Visum + the empty panel. The cursor clicks the real "Try asking" chip "Zoom to Tampa International Airport". Find zones, Zoom to zone tick; the map zooms from the region to the airport and marks TAZ 509; tag; answer. |
| s02 | 12-20 | Style | Style the map / on request. | Typed: "Color links by volume and label them" Style links by attribute, Set labels, Set legend. Links turn into the five volume classes, labels and the legend appear. Example values. |
| s03 | 20-28 | Filter | Filter it. / List it. | Typed: "List links over capacity in the PM peak" Set filter (VCAP_PM > 1), Open list. Other links go grey; a Links list opens sorted by v/c; the cursor picks row 1 and the link is marked. Example values. |
| s04 | 28-36 | Validate | Check it / against counts. | Typed: "How close is the model to the counts?" Count validation summary, Viz count vs volume. A scatter page opens over the map with R² and %RMSE. Example values. |
| s05 | 36-48 | Edit | Preview it. / Undo it. | Typed: "Set link 12941 to 3 lanes, preview first" Bulk edit previews (nothing changed), "Apply it." widens the link, "Undo that." puts it back. |
| s06 | 48-60 | Confirm | Asks before / it runs. | Typed: "Rerun the highway assignment" Run model stage stops: "Confirmation required. Nothing was executed." "Yes, run it." runs it, Job status, Show link congestion: the PM congestion map. Riser and impact once, here. Example values. |
| s07 | 60-68 | | end card | Cursor clicks the badge, lime floods, "visum-mcp" lands letter by letter, "Natural language interface for PTV Visum", chips 142 tools · 15 modules · 988 test cases, then "Parag Gupta, PTP, RSP1" (`about.json`). |

Chapter bar: Ask 3.4 s, Style 12, Filter 20, Validate 28, Edit 36, Confirm 48; chrome leaves at 59.4 before the end card.
Timing of every turn, tool tick and scroll is computed in `build/scenes.mjs` (TURNS); sound cues come from the same run.

## Facts used, with sources
- 142 tools in 15 modules; server v0.5.0; 988 offline argument test cases: NLI §1, nli.json facts (README lines 4, 64-84, 128).
- PTV Visum 2025 through the COM API; panel "TDM - Assistant" docked right; its look, empty state, "Try asking" chips, tool cards
  (sentence-case names, mono key=value arguments, spinner then green tick), composer placeholder and hint "Edits stay in memory until you
  save in Visum": NLI §1, §3 (VM/chat/ui.html, panel.py).
- Model: TBRPM v10.1.1, live size 2,906 zones and 26,948 links: NLI §1 (calls.jsonl row 1). The map geometry, link 12941 (nodes 5607-5625, type 25) with its nodes
  and lanes (2 each way), zone 509 "Tampa Intl Airport Main Terminal" and zones 510, 511, 528: the TBRPM web-map export in
  VM/exports/webmaps (read by `build/map.py`).
- Tool names and arguments: find_zones, zoom_to_zone, style_links_by_attribute, set_labels, set_legend, set_filter, open_list,
  count_validation_summary, viz_count_vs_volume, bulk_edit (dry_run first), undo_last_edit, run_model_stage (confirm), job_status,
  show_link_congestion: NLI §4, VM/docs/TOOL_CATALOG.md and the tool schemas in VM/visum_impl.py and VM/vtools.
- "CONFIRMATION REQUIRED - Nothing was executed." and what it overwrites: calls.jsonl row 347 (NLI §4 scene 6).
- Volume legend breaks 2,200 / 4,700 / 9,000 / 18,000 (already on the site, figure 03) and the congestion classes: NLI §3.
- Example values (made up, marked on screen): link volumes and labels, v/c colours, "1,240 of 26,948", the list's v/c column,
  the count-fit figures (R² 0.900, %RMSE 40.0%, scatter points), the run's outcome. The assistant's answer lines are written in the panel's style; they are not quotes.

**Run.** Set `HYPERFRAMES_CLI` to the path of `hyperframes/bin/hyperframes.mjs` (a local install or the npx cache), then `npm run check` or `npm run render`. `npm run build` also needs `TBRPM_SHAPEFILES`, the shapefiles folder of the TBRPM web-map export; `build/map.json` and `assets/map/` hold its last output.
