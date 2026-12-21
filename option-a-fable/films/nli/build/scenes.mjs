// Writes the six screen scenes (compositions/s01.html ... s06.html) and sound/cues.json from one plan,
// so the chat log, the map changes, the cursor and the sound cues keep the same times.
// Run from films/nli:  node build/scenes.mjs      (map data: build/map.json, written by build/map.py)
// The end card (s07), the chrome and index.html are hand-written; the times below match them.
import { readFileSync, writeFileSync } from 'node:fs';

const M = JSON.parse(readFileSync('build/map.json', 'utf8'));
const E = M.views.edit.edit, ROWS = M.views.core.rows;
const r3 = (x) => Math.round(x * 1000) / 1000, fr = (n) => r3(n / 30);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const js = (o) => JSON.stringify(o);

// ---- the clock (BRIEF.md storyline): every scene starts on a 2 s bar line
const START = { s01: 0, s02: 12, s03: 20, s04: 28, s05: 36, s06: 48, s07: 60 };
const DUR = { s01: 12, s02: 8, s03: 8, s04: 8, s05: 12, s06: 12, s07: 8 };

// ---- the conversation. Tool names and argument names are the real schemas (VM/visum_impl.py, VM/vtools);
// answers are written in the panel's style, not quotes. Values marked "Example values" on screen are made up.
const EDIT_ARGS = { object_type: 'links', attribute: 'NUMLANES', value: 3, keys: [[E.from, E.to], [E.to, E.from]] };
const TURNS = [
  { s: 's01', t0: 5.6, chip: true, text: 'Zoom to Tampa International Airport',
    tools: [['find_zones', { name_contains: 'airport' }, 0.5], ['zoom_to_zone', { zone_no: 509 }, 1.6]],
    ans: ['Zoomed to <b>TAZ 509</b>, Tampa Intl Airport', 'Main Terminal. Nearby airport zones:', '510, 511 and 528.'] },
  { s: 's02', t0: 1.0, text: 'Color links by volume and label them',
    tools: [['style_links_by_attribute', { attribute: 'VOL_ALL', breaks: [2200, 4700, 9000, 18000] }, 0.6],
      ['set_labels', { object_type: 'links', attributes: ['VOL_ALL'] }, 0.5], ['set_legend', { show: true }, 0.45]],
    ans: ['Links are colored by daily volume and', 'labeled. The legend is top right.'] },
  { s: 's03', t0: 1.0, text: 'List links over capacity in the PM peak',
    tools: [['set_filter', { object_type: 'links', conditions: [{ attribute: 'VCAP_PM', operator: '>', value: 1 }] }, 0.6],
      ['open_list', { object_type: 'links', attributes: ['NO', 'FROMNODENO', 'TONODENO', 'VCAP_PM'], sort_by: 'VCAP_PM', descending: true }, 0.55]],
    ans: ['<b>1,240 of 26,948</b> links have PM v/c above', '1.0. The list is open, sorted by v/c.'] },
  { s: 's04', t0: 1.0, text: 'How close is the model to the counts?',
    tools: [['count_validation_summary', { group_by: 'county' }, 0.6],
      ['viz_count_vs_volume', { count_attr: 'AL_CNT', volume_attr: 'VOL_ALL', open_in_browser: true }, 0.55]],
    ans: ['Areawide R² is <b>0.90</b> and %RMSE is <b>40%</b>.', 'The scatter of volume against count is open.'] },
  { s: 's05', t0: 0.6, text: `Set link ${E.no} to 3 lanes, preview first`,
    tools: [['bulk_edit', EDIT_ARGS, 0.5]],
    ans: ['Preview: 2 link directions go from 2 to 3', 'lanes. Nothing has changed yet. Apply it?'] },
  { s: 's05', t0: 4.1, text: 'Apply it.', tools: [['bulk_edit', { ...EDIT_ARGS, dry_run: false }, 0.5]],
    ans: [`Applied. Link ${E.no} now has 3 lanes`, 'each way.'] },
  { s: 's05', t0: 6.9, text: 'Undo that.', tools: [['undo_last_edit', {}, 0.45]],
    ans: [`Undone. Link ${E.no} is back to 2 lanes.`] },
  { s: 's06', t0: 0.6, text: 'Rerun the highway assignment', tools: [['run_model_stage', { stage: 'highway_assignment' }, 0.5]],
    ans: ['<b>Confirmation required.</b> Nothing was', 'executed. This overwrites volumes,', 'matrices and output files. Run it?'] },
  { s: 's06', t0: 4.0, text: 'Yes, run it.',
    tools: [['run_model_stage', { stage: 'highway_assignment', confirm: true }, 0.4], ['job_status', { job_id: 'J1' }, 2.4],
      ['show_link_congestion', { period: 'pm' }, 0.4]],
    ans: ['Assignment finished. The PM congestion', 'map is on.'] },
];
for (const u of TURNS) {   // scene-local times of every step of a turn
  if (u.chip) { u.click = u.t0; u.bubble = r3(u.t0 + 0.15); } else {
    u.typeD = r3(Math.max(0.36, u.text.length * 0.024));   // about 40 characters a second, as the reference film types
    u.click = r3(u.t0 + u.typeD + 0.14);
    u.bubble = r3(u.click + 0.1);
  }
  u.who = r3(u.bubble + 0.25);
  let t = u.who + 0.25;
  u.T = u.tools.map(([name, args, spin]) => { const o = { name, args, start: r3(t), tick: r3(t + spin) }; t = o.tick + 0.12; return o; });
  u.ansT = r3(u.T.at(-1).tick + 0.2);
}
const turns = (sc) => TURNS.filter((u) => u.s === sc);

// ---- the chat log: fixed item heights (screen.css) give every item a place in one long scroll for the whole film
const LOG_H = 770, THINK = 14 + 36, PAD = 20;
const items = [];
{
  let y = 24;
  const add = (u, kind, t, h, gap, extra) => {
    const it = { kind, s: u.s, t: r3(START[u.s] + t), y: items.length ? y + gap : y, h, id: 'i' + (items.length + 1), ...extra };
    y = it.y + h; items.push(it);
  };
  for (const u of TURNS) {
    add(u, 'user', u.bubble, 68, 28, { text: u.text });
    add(u, 'who', u.who, 36, 22, {});
    u.T.forEach((o, k) => add(u, 'tool', o.start, 66, k ? 12 : 14, { name: o.name, args: o.args, tick: r3(START[u.s] + o.tick) }));
    add(u, 'ans', u.ansT, 40 * u.ans.length, 14, { lines: u.ans });
  }
}
// busy states, as the panel shows them: Thinking... after a send and after each tool result, Working in Visum... while a tool runs
const busy = [];
for (const u of TURNS) {
  const g = START[u.s];
  busy.push({ t: r3(g + u.bubble), st: 'thinking' });
  for (const o of u.T) busy.push({ t: r3(g + o.start), st: 'working' }, { t: r3(g + o.tick), st: 'thinking' });
  busy.push({ t: r3(g + u.ansT), st: 'ready' });
}
// the log's top edge never slices a line: scroll on to the next gap between items, or to a line break inside an answer
const snapTop = (s) => { for (const it of items) if (s > it.y && s < it.y + it.h) s = it.kind === 'ans' ? it.y + Math.ceil((s - it.y) / 40) * 40 : it.y + it.h; return s; };
const stateAt = (t) => {   // after everything at or before t
  const shown = items.filter((it) => it.t <= t + 1e-6), last = shown.at(-1);
  const bottom = last ? last.y + last.h : 0, st = busy.filter((b) => b.t <= t + 1e-6).at(-1)?.st ?? 'ready';
  return { bottom, st, scroll: snapTop(Math.max(0, bottom + (st === 'ready' ? 0 : THINK) + PAD - LOG_H)) };
};
const scrolls = [];   // the log sticks to the bottom: one short scroll each time it grows past the window
{
  let prev = 0;
  for (const t of [...new Set([...items.map((i) => i.t), ...busy.map((b) => b.t)])].sort((a, b) => a - b)) {
    const s = stateAt(t).scroll;
    if (s !== prev) { scrolls.push({ t, from: prev, to: s }); prev = s; }
  }
}
// the arguments line, as VM/chat/ui.html argsText() writes it
const argsText = (a) => Object.entries(a).map(([k, v]) => k + '=' + (typeof v === 'string' ? v : JSON.stringify(v))).join(', ');
const pretty = (n) => { n = n.replace(/_/g, ' '); return n[0].toUpperCase() + n.slice(1); };

// ---- icons from VM/chat/ui.html
const SV = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I_OK = SV('<path d="M20 6 9 17l-5-5"/>'), I_ARROW = SV('<path d="M5 12h14M12 5l7 7-7 7"/>'), I_SEND = SV('<path d="M12 19V5M5 12l7-7 7 7"/>', 2.2);
const I_CHEV = SV('<path d="m9 18 6-6-6-6"/>').replace('<svg ', '<svg class="chev" ');
const I_DOCK = SV('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/>'), I_NEW = SV('<path d="M12 5v14M5 12h14"/>');

// ---- the frame's fixed points (px in the 1920x1080 frame)
const REST = { x: 1796, y: 1012 }, SEND = { x: 1838, y: 922 };   // cursor tip: beside the composer, on the send button
const MENU = ['File', 'Edit', 'View', 'Lists', 'Filters', 'Calculate', 'Graphics', 'Network', 'Demand', 'Scripts', 'Windows', 'Help'];
const OBJS = ['Nodes', 'Links', 'Turns', 'Zones', 'Connectors', 'Main nodes', 'POIs', 'GIS objects', 'Screenlines'];
const SCALE = (km) => '1:' + Math.round((km * 1000) / ((984 * 0.0254) / 96));   // the map area at 96 dpi
const MAPX = 252, MAPY = 160;   // the map area's top-left in the frame
const FONTS = `    @font-face { font-family: "Inter"; src: url("assets/fonts/Inter-400.woff2") format("woff2"); font-weight: 400; font-style: normal; }
    @font-face { font-family: "Inter"; src: url("assets/fonts/Inter-700.woff2") format("woff2"); font-weight: 700; font-style: normal; }
    @font-face { font-family: "JetBrains Mono"; src: url("assets/fonts/JetBrainsMono-400.woff2") format("woff2"); font-weight: 400; font-style: normal; }`;

// ---- timeline writer: emits GSAP lines with scene-local times
class TL {
  constructor(sc) { this.sc = sc; this.l = []; this.h0 = new Set(); }
  set(sel, p, t) {
    // hidden from the first frame: written as an inline style instead (a zero-duration set at 0 does not render on frame 0)
    if (r3(t) === 0 && Object.keys(p).length === 1 && p.opacity === 0) { [].concat(sel).forEach((x) => this.h0.add(x.slice(1))); return; }
    this.l.push(`tl.set(${js(sel)}, ${js(p)}, ${r3(t)});`);
  }
  ft(sel, a, b, t, ir = false) { this.l.push(`tl.fromTo(${js(sel)}, ${js(a)}, ${js({ ...b, immediateRender: ir })}, ${r3(t)});`); }
  fadeIn(sel, t, n = 6) { this.set(sel, { opacity: 0 }, 0); this.ft(sel, { opacity: 0 }, { opacity: 1, duration: fr(n), ease: 'power2.out' }, t); }
  pop(sel, t) { this.set(sel, { opacity: 0 }, 0); this.ft(sel, { scale: 0.86, y: 24, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: fr(14), ease: 'back.out(1.6)' }, t); }
  swap(show, hide, t) { this.fadeIn(show, t, 4); if (hide) this.set(hide, { opacity: 0 }, t + fr(4)); }   // Visum redraws: a 4-frame dissolve
  raw(s) { this.l.push(s); }
}
function hide0(html, ids) {   // add opacity:0 to the opening tag of each id
  for (const id of ids) {
    const m = html.match(new RegExp('<[a-z]+\\b[^>]*\\bid="' + id + '"[^>]*>'));
    if (!m) throw new Error(`hide0: no element #${id}`);
    const tag = /\sstyle="/.test(m[0]) ? m[0].replace(/\sstyle="/, ' style="opacity:0;') : m[0].replace(/\s*\/?>$/, (e) => ` style="opacity:0"${e}`);
    html = html.replace(m[0], tag);
  }
  return html;
}
function cursor(T, id) {
  const sel = `#${id}-cur`; let x = 0, y = 0;
  return {
    show(t, px, py) { x = px; y = py; T.set(sel, { x, y }, 0); T.set(sel, { opacity: 0 }, 0); T.ft(sel, { opacity: 0 }, { opacity: 1, duration: fr(6), ease: 'power2.out' }, t); },
    enter(t, fx, fy, px, py, d) { T.set(sel, { x: fx, y: fy }, 0); T.set(sel, { opacity: 0 }, 0); T.ft(sel, { x: fx, y: fy, opacity: 0 }, { x: px, y: py, opacity: 1, duration: d, ease: 'power2.inOut' }, t); x = px; y = py; },
    move(t, px, py, d) { T.ft(sel, { x, y }, { x: px, y: py, duration: d, ease: 'power2.inOut' }, t); x = px; y = py; },
    press(t) {
      T.ft(sel, { scale: 1 }, { scale: 0.9, duration: fr(3), ease: 'power2.out' }, t);
      T.ft(sel, { scale: 0.9 }, { scale: 1, duration: fr(3), ease: 'power2.out' }, t + fr(3));
    },
    hide(t) { T.ft(sel, { opacity: 1 }, { opacity: 0, duration: fr(7), ease: 'power2.in' }, t); },
  };
}

// ---- the chat panel of one scene: the items it can show, their entrances, the busy states, the composer
function panel(id, sc, T, C, cues) {
  const g0 = START[sc], g1 = g0 + DUR[sc], L = (t) => r3(t - g0);
  const S0 = stateAt(g0 - 1e-3).scroll;
  const its = items.filter((it) => it.t < g1 && it.y + it.h > S0);
  const now = (it) => it.t >= g0;   // appears in this scene (else drawn in its end state)
  const html = its.map((it) => {
    const a = `class="cp-it cp-${it.kind}" id="${id}-${it.id}" style="top:${it.y}px"`;
    if (it.kind === 'user') return `<div ${a}><div class="cp-bubble">${esc(it.text)}</div></div>`;
    if (it.kind === 'who') return `<div ${a}><span class="cp-mark"></span>TDM - Assistant</div>`;
    if (it.kind === 'ans') return `<div ${a}>${it.lines.join('<br>')}</div>`;
    const done = !now(it);
    return `<div ${a}><span class="st"><span class="spin" id="${id}-${it.id}s"${done ? ' style="opacity:0"' : ''}></span>` +
      `<span class="ok" id="${id}-${it.id}k"${done ? ' style="opacity:1"' : ''}>${I_OK}</span></span>` +
      `<span class="nm">${pretty(it.name)}</span><span class="ar">${esc(argsText(it.args))}</span>${I_CHEV}</div>`;
  }).join('\n          ');

  for (const it of its.filter(now)) {
    const sel = `#${id}-${it.id}`;
    T.set(sel, { opacity: 0 }, 0);
    T.ft(sel, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: fr(8), ease: 'power2.out' }, L(it.t));
    if (it.kind === 'tool') {
      const d = r3(it.tick - it.t);
      T.ft(sel + 's', { rotation: 0 }, { rotation: Math.max(1, Math.round(d * 1.25)) * 360, duration: d, ease: 'none' }, L(it.t));
      T.set(sel + 's', { opacity: 0 }, L(it.tick));
      T.ft(sel + 'k', { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: fr(6), ease: 'back.out(2)' }, L(it.tick));
      cues.push({ scene: sc, t: L(it.tick), sfx: 'pop-soft', why: `${it.name} done` });
    }
    if (it.kind === 'ans') cues.push({ scene: sc, t: L(it.t), sfx: 'pop-soft', why: 'answer lands' });
  }
  // the busy row steps down when the assistant's name lands above it, so the two never overlap
  for (const it of items.filter((it) => it.kind === 'who' && it.t >= g0 && it.t < g1)) T.set(`#${id}-think`, { y: stateAt(it.t).bottom + 14 }, L(it.t));
  // the log makes room 6 frames before a new line lands, so the newest line is never cut by the log's bottom edge
  for (const s of scrolls.filter((s) => s.t >= g0 && s.t < g1)) T.ft(`#${id}-scroll`, { y: S0 - s.from }, { y: S0 - s.to, duration: fr(6), ease: 'power2.out' }, Math.max(0, r3(L(s.t) - fr(6))));
  // busy states: the dot, the status line and the thinking row under the last item
  T.set([`#${id}-dbz`, `#${id}-st1`, `#${id}-st2`, `#${id}-think`], { opacity: 0 }, 0);
  const bs = busy.filter((b) => b.t >= g0 && b.t < g1);
  bs.forEach((b, k) => {
    const t = L(b.t), on = b.st !== 'ready';
    T.set(`#${id}-dbz`, { opacity: on ? 1 : 0 }, t);
    T.set(`#${id}-st0`, { opacity: on ? 0 : 1 }, t);
    T.set(`#${id}-st1`, { opacity: b.st === 'thinking' ? 1 : 0 }, t);
    T.set(`#${id}-st2`, { opacity: b.st === 'working' ? 1 : 0 }, t);
    T.set(`#${id}-think`, on ? { opacity: 1, y: stateAt(b.t).bottom + 14 } : { opacity: 0 }, t);
    if (on) {
      T.set(`#${id}-tk0`, { opacity: b.st === 'thinking' ? 1 : 0 }, t);
      T.set(`#${id}-tk1`, { opacity: b.st === 'working' ? 1 : 0 }, t);
      if (bs[k - 1]?.st === 'ready' || k === 0) {   // the three dots bounce for as long as the row shows
        const end = L(bs.slice(k).find((x) => x.st === 'ready').t), n = Math.floor((end - t - 0.24) / 0.5);
        for (let i = 0; i < 3 && n > 0; i++) T.ft(`#${id}-dot${i}`, { y: 0 }, { y: -7, duration: 0.25, ease: 'sine.inOut', yoyo: true, repeat: 2 * n - 1 }, t + i * 0.12);
      }
    }
  });
  // the composer: typed text, then the cursor clicks send
  const typed = [];
  turns(sc).forEach((u, k) => {
    if (u.chip) return;
    typed.push(`<span class="cp-ty" id="${id}-ty${k}"><span id="${id}-tx${k}"></span><i></i></span>`);
    T.set(`#${id}-ty${k}`, { opacity: 0 }, 0);
    T.set(`#${id}-ty${k}`, { opacity: 1 }, u.t0);
    T.set(`#${id}-ph`, { opacity: 0 }, u.t0);
    T.raw(`type(${js(`#${id}-tx${k}`)}, ${js(u.text)}, ${u.t0}, ${u.typeD});`);
    T.set(`#${id}-ty${k}`, { opacity: 0 }, u.click);
    T.set(`#${id}-ph`, { opacity: 1 }, u.click);
    T.ft(`#${id}-send`, { scale: 1 }, { scale: 0.9, duration: fr(3), ease: 'power2.out' }, u.click);
    T.ft(`#${id}-send`, { scale: 0.9 }, { scale: 1, duration: fr(4), ease: 'back.out(2)' }, u.click + fr(3));
    C.move(r3(u.click - fr(9)), SEND.x, SEND.y, fr(9)); C.press(u.click); C.move(r3(u.click + 0.3), REST.x, REST.y, fr(12));
    cues.push({ scene: sc, t: u.t0, until: r3(u.t0 + u.typeD), sfx: 'typing', why: `typed: ${u.text}` });
    cues.push({ scene: sc, t: u.click, sfx: 'click', why: 'send' });
  });
  return `<div class="cp" id="${id}-cp" data-layout-allow-overlap>
        <div class="cp-head"><span class="cp-mark"></span><div class="cp-title">TDM - Assistant</div>
          <div class="cp-sub"><span class="nl-dots"><span class="cp-dot ok"></span><span class="cp-dot busy" id="${id}-dbz"></span></span><span class="nl-sw"><span id="${id}-st0">2906 zones &middot; Ready</span><span id="${id}-st1">2906 zones &middot; Thinking...</span><span id="${id}-st2">2906 zones &middot; Working in Visum...</span></span></div>
          <div class="cp-icons">${I_DOCK}${I_NEW}</div></div>
        <div class="cp-log" data-layout-allow-overflow>${sc === 's01' ? EMPTY(id) : ''}<div class="cp-scroll" id="${id}-scroll" style="top:${-S0}px">
          ${html}
          <div class="cp-think" id="${id}-think"><span class="dots"><i id="${id}-dot0"></i><i id="${id}-dot1"></i><i id="${id}-dot2"></i></span><span class="tx" id="${id}-tk0">Thinking...</span><span class="tx" id="${id}-tk1">Working in Visum...</span></div>
        </div></div>
        <div class="cp-foot"><div class="cp-comp"><span class="cp-ph" id="${id}-ph">Ask about the model, or tell Visum what</span>${typed.join('')}<span class="cp-send" id="${id}-send">${I_SEND}</span></div>
          <div class="cp-hint"><div><span><kbd>Enter</kbd> to send</span><span><kbd>Shift</kbd> + <kbd>Enter</kbd> for a new line</span></div><div>Edits stay in memory until you save in Visum</div></div></div>
      </div>`;
}
const CHIPS = ['What model and scenario are loaded?', 'Summarize daily VMT and delay by county', 'Show a PM peak congestion map',
  'Top 10 most congested links in the PM peak', 'Zoom to Tampa International Airport'];
const CHIP_TOP = (k) => 350 + 80 * k;   // log-relative; the log starts at frame y 106
const EMPTY = (id) => `<div class="cp-empty" id="${id}-empty"><span class="cp-mark"></span><h2>Ask about your model</h2>
          <p>I work on the model that is open in Visum right now: I can read data, run analyses, and change what the map shows.</p>
          <div class="lab">Try asking</div>
          ${CHIPS.map((c, k) => `<div class="cp-chip" id="${id}-chip${k}" style="top:${CHIP_TOP(k)}px"><span>${c}</span>${I_ARROW}</div>`).join('\n          ')}</div>`;

// ---- the Visum window of one scene
const qvBlock = (id, title, rows) => `<div id="${id}"><div class="vw-hd">Quick view (${title})</div>${rows.map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
function visum(o) {
  return `<div class="vw" id="${o.id}-vw" data-layout-allow-overlap>
        <div class="vw-title" data-layout-ignore><i class="ic"></i>PTV Visum 2025 - TBRPM v10.1.1 - [Network editor]<span class="win"><i></i><i class="mx"></i><i class="x"></i></span></div>
        <div class="vw-menu" data-layout-ignore>${MENU.map((m) => `<span>${m}</span>`).join('')}</div>
        <div class="vw-tools" data-layout-ignore><i></i><i></i><i></i><i></i><i class="g"></i><i></i><i></i><i></i><span class="box">Select filter...</span><span class="box">Network editor</span></div>
        <div class="vw-dock" data-layout-ignore><div class="vw-hd">Network</div><div class="vw-objs">${OBJS.map((x) => `<div>${x}</div>`).join('')}</div>
          <div class="vw-qv">${o.qv || ''}</div></div>
        <div class="vw-ed"><div class="vw-edtools" data-layout-ignore><i></i><i></i><i></i><i></i><i></i><i></i><span class="box">Select GPar...</span></div>
          <div class="vw-map" data-layout-allow-overflow data-layout-allow-occlusion>
            ${o.map}
          </div>
          <div class="vw-tabs" data-layout-ignore><span class="on">Network editor</span>${o.tabs || ''}</div></div>
        <div class="vw-status" data-layout-ignore>${o.status}</div>
        ${o.windows || ''}
      </div>`;
}
const layer = (id, name, src) => `<img id="${id}-${name}" src="assets/map/${src}.svg" alt="" />`;
const listWin = (id, on) => `<div class="vw-list" id="${id}-list" data-layout-allow-occlusion data-layout-ignore style="left:270px;top:640px;width:500px">
          <div class="vw-hd"><span>List (Links)</span><span>&times;</span></div>
          <div id="${id}-rowsel" style="position:absolute;left:1px;top:71px;width:496px;height:36px;background:#cce4f7;opacity:${on ? 1 : 0}"></div>
          <table style="position:relative"><thead><tr><th>No</th><th>FromNodeNo</th><th>ToNodeNo</th><th>VCAP_PM</th></tr></thead><tbody>${ROWS.map((r) => `<tr><td>${r.no}</td><td>${r.from}</td><td>${r.to}</td><td>${r.vc.toFixed(2)}</td></tr>`).join('')}</tbody></table>
        </div>`;
const ROW1 = { x: 330, y: 722 };   // cursor tip on the list's first row
const markPath = (id, d, op) => `<svg class="nl-ov" id="${id}-mark" viewBox="0 0 984 852"${op === 0 ? ' style="opacity:0"' : ''}><path d="${d}" fill="none" stroke="#ffd400" stroke-opacity="0.6" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const qvLink1 = (id, style = '') => qvBlock(`${id}-qvl`, 'Links', [['No', ROWS[0].no], ['FromNodeNo', ROWS[0].from], ['ToNodeNo', ROWS[0].to], ['VCAP_PM', ROWS[0].vc.toFixed(2)]]).replace('<div id=', `<div${style} id=`);
const qvZone = (id) => qvBlock(`${id}-qvz`, 'Zones', [['No', '509'], ['Name', 'Tampa Intl Airport Main Terminal']]);

// ---- film layer pieces
const veil = (id) => `<div class="nl-veil" id="${id}-veil" data-layout-allow-occlusion></div>`;
const headline = (id, a, b) => `<h1 class="sf-hl" id="${id}-hl"><span class="ln"><span id="${id}-l1">${a}</span></span><span class="ln"><span id="${id}-l2" class="acc">${b}</span></span></h1>`;
const EXAMPLE = (id) => `<div class="nl-ex" id="${id}-ex">Example values</div>`;
function rise(T, id, t) {   // the reference's headline: each line rises through its mask, line 2 four frames later
  // immediateRender: the lines sit below their masks from frame 0 (without it the full headline flashed for 6 frames before rising)
  T.ft(`#${id}-l1`, { yPercent: 110 }, { yPercent: 0, duration: fr(16), ease: 'power4.out' }, t, true);
  T.ft(`#${id}-l2`, { yPercent: 110 }, { yPercent: 0, duration: fr(16), ease: 'power4.out' }, t + fr(4), true);
}
const exit = (T, sels, t) => T.ft(sels, { opacity: 1, y: 0 }, { opacity: 0, y: -20, duration: fr(7), ease: 'power2.in' }, t);

function sceneFile(id, desc, css, body, T) {
  const lines = T.l;
  body = hide0(body, T.h0);
  return `<!-- ${id} ${desc} Generated by build/scenes.mjs: change it there. -->
<template>
  <link rel="stylesheet" href="assets/kit.css" />
  <link rel="stylesheet" href="assets/screen.css" />
  <style>
${FONTS}
    #root { position: absolute; inset: 0; }
    #${id}-scr, #${id}-ui { position: absolute; inset: 0; }
${css}
  </style>
  <div id="root" data-composition-id="${id}" data-width="1920" data-height="1080">
    <div class="sf" id="${id}-stage">
${body}
    </div>
  </div>
  <script>
    (function () {
      const tl = gsap.timeline({ paused: true });
      const F = 1 / 30;
      const type = (sel, text, t, d) => { const el = document.querySelector(sel), pr = { p: 0 };
        tl.fromTo(pr, { p: 0 }, { p: 1, duration: d, ease: "none", onUpdate: () => { el.textContent = text.slice(0, Math.round(pr.p * text.length)); } }, t); };
      ${lines.join('\n      ')}
      window.__timelines = window.__timelines || {};
      window.__timelines["${id}"] = tl;
    })();
  </script>
</template>
`;
}
// the screen (Visum + panel) on track 0, the film layer (veil, headline, tags, cursor) on track 1
const screenBody = (id, sc, vw, cp, ui) => `      <div id="${id}-scr" class="clip" data-start="0" data-duration="${DUR[sc]}" data-track-index="0">
      ${vw}
      ${cp}
      </div>
      <div id="${id}-ui" class="clip" data-start="0" data-duration="${DUR[sc]}" data-track-index="1">
        ${ui.join('\n        ')}
        <div class="sf-cursor nl-cur" id="${id}-cur" data-layout-allow-occlusion></div>
      </div>`;

const cues = [];
const out = {};

// ================= s01 Ask: loader, the empty panel, a chip click, the map zooms from the region to the airport
{
  const id = 's01', sc = 's01', T = new TL(sc), C = cursor(T, id), u = turns(sc)[0];
  const [find, zoom] = u.T, W = M.wide.viewBox, A = M.views.air;
  const cp = panel(id, sc, T, C, cues);
  const map = [
    `<svg id="${id}-wide" viewBox="${W.join(' ')}" xmlns="http://www.w3.org/2000/svg"><path d="${M.wide.zones_d}" fill="#fbfbfa" stroke="#c9c9c9" stroke-width="0.9" vector-effect="non-scaling-stroke"/><path d="${M.wide.links_d}" fill="none" stroke="#00c000" stroke-width="1.3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`,
    layer(id, 'bg', 'air-bg'), layer(id, 'base', 'air-base'),
    `<svg class="nl-ov" id="${id}-z509" viewBox="0 0 984 852"><path d="${A.z509.d}" fill="#ffd400" fill-opacity="0.32" stroke="#c99700" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  ].join('\n            ');
  const status = `<span style="left:12px">Ready</span><span id="${id}-sc0" style="left:1110px">${SCALE(26)}</span><span id="${id}-sc1" style="left:1110px">${SCALE(A.km)}</span>`;
  const vw = visum({ id, map, status, qv: qvZone(id).replace('<div id=', '<div style="opacity:0" id=') });
  const word = 'visum-mcp'.split('').map((c, k) => `<span id="${id}-k${k}">${c}</span>`).join('');
  const loader = `<div id="${id}-loader" class="clip" data-start="0" data-duration="3.8" data-track-index="2" data-layout-ignore>
        <svg id="${id}-screen" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg">
          <defs><mask id="${id}-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080">
            <rect x="0" y="0" width="1920" height="1080" fill="#fff" /><rect id="${id}-hole" x="960" y="540" width="0" height="0" rx="24" fill="#000" /></mask></defs>
          <rect x="0" y="0" width="1920" height="1080" fill="#0B1F17" mask="url(#${id}-mask)" />
          <rect id="${id}-line" x="908" y="488" width="104" height="104" rx="24" fill="none" stroke="#C8F36A" stroke-width="3" opacity="0" />
        </svg>
        <div id="${id}-lock"><div id="${id}-row">
          <div class="sf-badge" id="${id}-badge"><div id="${id}-glyph"><svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" fill="#0B1F17"/><circle cx="16" cy="16" r="2.9" fill="none" stroke="#C8F36A" stroke-width="1.4"/></svg></div></div>
          <div id="${id}-word">${word}</div>
        </div></div>
      </div>`;
  const ui = [veil(id), headline(id, 'Ask in plain', 'English.'),
    `<div id="${id}-stats"><div class="sf-chip" id="${id}-c1"><b>142</b> tools</div><div class="sf-chip" id="${id}-c2"><b>15</b> modules</div></div>`,
    `<div class="sf-tag" id="${id}-tag" style="left:600px;top:792px">TAZ 509 &middot; Tampa Intl Airport Main Terminal</div>`];
  const css = `    #${id}-wide { position: absolute; left: 0; top: 0; width: 984px; height: 852px; }
    #${id}-lock { position: absolute; inset: 0; clip-path: inset(488px 908px 488px 908px round 24px); }
    #${id}-row { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; }
    #${id}-badge { left: 908px; top: 488px; }
    #${id}-glyph { position: absolute; inset: 0; }
    #${id}-word { position: absolute; left: 1052px; top: 488px; width: 440px; height: 104px; text-align: center; white-space: nowrap;
      font: 700 68px/104px Inter, sans-serif; letter-spacing: -.03em; color: #F5F7F6; }
    #${id}-word span { display: inline-block; }
    #${id}-screen { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; }
    #${id}-stats { position: absolute; left: 96px; top: 470px; display: flex; gap: 12px; }
    #${id}-stats .sf-chip { height: 60px; font-size: 28px; font-weight: 400; padding: 0 22px; }
    #${id}-stats b { font-weight: 700; }`;
  // the loader, as the reference film's s01 (REF/compositions/s01.html), with this tool's mark and name
  T.raw(`const E = (() => { const B = (a, b, t) => 3*a*(1-t)*(1-t)*t + 3*b*(1-t)*t*t + t*t*t; return p => { let lo = 0, hi = 1, t = p; for (let i = 0; i < 24; i++) { t = (lo + hi) / 2; if (B(.6, 0, t) < p) lo = t; else hi = t; } return B(0, 1, t); }; })();
      const clip = (x, w) => "inset(488px " + (1920 - x - w) + "px 488px " + x + "px round 24px)";
      tl.fromTo("#${id}-badge", { scale: 0.08 }, { scale: 1, duration: 0.8, ease: E }, 0);   // a dot on frame 0, never an empty frame
      tl.fromTo("#${id}-glyph", { yPercent: 100, rotation: 70, opacity: 0 }, { yPercent: 0, rotation: 0, opacity: 1, duration: 0.65, ease: E }, 0.25);
      tl.fromTo("#${id}-line", { opacity: 0 }, { opacity: 1, duration: 4 * F, ease: "power1.out" }, 0.9);
      tl.fromTo("#${id}-line", { attr: { x: 908, width: 104 } }, { attr: { x: 648, width: 624 }, duration: 0.8, ease: E }, 0.9);
      tl.fromTo("#${id}-lock", { clipPath: clip(908, 104) }, { clipPath: clip(648, 624), duration: 0.8, ease: E }, 0.9);
      tl.fromTo("#${id}-row", { x: 0 }, { x: -260, duration: 0.8, ease: E }, 0.9);
      for (let i = 0; i < 9; i++) tl.fromTo("#${id}-k" + i, { yPercent: 100 + i * 40 }, { yPercent: 0, duration: 0.58, ease: E }, 0.9 + i * 0.02);
      tl.fromTo("#${id}-line", { attr: { x: 648, width: 624 } }, { attr: { x: 700, width: 520 }, duration: 0.3, ease: E, immediateRender: false }, 1.7);
      tl.fromTo("#${id}-lock", { clipPath: clip(648, 624) }, { clipPath: clip(700, 520), duration: 0.3, ease: E, immediateRender: false }, 1.7);
      tl.fromTo("#${id}-row", { x: -260 }, { x: -312, duration: 0.3, ease: E, immediateRender: false }, 1.7);
      tl.fromTo("#${id}-badge", { opacity: 1 }, { opacity: 0, duration: 0.18, ease: "power1.in", immediateRender: false }, 1.7);
      tl.set("#${id}-hole", { attr: { x: 700, y: 488, width: 520, height: 104 } }, 2);
      tl.to("#${id}-hole", { attr: { x: -24, y: -24, width: 1968, height: 1128 }, duration: 1.8, ease: E }, 2);
      tl.to("#${id}-line", { attr: { x: -24, y: -24, width: 1968, height: 1128 }, duration: 1.8, ease: E }, 2);
      tl.fromTo("#${id}-lock", { opacity: 1 }, { opacity: 0, duration: 0.9, ease: E }, 2);
      tl.fromTo("#${id}-word", { color: "#F5F7F6" }, { color: "#0B1F17", duration: 0.2, ease: "power1.out", immediateRender: false }, 2);
      tl.fromTo("#${id}-veil", { opacity: 0 }, { opacity: 1, duration: 1.6, ease: E }, 2.2);
      tl.fromTo("#${id}-l1", { yPercent: 110 }, { yPercent: 0, duration: 1.6, ease: E }, 2.2);
      tl.fromTo("#${id}-l2", { yPercent: 110 }, { yPercent: 0, duration: 1.6, ease: E }, 2.3);`);
  cues.push({ scene: sc, t: 0.9, sfx: 'pop-soft', why: 'badge lands' }, { scene: sc, t: 2.0, sfx: 'whoosh', why: 'the pill opens as a window onto Visum' });
  T.pop(`#${id}-c1`, 4.2); T.pop(`#${id}-c2`, 4.5);
  cues.push({ scene: sc, t: 4.2, sfx: 'pop', why: 'chip 142 tools' }, { scene: sc, t: 4.5, sfx: 'pop', why: 'chip 15 modules' });
  // the cursor clicks the real "Try asking" chip; the panel sends its text
  const chipY = 106 + CHIP_TOP(4) + 30;
  C.enter(4.95, 1990, 1130, 1540, chipY, 0.6); C.press(u.click); C.move(r3(u.click + 0.4), REST.x, REST.y, fr(14));
  cues.push({ scene: sc, t: u.click, sfx: 'click', why: 'chip "Zoom to Tampa International Airport"' });
  T.ft(`#${id}-chip4`, { backgroundColor: '#ffffff' }, { backgroundColor: '#f4f4f5', duration: fr(3), ease: 'none' }, u.click);
  T.ft(`#${id}-empty`, { opacity: 1 }, { opacity: 0, duration: fr(6), ease: 'power2.in' }, r3(u.click + 0.08));
  // zoom_to_zone: the map zooms from the region to zone 509 (the wide drawing shares the airport view's pixels), then Visum redraws
  const z0 = r3(zoom.start + 0.15), z1 = r3(zoom.tick - 0.05);
  T.raw(`const wide = document.getElementById("${id}-wide"), zm = { p: 0 };
      const vb = (p) => { const w = ${W[2]} * Math.pow(${984 / W[2]}, p), h = w * 852 / 984; return (492 - w / 2).toFixed(2) + " " + (426 - h / 2).toFixed(2) + " " + w.toFixed(2) + " " + h.toFixed(2); };
      tl.fromTo(zm, { p: 0 }, { p: 1, duration: ${r3(z1 - z0)}, ease: "power2.inOut", onUpdate: () => wide.setAttribute("viewBox", vb(zm.p)) }, ${z0});`);
  T.set([`#${id}-bg`, `#${id}-base`, `#${id}-z509`, `#${id}-sc1`], { opacity: 0 }, 0);
  T.set([`#${id}-bg`, `#${id}-base`, `#${id}-sc1`], { opacity: 1 }, zoom.tick);
  T.set([`#${id}-wide`, `#${id}-sc0`], { opacity: 0 }, zoom.tick);
  T.ft(`#${id}-z509`, { opacity: 0 }, { opacity: 1, duration: fr(6), ease: 'power2.out' }, r3(zoom.tick + 0.1));
  T.ft(`#${id}-qvz`, { opacity: 0 }, { opacity: 1, duration: fr(4), ease: 'none' }, r3(zoom.tick + 0.1));
  T.pop(`#${id}-tag`, r3(zoom.tick + 0.35));
  cues.push({ scene: sc, t: r3(zoom.tick + 0.35), sfx: 'pop', why: 'TAZ 509 tag' });
  exit(T, [`#${id}-hl`, `#${id}-stats`, `#${id}-tag`], 11.7); C.hide(11.7);
  out[id] = sceneFile(id, 'Ask: the loader opens onto Visum and the empty panel; a chip click zooms the map to the airport zone.', css,
    screenBody(id, sc, vw, cp, ui) + '\n      ' + loader, T);
}

// ================= s02 Style: volume classes, labels, legend
{
  const id = 's02', sc = 's02', T = new TL(sc), C = cursor(T, id), u = turns(sc)[0], [sty, lab, leg] = u.T;
  C.show(0.4, REST.x, REST.y);
  const cp = panel(id, sc, T, C, cues);
  const map = [layer(id, 'bg', 'core-bg'), layer(id, 'base', 'core-base'), layer(id, 'vol', 'core-vol'), layer(id, 'lab', 'core-vol-labels'),
    layer(id, 'leg', 'core-vol-legend')].join('\n            ');
  const vw = visum({ id, map, qv: qvZone(id), status: `<span style="left:12px">Ready</span><span style="left:1110px">${SCALE(7.2)}</span>` });
  rise(T, id, 0.2);
  T.swap(`#${id}-vol`, `#${id}-base`, sty.tick); T.fadeIn(`#${id}-ex`, sty.tick);
  T.fadeIn(`#${id}-lab`, lab.tick, 5); T.pop(`#${id}-leg`, leg.tick);
  cues.push({ scene: sc, t: sty.tick, sfx: 'whoosh-short', why: 'links restyle by volume' });
  exit(T, [`#${id}-hl`], 7.7); C.hide(7.7);
  out[id] = sceneFile(id, 'Style: links colored by daily volume, labeled, with a legend (example values).',
    `    #${id}-leg { transform-origin: 1100px 200px; }`, screenBody(id, sc, vw, cp, [veil(id), headline(id, 'Style the map', 'on request.'), EXAMPLE(id)]), T);
}

// ================= s03 Filter: links over capacity, a sorted list, a row click marks the link
{
  const id = 's03', sc = 's03', T = new TL(sc), C = cursor(T, id), u = turns(sc)[0], [fil, lst] = u.T;
  C.show(0.4, REST.x, REST.y);
  const cp = panel(id, sc, T, C, cues);
  const map = [layer(id, 'bg', 'core-bg'), layer(id, 'vol', 'core-vol'), layer(id, 'lab', 'core-vol-labels'), layer(id, 'fil', 'core-filter'),
    layer(id, 'leg', 'core-vol-legend'), markPath(id, ROWS[0].d, 0)].join('\n            ');
  const vw = visum({ id, map, qv: qvZone(id) + qvLink1(id, ' style="opacity:0"'), tabs: `<span id="${id}-tab">List (Links)</span>`,
    status: `<span style="left:12px">Ready</span><span style="left:1110px">${SCALE(7.2)}</span>`, windows: listWin(id, false) });
  rise(T, id, 0.2);
  T.swap(`#${id}-fil`, null, fil.tick); T.set([`#${id}-vol`, `#${id}-lab`], { opacity: 0 }, fil.tick + fr(4));
  T.set(`#${id}-list`, { opacity: 0 }, 0);
  T.ft(`#${id}-list`, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: fr(8), ease: 'power2.out' }, lst.tick);
  T.fadeIn(`#${id}-tab`, lst.tick, 4);
  cues.push({ scene: sc, t: lst.tick, sfx: 'whoosh-short', why: 'list window opens' });
  // the planner clicks the top row: Visum marks that link and the quick view shows it
  const click = 5.6;
  C.move(r3(click - 0.45), ROW1.x, ROW1.y, 0.45); C.press(click); C.move(r3(click + 0.5), REST.x, REST.y, fr(16));
  T.set(`#${id}-rowsel`, { opacity: 1 }, click);
  T.ft(`#${id}-mark`, { opacity: 0 }, { opacity: 1, duration: fr(5), ease: 'power2.out' }, click);
  T.set(`#${id}-qvz`, { opacity: 0 }, click); T.set(`#${id}-qvl`, { opacity: 1 }, click);
  cues.push({ scene: sc, t: click, sfx: 'click', why: 'list row 1' });
  exit(T, [`#${id}-hl`], 7.7); C.hide(7.7);
  out[id] = sceneFile(id, 'Filter: PM v/c above 1 filtered, a Links list sorted by v/c; a row click marks its link (example values).',
    `    #${id}-list { transform-origin: 270px 640px; }`, screenBody(id, sc, vw, cp, [veil(id), headline(id, 'Filter it.', 'List it.'), EXAMPLE(id)]), T);
}

// ================= s04 Validate: count validation and the scatter page
{
  const id = 's04', sc = 's04', T = new TL(sc), C = cursor(T, id), u = turns(sc)[0], [, viz] = u.T;
  C.show(0.4, REST.x, REST.y);
  const cp = panel(id, sc, T, C, cues);
  const map = [layer(id, 'bg', 'core-bg'), layer(id, 'fil', 'core-filter'), layer(id, 'leg', 'core-vol-legend'), markPath(id, ROWS[0].d)].join('\n            ');
  // the scatter: made-up points (seeded, fixed at build time), drawn like the page viz_count_vs_volume writes
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const CW = 598, CH = 232, PL = 54, PB = 34, MAXV = 80000, sx = (v) => PL + (v / MAXV) * (CW - PL - 24), sy = (v) => CH - PB - (v / MAXV) * (CH - PB - 8);
  const COLS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100'];
  const pts = [];
  for (let k = 0; k < 150; k++) {
    const c = Math.min(MAXV * 0.92, 1500 * Math.exp(rnd() * 3.6)), v = Math.min(MAXV * 0.97, c * Math.exp(0.2 * gauss()));
    pts.push(`<circle cx="${sx(c).toFixed(1)}" cy="${sy(v).toFixed(1)}" r="4" fill="${COLS[k % 4]}" fill-opacity="0.75"/>`);
  }
  const grid = [0, 20000, 40000, 60000, 80000].map((v) => `<line x1="${PL}" x2="${CW - 24}" y1="${sy(v)}" y2="${sy(v)}" stroke="#e8e7e2"/>` +
    `<text x="${PL - 8}" y="${sy(v) + 5}" text-anchor="end">${v ? v / 1000 + 'k' : 0}</text><text x="${sx(v)}" y="${CH - PB + 20}" text-anchor="middle">${v ? v / 1000 + 'k' : 0}</text>`).join('');
  const band = `<polygon points="${sx(0)},${sy(0)} ${sx(MAXV / 1.2)},${sy(MAXV)} ${sx(MAXV)},${sy(MAXV)} ${sx(MAXV)},${sy(MAXV * 0.8)}" fill="rgba(42,120,214,.10)"/>`;
  const chart = `<svg id="${id}-chart" viewBox="0 0 ${CW} ${CH}" width="${CW}" height="${CH}" style="position:absolute;left:14px;top:84px">
              <defs><clipPath id="${id}-cl"><rect id="${id}-clr" x="0" y="0" width="0" height="${CH}"/></clipPath></defs>
              ${grid}${band}<line x1="${sx(0)}" y1="${sy(0)}" x2="${sx(MAXV)}" y2="${sy(MAXV)}" stroke="#86857f" stroke-dasharray="5 4"/>
              <g clip-path="url(#${id}-cl)">${pts.join('')}</g></svg>`;
  const scatter = `<div class="nl-win" id="${id}-sc" data-layout-allow-occlusion style="left:560px;top:556px;width:656px;height:396px">
          <div class="bar">Traffic counts vs model volumes</div>
          <div class="card" style="left:14px;top:50px;width:626px;height:332px">
            <div class="nl-kpi" id="${id}-k1" style="left:20px;top:16px"><div class="v">0.900</div><div class="l">R&sup2;</div></div>
            <div class="nl-kpi" id="${id}-k2" style="left:170px;top:16px"><div class="v">40.0%</div><div class="l">%RMSE</div></div>
            ${chart}
          </div>
        </div>`;
  const vw = visum({ id, map, qv: qvLink1(id), tabs: `<span>List (Links)</span>`, windows: listWin(id, true) + '\n        ' + scatter,
    status: `<span style="left:12px">Ready</span><span style="left:1110px">${SCALE(7.2)}</span>` });
  rise(T, id, 0.2);
  T.set(`#${id}-sc`, { opacity: 0 }, 0);
  T.ft(`#${id}-sc`, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: fr(8), ease: 'power2.out' }, viz.tick);
  T.ft(`#${id}-clr`, { attr: { width: 0 } }, { attr: { width: CW }, duration: 0.7, ease: 'power2.out' }, r3(viz.tick + 0.15));
  T.pop(`#${id}-k1`, r3(viz.tick + 0.5)); T.pop(`#${id}-k2`, r3(viz.tick + 0.65));
  cues.push({ scene: sc, t: viz.tick, sfx: 'whoosh-short', why: 'scatter page opens' },
    { scene: sc, t: r3(viz.tick + 0.5), sfx: 'pop', why: 'R2 lands' }, { scene: sc, t: r3(viz.tick + 0.65), sfx: 'pop', why: '%RMSE lands' });
  exit(T, [`#${id}-hl`], 7.7); C.hide(7.7);   // "Example values" holds through the cut: s05 opens with this answer still in the log
  out[id] = sceneFile(id, 'Validate:count validation summary and the count-vs-volume scatter page (example values).',
    `    #${id}-sc { transform-origin: 888px 754px; }
    #${id}-chart text { font: 400 15px Inter, sans-serif; fill: #52514e; }`,
    screenBody(id, sc, vw, cp, [veil(id), headline(id, 'Check it', 'against counts.'), EXAMPLE(id)]), T);
}

// ================= s05 Edit: preview, apply, undo on one real link (lanes are the model's; the only example values are s04's, still in the log)
{
  const id = 's05', sc = 's05', T = new TL(sc), C = cursor(T, id), [u1, u2, u3] = turns(sc);
  C.show(0.4, REST.x, REST.y);
  const cp = panel(id, sc, T, C, cues);
  const [c2, c3] = [E.lane_colors[1], E.lane_colors[2]], [w2, w3] = [E.lane_width[1], E.lane_width[2]];
  const lk = (k, color, w, extra = '') => `<path id="${id}-${k}" d="${E.d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"${extra}/>`;
  const map = [layer(id, 'bg', 'edit-bg'), layer(id, 'lanes', 'edit-lanes'), layer(id, 'leg', 'edit-lanes-legend'),
    `<svg class="nl-ov" viewBox="0 0 984 852"><path id="${id}-mk" d="${E.d}" fill="none" stroke="#ffd400" stroke-opacity="0.6" stroke-width="16" stroke-linecap="round"/>` +
    lk('ln2', c2, w2) + lk('ln3', c3, w3) + lk('pv', c3, w3, ' stroke-dasharray="10 7"') + '</svg>'].join('\n            ');
  const nl = (v) => `<span id="${id}-n${v}">${v}</span>`;
  const qv = qvBlock(`${id}-qv`, 'Links', [['No', E.no], ['FromNodeNo', E.from], ['ToNodeNo', E.to], ['NumLanes', `<span class="nl-sw" style="width:40px;display:inline-block;vertical-align:top;height:30px">${nl(2)}${nl(3)}</span>`]]);
  const vw = visum({ id, map, qv, status: `<span style="left:12px">Ready</span><span style="left:1110px">${SCALE(2.4)}</span>` });
  const tx = MAPX + Math.round(Math.min(E.a[0], E.b[0])) - 40, ty = MAPY + Math.round(Math.max(E.a[1], E.b[1])) + 34;
  const tags = [['tp', `Link ${E.no} &middot; preview: <em>3</em> lanes`], ['t3', `Link ${E.no} &middot; <em>3</em> lanes`], ['t2', `Link ${E.no} &middot; <em>2</em> lanes`]]
    .map(([k, h]) => `<div class="sf-tag" id="${id}-${k}" style="left:${tx}px;top:${ty}px">${h}</div>`);
  rise(T, id, 0.2);
  const pv = u1.T[0].tick, ap = u2.T[0].tick, un = u3.T[0].tick;
  T.set([`#${id}-mk`, `#${id}-pv`, `#${id}-ln3`, `#${id}-qv`, `#${id}-n3`], { opacity: 0 }, 0);
  // preview: the link is marked and the proposed 3 lanes show dashed; nothing changes in the model
  T.ft(`#${id}-mk`, { opacity: 0 }, { opacity: 1, duration: fr(5), ease: 'power2.out' }, pv);
  T.set(`#${id}-pv`, { opacity: 1 }, pv); T.fadeIn(`#${id}-qv`, pv, 4); T.pop(`#${id}-tp`, pv);
  // apply: the link is drawn with 3 lanes; undo: back to 2
  T.set(`#${id}-pv`, { opacity: 0 }, ap); T.set(`#${id}-ln3`, { opacity: 1 }, ap); T.set(`#${id}-ln2`, { opacity: 0 }, ap);
  T.set(`#${id}-n2`, { opacity: 0 }, ap); T.set(`#${id}-n3`, { opacity: 1 }, ap);
  T.set(`#${id}-tp`, { opacity: 0 }, ap); T.pop(`#${id}-t3`, ap);
  T.set(`#${id}-ln3`, { opacity: 0 }, un); T.set(`#${id}-ln2`, { opacity: 1 }, un);
  T.set(`#${id}-n3`, { opacity: 0 }, un); T.set(`#${id}-n2`, { opacity: 1 }, un);
  T.set(`#${id}-t3`, { opacity: 0 }, un); T.pop(`#${id}-t2`, un);
  cues.push({ scene: sc, t: r3(pv + 0.04), sfx: 'pop', why: 'preview tag' }, { scene: sc, t: r3(ap + 0.04), sfx: 'pop', why: 'link gets 3 lanes' },
    { scene: sc, t: r3(un + 0.04), sfx: 'pop', why: 'link back to 2 lanes' });
  // the log still shows s04's made-up R² and %RMSE: "Example values" stays until that answer scrolls out of view
  const fit = items.find((it) => it.s === 's04' && it.kind === 'ans'), out04 = scrolls.find((s) => s.to >= fit.y + fit.h);
  console.assert(out04 && out04.t > START[sc] && out04.t < START[sc] + DUR[sc], 's05: the s04 answer should leave the log inside s05');
  T.ft(`#${id}-ex`, { opacity: 1 }, { opacity: 0, duration: fr(6), ease: 'power2.in' }, r3(out04.t - START[sc] - fr(6)));
  exit(T, [`#${id}-hl`, `#${id}-t2`], 11.7); C.hide(11.7);
  out[id] = sceneFile(id, `Edit: bulk_edit previews 3 lanes on link ${E.no}, applies it, then undo_last_edit puts it back.`, '',
    screenBody(id, sc, vw, cp, [veil(id), headline(id, 'Preview it.', 'Undo it.'), ...tags, EXAMPLE(id)]), T);
}

// ================= s06 Confirm: the run stops for a yes, runs, and the PM congestion map comes on (example values)
{
  const id = 's06', sc = 's06', T = new TL(sc), C = cursor(T, id), [, u2] = turns(sc), [run, job, cong] = u2.T;
  C.show(0.4, REST.x, REST.y);
  const cp = panel(id, sc, T, C, cues);
  const map = [layer(id, 'bg', 'core-bg'), layer(id, 'lanes', 'core-lanes'), layer(id, 'leg', 'core-lanes-legend'), layer(id, 'cong', 'core-cong'),
    layer(id, 'cleg', 'core-cong-legend')].join('\n            ');
  const status = `<span id="${id}-rdy" style="left:12px">Ready</span><span id="${id}-run" style="left:12px">Running procedure sequence: highway assignment</span>` +
    `<span class="vw-prog" id="${id}-prog" style="left:470px"><i id="${id}-pb"></i></span><span style="left:1110px">${SCALE(7.2)}</span>`;
  const vw = visum({ id, map, status, qv: qvBlock(`${id}-qv`, 'Links', [['No', E.no], ['FromNodeNo', E.from], ['ToNodeNo', E.to], ['NumLanes', 2]]) });
  rise(T, id, 0.2);
  T.set([`#${id}-run`, `#${id}-prog`], { opacity: 0 }, 0);
  T.set([`#${id}-run`, `#${id}-prog`], { opacity: 1 }, run.tick); T.set(`#${id}-rdy`, { opacity: 0 }, run.tick);
  T.ft(`#${id}-pb`, { scaleX: 0 }, { scaleX: 1, duration: r3(job.tick - run.tick - 0.1), ease: 'power1.inOut' }, run.tick);
  T.set([`#${id}-run`, `#${id}-prog`], { opacity: 0 }, job.tick); T.set(`#${id}-rdy`, { opacity: 1 }, job.tick);
  T.set([`#${id}-cong`, `#${id}-cleg`], { opacity: 0 }, 0);
  T.swap(`#${id}-cong`, `#${id}-lanes`, cong.tick); T.set(`#${id}-cleg`, { opacity: 1 }, cong.tick); T.set(`#${id}-leg`, { opacity: 0 }, cong.tick);
  T.fadeIn(`#${id}-ex`, cong.tick);
  cues.push({ scene: sc, t: cong.tick, from: r3(cong.tick - 1.6), sfx: 'riser', why: 'the run builds to the congestion map' },
    { scene: sc, t: cong.tick, sfx: 'impact', why: 'THE payoff: the PM congestion map (only big impact)' });
  exit(T, [`#${id}-hl`, `#${id}-ex`], 11.7); C.hide(11.7);
  out[id] = sceneFile(id, 'Confirm: run_model_stage stops for a yes, runs, and show_link_congestion draws the PM map (example values).', '',
    screenBody(id, sc, vw, cp, [veil(id), headline(id, 'Asks before', 'it runs.'), EXAMPLE(id)]), T);
}

// ================= s07 end card cues (the scene itself is compositions/s07.html)
cues.push({ scene: 's07', t: 0.9, sfx: 'click', why: 'cursor clicks the badge' }, { scene: 's07', t: 0.95, sfx: 'impact', gain: 0.35, why: 'soft end impact (same take, half gain)' },
  { scene: 's07', t: 1.5, sfx: 'pop', why: 'wordmark lands' }, { scene: 's07', t: 3.4, sfx: 'pop-soft', why: 'chips' });

for (const [id, html] of Object.entries(out)) writeFileSync(`compositions/${id}.html`, html);
const REF_SOUND = JSON.parse(readFileSync('build/sound-base.json', 'utf8'));   // files and types measured for the reference film
// one sound per moment: a tool's soft tick gives way to the louder cue of what that tool changed on screen
const near = (a, b) => a.scene === b.scene && Math.abs(a.t - b.t) < 3 / 30;
const kept = cues.filter((c) => !(c.sfx === 'pop-soft' && cues.some((o) => o !== c && o.sfx !== 'pop-soft' && near(c, o))));
kept.sort((a, b) => START[a.scene] + a.t - (START[b.scene] + b.t));
writeFileSync('sound/cues.json', JSON.stringify({ fps: 30, nudgeFrames: 1, lane: 3, filmEnd: 68, scenes: START, ...REF_SOUND, cues: kept }, null, 1) + '\n');

// self-checks: the log never shows an item before its turn, each scene ends idle, nothing sits under the chrome's chapter bar
for (const u of TURNS) console.assert(u.ansT < DUR[u.s] - 2.5, `${u.s}: answer at ${u.ansT} leaves under 2.5 s to read`);
console.assert(scrolls.every((s, k) => !k || s.t > scrolls[k - 1].t), 'scrolls in order');
// a repeated id makes one tween move two elements (the s05 lane path once hid the headline's second line)
for (const [id, html] of Object.entries(out)) { const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]); console.assert(new Set(ids).size === ids.length, `${id}: repeated ids`); }
for (const sc of Object.keys(DUR)) if (sc !== 's07') console.assert(stateAt(START[sc] + DUR[sc] - 0.01).st === 'ready', `${sc} ends busy`);
console.log('scenes', Object.keys(out).join(' '), '| log height', items.at(-1).y + items.at(-1).h, '| scrolls', scrolls.length, '| cues', cues.length);
for (const u of TURNS) console.log(u.s, u.text.padEnd(42), 'send', u.click, 'ticks', u.T.map((o) => o.tick).join(' '), 'answer', u.ansT);
