# ImpactLens film: spec (numbers). Storyline and sources: BRIEF.md

```text
GOAL:    a county engineer or commissioner ends thinking "the whole study on one page I can read in five minutes",
         and knows it is a concept shown with illustrative data
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps. Web copy 1280 x 720 in assets/films/impactlens.mp4
TIME:    52 s = 1,560 frames; 120 BPM, 15 frames a beat, 60 a bar; scenes start on bar lines: s01 0, s02 8, s03 16, s04 24, s05 44
LOOK:    ground #F7F6F2 (flat); ink #18202B; ink-2 #4A5361; labels #5F6875; footnote #6A7280; hairline rgba(24,32,43,.14)
         accent #6B4A9E (the deck's ImpactLens purple): headline line 2, one focal item per shot, the loader and end-card ground
         fill #CBBDE3: the active chapter pill (ink text on it); tints #ECE6F4 (LOS B and C), #CBBDE3 (D), #9C84C4 (bars 2-3)
         display: Inter 700, 96 px, tracking -0.035em, line-height 1.02, two lines at most, at x 96, y 170
         sub-line Inter 500 30 px ink-2 at y 404; chips Inter 600 28 px (chrome 24 px); card section labels Inter 600 26 px caps
         numbers Inter 700 tabular; nothing that is read under 24 px
         medium: the report as paper. Cards #FDFCFA, 2 px #DCD9D1 edge, radius 16 px, shadow 0 16px 40px rgba(24,32,43,.12);
         after the drop: radius 10 px and a contact shadow 0 8px 18px rgba(24,32,43,.18). No grain, no vignette, no glow.
         Inter is a local file (assets/fonts/inter-var.woff2, variable wght 100-900) so nothing is fetched at render.
OBJECTS: the study stack (white pages with grey lines and grey tables, nothing readable); the segment card; the Synchro
         results table; the report card (deck anatomy: header, 5 px purple rule, bars, five LOS tiles, "Download report");
         the sheet (the card after the drop, with a "PDF" tag); the cursor (REF arrow, 56 px); the badge (purple rounded
         square, a lens over three bars)
MOTION:  enter-pop: scale 0.86 -> 1, y 24 -> 0, opacity 0 -> 1, back.out(1.6), 14 frames; rows 9 frames apart
         headline: each line rises through its mask, yPercent 110 -> 0, power4.out, 16 frames, line 2 four frames later; then still
         exit: opacity -> 0 and y -> -20, power2.in, 8 frames, done 2 frames before the cut
         count-ups 1.0 s power2.out, land with scale 1.06 -> 1 in 6 frames; bars scaleX 0 -> 1, 0.7 s power3.out, 3 frames apart
         folds and carries: 0.6-0.7 s power3.inOut; cursor power2.inOut 16 frames, click = scale 0.9 for 3 frames, the button
         reacts on the same frame; loader ease cubic-bezier(0.6, 0, 0, 1) as REF
SHOTS:   BRIEF.md storyline table
BANNED:  a dark ground (the loader and end card use the brand purple); glow, particles; gradients; glass cards; serif or italic;
         mono caps labels; "01 / 02" labels; three cards in a row; the logo docked in a corner; text moving while read;
         a real study, road, county, agency, price or dollar figure; "launch", "now available", "trusted by"; any claim that
         ImpactLens exists or is in use
QA:      a frame every 2 s from the render: no cut or overlapping text, no empty frame, no half-built interface by accident;
         "Illustrative data" visible 3.4-44 s; every number equals the page mimic's data; headline windows >= 0.5 s + 0.3 s a word;
         sound present, true peak <= -1 dBTP, riser + big impact once (the drop, 30.3 s); length 52.0 s
```
