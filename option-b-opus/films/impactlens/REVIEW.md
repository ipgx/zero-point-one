# ImpactLens film: review (delivery note)

Render: `renders/impactlens-film.mp4`, 52.0 s, 1920x1080, 30 fps, 1,560 frames (not committed).
Web copy: `assets/films/impactlens.mp4` (1280x720), poster `assets/films/impactlens.jpg` (the frame at 31.0 s), record `assets/films/impactlens.json`.
Storyline, facts and sources: BRIEF.md. Numbers: SPEC.md.

## Creative calls
- Same grammar as the ShareFlow AI film (`_work/results/briefs/film-reference.md`): 2 s bars at 120 BPM, two-line headlines that rise
  through masks with the accent on line 2, enter-pop for cards and chips, words exit 2 frames before each cut, plates hard-cut,
  the REF cursor and click, a context pill and a chapter bar, effects-only sound, an end card where the name lands letter by letter.
- The loader and the end card use the deck's ImpactLens purple (#6B4A9E) as their ground.
- ImpactLens is not built, so every screen is HTML drawn from the deck mock-up's anatomy with the page mimic's values
  (`js/mock-impactlens.js`). "Illustrative data" is in the pill from 3.4 s to the 44 s cut and on the end card from 47.4 s,
  "(illustrative)" follows every study name, and "Report layout is illustrative" sits under the report 24.2-44 s. The pill and the
  footnote stay to the cut (only the chapter bar exits at 43.4 s) because the sheets and their numbers are on screen until then.
- Prop share shows "$X": the brief gives no dollar values and the policy bans dollar figures.
- Each card is a plate: it is on screen from the cut with its header, and its rows build after. Only words exit. The first render
  had frames at 8, 16, 24 and 44 s with only the chrome on screen; this fixed them.
- s04 is one 20 s composition (Report, Readers, Same format) because one sheet carries through all three beats.
- "Same format, every study" (39-44 s): Study B, then C, slide in and land on top of Study A, each 24 px down and right, at the
  same 0.88 scale. The sheets are opaque and their text starts 39 px inside the edge, so what peeks out of the lower sheets is
  blank paper: every word on screen is whole. (The first delivery fanned B and C out from behind A at 0.8 scale, which left cut
  words such as "Executive su" and "Downloa" on screen; the checker pass replaced it.)
- No music: the music route needs a HeyGen sign-in and downloads, which this job does not allow. Effects only (the REF's files), 35 cues
  from `sound/cues.json` through `sound/cues.mjs`.
- Storylines not built: B "Before and after" and C "A number lands" (see BRIEF.md).

## Measured
- `node hf.mjs check --json`: 0 errors, 9 warnings (kept, see below). The offline guard refused nothing in check, snapshot, render or
  audio; Inter loads from `assets/fonts/inter-var.woff2`.
- Render log: 1,560 frames, no offline-guard lines, no fetches.
- Sound (`renders/film-audio.json`, and ffmpeg ebur128 and volumedetect on the web copy): -13.3 LUFS integrated, sample peak and
  true peak -2.5 dBFS, mean -20.3 dB, 0 clipped samples. 52 onsets, all on cue times: the first at 0.93 s, the drop at 30.3 s,
  Study B at 40.0 s, Study C at 41.5 s, the last at 47.4 s.
- Web copy (ffprobe): H.264 High, yuv420p, 1280x720, 30 fps; AAC LC 48 kHz stereo; 52.000 s; 1,314,692 bytes (limit 14 MB);
  moov before mdat (faststart). Poster 1280x720 (the frame at 31.0 s).
- Commands for the web copy and poster (film-reference.md section 5):
  `ffmpeg -i renders/impactlens-film.mp4 -vf scale=1280:720:flags=lanczos -c:v libx264 -preset slow -crf 24 -maxrate 1200k -bufsize 2400k
  -pix_fmt yuv420p -profile:v high -c:a aac -b:a 96k -ac 2 -movflags +faststart assets/films/impactlens.mp4` and
  `ffmpeg -ss 31.0 -i renders/impactlens-film.mp4 -frames:v 1 -vf scale=1280:720:flags=lanczos -q:v 3 assets/films/impactlens.jpg`.
- Page record: `tools/page_tools.py` reads it (`film("impactlens")`); the caption gets "52 s, with sound" and the ImpactLens lede
  names "the animation and the film".

## Looked at, not measured
- A frame every 2 s of the render (0 to 50 s, 26 frames), the last frame, and 7.0, 28.9 and 31.0 s; the `snapshot --review` sheets
  (scene beats, the four cuts at -0.2 to +0.2 s, phone width); two frames of the web copy at full size (18.5 s, 42 s) for compression.
- No cut-off text. No empty frames. Part-built states appear only where the build is the point (26 s report assembling, 46 s
  letters landing). Each scene's card is on screen from its cut with only its header (8.0, 16.0, 24.0 s) and fills within 1.2 s.
- Checker pass: one frame a second from the web copy before and after the second render (52 frames each, sheets of six); exact
  frames at 0, 8, 16, 24, 28.7, 29.0 and 29.3 s on the first web copy (those scenes did not change); exact frames at 43.3, 43.7,
  43.97 and 44.0 s and the poster on the new one. Fixed: "Illustrative data" was off screen 43.4-44.0 s while numbers were on screen
  (the pill now stays to the cut), and the cut words on the Study B and C back sheets (the stack now deals them on top).

## Not checked
- The sound was measured, not heard.
- Not played on a phone or inside the page. The page (`index.html`) is not this project's file and was not rebuilt here; the film
  block prints on the next `python tools/build.py page`.
- The HyperFrames desktop app (Studio preview) was not opened: the render points to a download, and this job allows none.

## Weakest shot
- 29-44 s, the sheet after the drop: at 0.88 scale its small type (tile captions, prop-share label) is about 21 px, under the
  24 px SPEC floor. Study B is fully readable for only about 0.9 s (40.0-40.9 s) before C lands on it.
- At phone width (360 px) the card labels and the chrome cannot be read; the headlines can.

## Warnings kept on purpose
- duplicate_audio_track x5: effects overlap on one Studio lane (click, riser, impact and pop at the drop; click, impact and pop on the
  end card), as in the REF. The render mixes them all; the mix peaks at -2.5 dBFS.
- text_below_floor x4 (checker floor 28 px; SPEC floor 24 px for text that is read): the chrome at 24 px (pill, chapter bar,
  footnote, the REF's size), the 24 px captions under the LOS tiles and the prop-share label, and the sheet text after the drop at
  0.88 scale (Study A, B and C alike).
- `cues.mjs --check` "peaks within 2 frames" at 30.33 s: the riser is cut on the one big impact on purpose.
- Info only: text_occluded on Study A and B once the next sheet lands on top of them (intended: only their blank edges show);
  container_overflow and text_box_overflow on the s01 masked headlines while the loader covers them.
