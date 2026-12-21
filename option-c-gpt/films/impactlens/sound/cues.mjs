// Writes the sound-effects <audio> block in index.html from sound/cues.json.
// Run from the project folder: node sound/cues.mjs   (add --check to sum the mix with ffmpeg and report its peak)
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const cfg = JSON.parse(readFileSync('sound/cues.json', 'utf8'));
const { fps, nudgeFrames, lane, scenes, files, types, filmEnd } = cfg;
const frame = 1 / fps, nudge = nudgeFrames * frame;
const r3 = (x) => Math.round(x * 1000) / 1000;
const BEGIN = /^([ \t]*)<!-- SFX:BEGIN[^\n]*-->[ \t]*$/m, END = /^[ \t]*<!-- SFX:END -->[ \t]*$/m;

const count = {};
const clips = cfg.cues.map((c, i) => {
  const type = types[c.sfx];
  if (!type) throw new Error(`cue ${i}: unknown sfx type "${c.sfx}"`);
  if (!(c.scene in scenes)) throw new Error(`cue ${i}: unknown scene "${c.scene}"`);
  const k = (count[c.sfx] = (count[c.sfx] ?? -1) + 1);
  const fileKey = c.take ?? type.takes[k % type.takes.length];
  const f = files[fileKey];
  if (!f) throw new Error(`cue ${i}: unknown file "${fileKey}"`);
  const hit = scenes[c.scene] + c.t + nudge; // global time the peak must land on
  let mediaStart = f.mediaStart ?? 0, start, dur;
  if (c.from != null) {
    // tail mode: clip runs from scene+from and ends on its peak at the hit
    start = scenes[c.scene] + c.from;
    dur = hit - start;
    mediaStart = f.peak - dur;
  } else {
    start = hit - (f.peak - mediaStart);
    dur = c.until != null ? c.until - c.t : f.end - mediaStart;
  }
  if (mediaStart < 0) { start -= mediaStart; dur += mediaStart; mediaStart = 0; }
  if (start < 0) { mediaStart -= start; dur += start; start = 0; }
  dur = Math.min(dur, filmEnd - start);
  const gain = r3((c.gain ?? type.gain) * types.vary[k % types.vary.length]);
  const fadeIn = c.fadeIn ?? type.fadeIn ?? f.fadeIn, fadeOut = c.fadeOut ?? type.fadeOut ?? f.fadeOut;
  return { i, c, f, fileKey, hit, start: r3(start), dur: r3(dur), mediaStart: r3(mediaStart), gain, fadeIn, fadeOut };
});

// Byte-identical output for identical input: fixed attribute order, fixed rounding, no clock or randomness.
const tag = (x) => {
  const id = `sfx-${String(x.i + 1).padStart(3, '0')}`;
  let a = `<audio id="${id}" class="clip" src="${x.f.src}" data-start="${x.start}" data-duration="${x.dur}" data-track-index="${lane}" data-volume="${x.gain}"`;
  if (x.mediaStart > 0) a += ` data-media-start="${x.mediaStart}"`;
  if (x.fadeIn) a += ` data-fade-in="${x.fadeIn}"`;
  if (x.fadeOut) a += ` data-fade-out="${x.fadeOut}"`;
  return `${a}></audio>`;
};

const html = readFileSync('index.html', 'utf8');
const b = BEGIN.exec(html), e = END.exec(html);
if (!b || !e || e.index < b.index) throw new Error('SFX markers not found (or END before BEGIN) in index.html');
const indent = b[1], afterBegin = b.index + b[0].length;
const block = '\n' + clips.map((x) => indent + tag(x)).join('\n') + '\n';
const out = html.slice(0, afterBegin) + block + html.slice(e.index);
if (out !== html) writeFileSync('index.html', out);
// self-check: everything outside the block is untouched
console.assert(out.slice(0, afterBegin) === html.slice(0, afterBegin) && out.endsWith(html.slice(e.index)), 'outside text changed');

console.log(`${clips.length} cues ${out === html ? '(index.html already up to date)' : 'written to index.html'}`);
console.log('peak@     start    file               gain   why');
for (const x of clips) console.log(`${x.hit.toFixed(3).padStart(7)}  ${String(x.start).padStart(7)}  ${x.fileKey.padEnd(17)}  ${x.gain.toFixed(3)}  ${x.c.why}`);
const byHit = [...clips].sort((p, q) => p.hit - q.hit);
for (let j = 1; j < byHit.length; j++)
  if (byHit[j].hit - byHit[j - 1].hit < 2 * frame + 1e-9)
    console.warn(`WARN peaks within 2 frames at ${byHit[j - 1].hit.toFixed(3)}s: ${byHit[j - 1].fileKey} (${byHit[j - 1].c.why}) + ${byHit[j].fileKey} (${byHit[j].c.why})`);

if (process.argv.includes('--check')) {
  // Sum every clip (linear fades) into one stereo buffer and report the loudest sample: catches overlaps that clip.
  const SR = 48000, mix = new Float32Array(Math.ceil(filmEnd * SR) * 2), pcm = {};
  for (const x of clips) {
    const s = (pcm[x.f.src] ??= new Float32Array(new Uint8Array(execFileSync('ffmpeg', ['-v', 'error', '-i', x.f.src, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 })).buffer));
    const n = Math.round(x.dur * SR), o = Math.round(x.start * SR), m = Math.round(x.mediaStart * SR);
    const fi = (x.fadeIn ?? 0) * SR, fo = (x.fadeOut ?? 0) * SR;
    for (let k = 0; k < n && (m + k) * 2 + 1 < s.length; k++) {
      const g = x.gain * Math.min(1, fi ? k / fi : 1, fo ? (n - k) / fo : 1);
      mix[(o + k) * 2] += s[(m + k) * 2] * g; mix[(o + k) * 2 + 1] += s[(m + k) * 2 + 1] * g;
    }
  }
  let peak = 0, at = 0;
  for (let k = 0; k < mix.length; k++) if (Math.abs(mix[k]) > peak) { peak = Math.abs(mix[k]); at = k / 2 / SR; }
  console.log(`mix sample peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS at ${at.toFixed(3)}s ${peak >= 1 ? 'CLIPS' : '(no clipping)'}`);
}
