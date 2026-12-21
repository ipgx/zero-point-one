# NLI film (visum-mcp). Delivery note (2026-12-07)

Read this before changing anything. `BRIEF.md` is the build brief. `build/map.py` draws the map layers from the TBRPM web-map export,
`build/scenes.mjs` writes `compositions/s01-s06.html` and `sound/cues.json`, and `sound/cues.mjs` puts the cues into `index.html`.
`compositions/chrome.html` (pill, chapter bar) and `compositions/s07.html` (end card) are written by hand.
Rebuild: `python build/map.py && node build/scenes.mjs && node sound/cues.mjs`, then `check --json`, then the render (commands in `package.json`).

## What was built

| | File | Length |
|---|---|---|
| Film | `renders/nli-film.mp4` (1920x1080, not committed) | 68 s |
| Web copy | `../../assets/films/nli.mp4`, poster `nli.jpg` (10.5 s), record `nli.json` | 68 s, 1280x720 |

Scenes: s01 loader and ask (0-12), s02 style (12-20), s03 filter and list (20-28), s04 validate (28-36), s05 preview, apply, undo (36-48),
s06 confirm and run (48-60), s07 end card (60-68).

## Creative calls

1. **The screen is a mimic.** A Visum 2025 window with the "TDM - Assistant" panel docked on its right, both built in HTML for the film (the spec asks
   for this). The map inside is the real TBRPM network from the web-map export: links, nodes, zones, lanes, zone 509 and its name.
2. **The reference's grammar.** Loader on ink, the pill opening as a window, one chapter per feature with a two-line headline over a white veil,
   the pill and the chapter bar, cursor clicks, the lime end card. Same kit, same type, same 120 BPM grid.
3. **One conversation.** The chat log runs through the whole film and is laid out once; every scene picks it up where the last one left it.
4. **One link for the edit.** Link 12941 (nodes 5607-5625, 2 lanes each way in the model) is previewed at 3 lanes, applied, then undone.
5. **Results are example values.** Volumes, labels, v/c classes, "1,240 of 26,948", the list's v/c column, R² 0.900, %RMSE 40.0% and the
   scatter, and the congestion map are made up (seeded at build time). "Example values" sits at the foot of the frame whenever one is on screen.
   Real: tool names and arguments, 142 tools in 15 modules, 988 test cases, TBRPM v10.1.1, 2,906 zones, 26,948 links, zone and link numbers,
   lanes, the confirmation behavior.
6. **Sound is effects only.** 55 cues on one lane, placed by `sound/cues.mjs`. The riser and the big impact are used once: the PM congestion
   map at 56.5 s. No music bed, as in the reference (a bed needs the owner's sign-in).
7. **Never an empty frame.** The loader's dot and the end card's badge are on the first frame of their scenes (the reference waits 0.2 s).

## What was measured

- **`check --json` (last run, on the final files): passes.** Lint 0 errors and 15 warnings; runtime, motion and audio clean; contrast 98 of 98
  samples pass; layout 0 errors and 0 info; craft 17 warnings (7 `text_below_floor`, 10 `line_unread`), all in the table below.
- **Rendered film:** 68.000 s, 2,040 frames, 1920x1080, 30 fps, H.264 High with AAC 48 kHz stereo, 10.5 MB (10.2 MB after the checker pass below). The render log has no font or
  network fetch.
- **Sound** (`audio --json` on the film and on the web copy, same result): integrated -14.6 LUFS, short-term maximum -10.4 LUFS, true peak
  -2.5 dBTP, no clipping. The loudest moment is 56.559 s, the impact on the congestion map. `node sound/cues.mjs --check`: mix peak -2.5 dBFS.
- **Web copy:** 68.000 s, 1280x720, 30 fps, H.264 High + AAC stereo, moov before mdat (faststart), 3.9 MB. Made with the site's recipe from
  the film-reference brief except `-crf 20` instead of 24: at 24 the panel text smeared during the log's scrolls (3.1 MB); at 20 it stays clean.
  After the checker pass: 3.8 MB.
- **Poster:** frame at 10.5 s (headline, TAZ 509 tag, the first answer), 1280x720 JPEG.
- **Frames:** one every 2 s from the final web copy, 0 to 66 s (34 frames, `_work/tmp/film-nli/sheets4/`), all looked at; plus snapshots of
  every scene while building. Frame 0 is the loader's dot on ink; 60.0 s is the end card's badge.

## What was only looked at, and what nobody checked

- Every judgement about timing comes from still frames and the timeline numbers. Nothing was watched in motion.
- The sound was measured, not heard.
- Playback inside the site's page and on a phone.

## Weakest shot, and what I would change with more time

**s05 opens already zoomed to link 12941**, before the request is typed. It is a cut between chapters, as in the reference, but the map
moves before anyone asks. With more time: open s05 on the s04 view and zoom to the link when the preview lands.

Also weak, smaller:
- The panel's own small type (tool arguments, the key hints, the Visum menus) is 18-24 px: true to the tool, below the 28 px reading floor.
- The typed request shows in the composer for about 1 s; the same words then stay in the user's bubble.
- The chart's axis labels (15 px) cannot be read on a phone; the R² and %RMSE above them can.
- The s03-s04 filter is not carried into s05-s06; each of those chapters opens on its own map view.
- The run in s06 lasts 2.5 s and its status line ("Running procedure sequence: highway assignment") is written for the film; a real
  assignment takes far longer and the job is polled with `job_status`.

## Warnings kept on purpose

| Warning | Where | Why it stays |
|---|---|---|
| `text_below_floor` | Visum menus and dock, panel hints and tool arguments (18-24 px), pill (24 px), chart axis (15 px) | Texture of the real tools; the read is carried by the headline, the bubbles and the answers. |
| `line_unread` | the composer's typed text (0.8-1.1 s) | It is sent at once and stays readable in the bubble that follows. |
| `line_unread` | "Working in Visum..." (0.4-0.6 s) | A status line that flips as the tools run. |
| `duplicate_audio_track` (15) | one SFX lane | Deliberate overlaps: typing under a click, a click and a pop, the riser's tail under the impact. |

## Still open

- The site's page does not link the film yet: the main session adds it (`assets/films/nli.json` is the record it reads).
- Music bed (needs the sign-in).

## Checker pass (2026-12-07, key check-film-nli)

Looked at one frame a second of the web copy (0.5 to 67.5 s), denser samples at the cuts, and the master's first frames of each scene.
Three faults found and fixed in `build/scenes.mjs`, then re-rendered (`renders/nli-film.mp4`, 68.000 s, 10.2 MB) and the web copy,
poster (10.5 s) and record rebuilt with the same commands. The old render and web copy are in `_work/Delte_This/film-nli-render-4/`.

1. **Headline flash at every chapter start (s02-s06).** The rise tweens had `immediateRender: false`, so for the first 6 frames the full
   headline showed, then vanished at 0.2 s and rose. Now the lines sit under their masks from frame 0 (`rise()` renders its start state).
2. **Half-cut lines at the top of the chat log.** The log stuck to the bottom by the exact pixel, so its top edge often sliced a bubble,
   a tool card or a line of text in the resting picture. `snapTop()` now scrolls on to the next gap between items, or to a line break
   inside an answer. Lines are still cut while a 6-frame scroll is moving, as in any chat.
3. **Example values not marked in s05.** s05 opens with s04's made-up R² and %RMSE (and "1,240 of 26,948") still in the log, but had no
   "Example values" tag. The tag now holds through the s04 cut and fades when that answer scrolls out (43.3 s).

Re-measured: `check --json` passes (lint 0 errors, 15 `duplicate_audio_track` warnings; runtime, layout, motion, audio clean; contrast
95 of 95; craft the same 17 warnings). Web copy 68.000 s, 1280x720, H.264 High + AAC stereo, faststart, 3.8 MB; sound -14.6 LUFS,
true peak -2.5 dBTP, no clipping (volumedetect max -2.5 dB). Looked at and kept: the composer placeholder ends at "what" (the real
textarea clips its wrapped placeholder to one row, at a word break); the quick view's "Tampa Intl Airpo..." ellipsis (true to Visum).
