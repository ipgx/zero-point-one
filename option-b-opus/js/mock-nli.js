/* Interface animation of the Visum NLI sheet (key "nli"): a PTV Visum 2025 window with the "TDM - Assistant" chat docked on
   its right (_work/results/briefs/nli.md, sections 3 and 4). Six scenes, one per feature, in the features' order.
   Tool names, panel labels and the model size are real. The road network is abstract (drawn here, not a real place), and every
   result is a round made-up value, so the chat header says "Example values" (site policy). */
'use strict';
MockKit.define('nli', el => {
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;   // seeded, so the network is the same on every load
  const f1 = v => Math.round(v * 10) / 10;
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const icon = (d, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

  /* ---------- the network, in map units (1000 x 700) ---------- */
  const X = [60, 170, 285, 395, 505, 615, 725, 835, 945], Y = [55, 150, 250, 350, 450, 550, 650];
  const BAY = [[-600, 280], [70, 300], [125, 345], [150, 420], [120, 490], [175, 560], [215, 630], [240, 1200], [-600, 1200]];
  const wet = (x, y) => { let c = false; for (let i = 0, j = BAY.length - 1; i < BAY.length; j = i++) { const [a, b] = BAY[i], [p, q] = BAY[j]; if ((b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a) c = !c; } return c; };
  const used = new Set([509, 510, 511, 528, 6238, 6244]);
  const num = (lo, span) => { let n; do n = lo + Math.floor(rnd() * span); while (used.has(n)); used.add(n); return n; };
  const N = {}, links = [], zones = [];
  X.forEach((x0, i) => Y.forEach((y0, j) => {
    const x = x0 + 9 * Math.sin(y0 / 170 + 1) + (rnd() - .5) * 12, y = y0 + 7 * Math.sin(x0 / 190) + (rnd() - .5) * 12;
    if (!wet(x, y) && !(i === 1 && j === 1)) N[i + ',' + j] = { x, y, i, j, n: num(6100, 400) };   // (1,1) is inside the airport
  }));
  N['4,3'].n = 6238; N['4,4'].n = 6244;   // the link of scene 5 (node numbers as in the brief)
  const line = P => 'M' + P.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L');
  const add = (a, b, kind, P) => links.push({ a: a.n, b: b.n, kind, d: line(P || [[a.x, a.y], [b.x, b.y]]), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, no: num(17000, 20000) });
  for (const k in N) {
    const a = N[k];
    for (const [di, dj] of [[1, 0], [0, 1]]) {
      const b = N[(a.i + di) + ',' + (a.j + dj)];
      if (b && (a.n === 6238 || rnd() > .06)) add(a, b, (dj ? a.i === 3 || a.i === 6 : a.j === 2 || a.j === 4) ? 'maj' : 'art');
    }
  }
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, n: num(6100, 400) });
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) {
    const c = [N[i + ',' + j], N[(i + 1) + ',' + j], N[i + ',' + (j + 1)], N[(i + 1) + ',' + (j + 1)]];
    if (i < 2 && j < 2) continue;
    if (c.every(Boolean) && rnd() < .42) add(mid(c[0], c[2]), mid(c[1], c[3]), 'col');   // a collector across the block
    const live = c.filter(Boolean);
    if (live.length < 3) continue;
    const z = { x: live.reduce((s, p) => s + p.x, 0) / live.length + (rnd() - .5) * 24, y: live.reduce((s, p) => s + p.y, 0) / live.length + (rnd() - .5) * 20 };
    if (wet(z.x, z.y)) continue;
    z.no = { '2,0': 510, '0,2': 511, '2,1': 528 }[i + ',' + j] || num(512, 70);
    zones.push(z);
  }
  const apt = ['0,0', '2,0', '2,2', '0,2'].map(k => N[k]);
  const c1 = { x: (apt[0].x + apt[2].x) / 2, y: (apt[0].y + apt[2].y) / 2 };
  zones.push({ x: c1.x + 18, y: c1.y + 10, no: 509 });

  // freeways: a Catmull-Rom centerline, two carriageways, cut into links
  const spline = P => {
    const out = [];
    for (let k = 0; k < P.length - 1; k++) {
      const p0 = P[k - 1] || P[k], p1 = P[k], p2 = P[k + 1], p3 = P[k + 2] || p2, n = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 12);
      for (let s = 0; s < n; s++) {
        const t = s / n;
        out.push([0, 1].map(c => .5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t)));
      }
    }
    return [...out, P[P.length - 1]];
  };
  const freeway = P => {
    const Q = spline(P);
    for (const o of [-3.6, 3.6]) {
      const R = Q.map((p, k) => { const a = Q[Math.max(0, k - 1)], b = Q[Math.min(Q.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] + o * (b[1] - a[1]) / l, p[1] - o * (b[0] - a[0]) / l]; });
      const pt = p => ({ x: p[0], y: p[1], n: num(9000, 900) });
      let prev = pt(R[0]);
      for (let k = 0; k < R.length - 1; k += 6) {
        const S = R.slice(k, k + 7), next = pt(S[S.length - 1]);
        add(prev, next, 'fwy', S);
        prev = next;
      }
    }
  };
  freeway([[600, -60], [575, 60], [505, 195], [425, 285], [320, 360], [215, 432], [120, 500], [-60, 590]]);
  freeway([[462, 240], [560, 228], [680, 224], [800, 233], [905, 224], [1060, 220]]);

  // volume class (v, legend VOL_ALL), PM v/c class (c, LOS legend) and the PM filter (vc > 1), all made up
  for (const L of links) {
    const r = rnd(), s = rnd(), d = Math.hypot(L.mx - 462, L.my - 240);
    if (L.kind === 'fwy') { L.v = 5; L.c = d < 280 ? (s < .6 ? 6 : 5) : s < .45 ? 5 : 4; }
    else if (L.kind === 'maj') { L.v = r < .8 ? 4 : 3; L.c = s < .3 ? 5 : s < .7 ? 4 : 3; }
    else if (L.kind === 'art') { L.v = r < .6 ? 3 : 2; L.c = s < .14 ? 5 : s < .5 ? 3 : 2; }
    else { L.v = r < .08 ? 0 : r < .6 ? 2 : 1; L.c = L.v && (s < .4 ? 2 : 1); }
    if (L.a === 6238 && L.b === 6244) Object.assign(L, { v: 3, c: 3, edit: 1 });
    if (L.c >= 5) L.vc = 1.01 + rnd() * .47;
  }
  // the listed links sit in the open part of the overview (not under the legend or the list window), so their marking shows
  const top = links.filter(L => L.vc && Math.abs(L.mx - 520) < 200 && L.my > 160 && L.my < 430).sort((p, q) => q.vc - p.vc).slice(0, 6);
  top.slice(0, 2).forEach(L => { L.top = 1; });
  const near = (x, y, kinds) => links.filter(L => kinds.includes(L.kind)).reduce((b, L) => Math.hypot(L.mx - x, L.my - y) < Math.hypot(b.mx - x, b.my - y) ? L : b);
  const edit = links.find(L => L.edit);
  console.assert(edit && top.length === 6, 'mock nli: the network lost the links scenes 3 and 5 use');

  /* ---------- labels (map units; 12 px type, scaled on screen by --ls) ---------- */
  const tw = s => String(s).length * 6.8 + 7;
  const box = (x, y, text, cls) => `<g class="lb ${cls}"><rect x="${f1(x - tw(text) / 2)}" y="${f1(y - 8)}" width="${f1(tw(text))}" height="16"/><text x="${f1(x)}" y="${f1(y + 4.3)}" text-anchor="middle">${text}</text></g>`;
  const card = (x, y, rows, cls) => `<g class="lb L ${cls}"><rect x="${f1(x)}" y="${f1(y)}" width="104" height="47"/>${rows.map(([k, v], r) =>
    `<text x="${f1(x + 4)}" y="${f1(y + 13 + r * 14.5)}">${k}</text><text class="${r === 1 ? 'nv-nl' : ''}" x="${f1(x + 100)}" y="${f1(y + 13 + r * 14.5)}" text-anchor="end">${v}</text>`).join('')}</g>`;
  const vol = L => ({ 5: 52000 + Math.round(rnd() * 26) * 1000, 4: 9500 + Math.round(rnd() * 80) * 100, 3: 4800 + Math.round(rnd() * 40) * 100 })[L.v] || 2400;
  let lbl = '';
  for (const k in N) { const p = N[k]; if ((p.i * 2 + p.j) % 3 === 0 || p.n === 6238 || p.n === 6244) lbl += box(p.x + 10, p.y - 10, p.n, 'n' + (p.n === 6238 || p.n === 6244 ? ' e' : (p.i + p.j) % 2 ? ' mi' : '')); }
  zones.forEach((z, k) => { lbl += box(z.x, z.y, z.no, 'z' + ([509, 510, 511, 528].includes(z.no) ? ' apt' : k % 3 ? ' mi' : '')); });
  links.filter(L => L.kind === 'maj').filter((_, k) => k % 3 === 1).forEach(L => { lbl += box(L.mx, L.my, vol(L), 'b'); });
  // placed clear of the legend (top right) and of each other at every stage width
  [[345, 340, 'fwy', ''], [560, 450, 'maj', 'k'], [175, 455, 'art', 'mi'], [400, 590, 'art', '']].forEach(([x, y, kind, cls]) => {
    const L = near(x, y, [kind]);
    lbl += card(Math.min(L.mx + 8, 880), L.my - 56, [['V0PrT', kind === 'fwy' ? '65mph' : kind === 'maj' ? '45mph' : '35mph'], ['NumLanes', kind === 'fwy' ? 3 : 2], ['VOL_ALL', vol(L)]], cls);
  });
  lbl += card(edit.mx - 116, edit.my - 24, [['V0PrT', '45mph'], ['NumLanes', 2], ['VOL_ALL', vol(edit)]], 'E');

  // basemap: local street grid, bay, airport (runways), white major roads under the model links
  let streets = '';
  for (let i = -6; i < 11; i++) for (let j = -6; j < 12; j++) {   // block by block, with its own spacing and direction, so it does not read as graph paper
    const x0 = 60 + i * 110, y0 = 55 + j * 100, g = 15 + rnd() * 10, r = rnd();
    if (r < .12) continue;
    if (r < .78) for (let x = x0 + g; x < x0 + 104; x += g) streets += `M${f1(x)} ${y0 + 5}V${y0 + 95}`;
    if (r > .38) for (let y = y0 + g; y < y0 + 95; y += g) streets += `M${x0 + 5} ${f1(y)}H${x0 + 105}`;
  }
  const roads = links.filter(L => L.kind !== 'col').map(L => L.d).join('');
  const zone = line(['0,0', '1,0', '2,0', '2,1', '2,2', '1,2', '0,2', '0,1'].map(k => [N[k].x, N[k].y])) + 'Z';
  const rw = (x, y, l, a) => `<rect x="${x - l / 2}" y="${y - 6}" width="${l}" height="12" transform="rotate(${a} ${x} ${y})"/>`;
  const svg = `<svg class="nv-svg" viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid slice"><g class="nv-cam">
    <rect class="nv-land" x="-500" y="-500" width="2000" height="1800"/><path class="nv-st" d="${streets}"/>
    <path class="nv-wat" d="${line(BAY)}Z"/>
    <path class="nv-apt" d="${zone}"/><g class="nv-rw">${rw(c1.x - 10, c1.y - 30, 170, -14)}${rw(c1.x - 20, c1.y + 30, 150, -14)}${rw(c1.x + 30, c1.y, 120, 62)}<rect class="nv-term" x="${f1(c1.x + 22)}" y="${f1(c1.y + 2)}" width="34" height="18"/></g>
    <path class="nv-cas" d="${roads}"/><path class="nv-rd" d="${roads}"/>
    <path class="nv-zone" d="${zone}"/>
    <path class="nv-con" d="${zones.map(z => [...Object.values(N)].sort((p, q) => Math.hypot(p.x - z.x, p.y - z.y) - Math.hypot(q.x - z.x, q.y - z.y)).slice(0, 2).map(p => line([[z.x, z.y], [p.x, p.y]])).join('')).join('')}"/>
    <path class="nv-hal" d="${edit.d}"/>
    <g class="nv-lk">${links.map(L => `<path d="${L.d}" data-v="${L.v}" data-c="${L.c}"${L.vc ? ' data-f' : ''}${L.top ? ' class="top"' : ''}${L.edit ? ' class="nv-edit"' : ''}/>`).join('')}</g>
    <path class="nv-prev" d="${edit.d}"/>
    <g class="nv-lbs">${lbl}</g>
  </g></svg>`;

  /* ---------- the Visum window and the chat ---------- */
  const ico = ['<rect x="5" y="3" width="14" height="18" rx="1"/>', '<path d="M3 7h7l2 2h9v10H3z"/>', '<path d="M5 3h12l2 2v14H5zM8 3v5h8V3"/>', '', '<path d="M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"/>', '<path d="M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h3"/>', '', '<path d="M7 4l12 8-12 8z" fill="#2e9d3a" stroke="#2e9d3a"/>', '<path d="M4 20h16M7 16V9M12 16V5M17 16v-4"/>'];
  const bar = (k = ico.length) => ico.slice(0, k).map(d => d ? icon(d, 'nv-ti') : '<i class="nv-sep"></i>').join('');
  const funnel = '<svg class="nv-fn" viewBox="0 0 12 12"><path d="M1 1.5h10L7.2 6v4L4.8 11V6z"/></svg>';
  const types = ['Nodes', 'Links', 'Turns', 'Zones', 'Connectors', 'Main nodes', 'Main turns', 'Main zones', 'Territories', 'OD pairs', 'Main OD pairs', 'PrT paths', 'Sharing stations', 'POIs', 'GIS objects', 'Screenlines'];
  const glyph = { Nodes: '<circle cx="12" cy="12" r="4"/>', Links: '<path d="M4 18L20 6"/>', Zones: '<path d="M7 4h10l4 8-4 8H7l-4-8z"/>', Connectors: '<path d="M4 18l4-3m3-2l3-2m3-2l3-3" />' };
  const tri = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
  const row = (L, k) => `<tr${k < 2 ? ' class="sel"' : ''}><td>${k + 1}</td><td>${L.no}</td><td>${L.a}</td><td>${L.b}</td><td>${L.vc.toFixed(2)}</td></tr>`;
  const legRows = (cls, rows) => rows.map(([t, s], k) => `<li><i class="${cls}${k}"></i>${t}${s ? `<span> ${s}</span>` : ''}</li>`).join('');
  let dots = '';
  for (let k = 0; k < 64; k++) { const x = 18 + Math.pow(rnd(), 1.35) * 190, y = 132 - (x - 18) * (.98 + (rnd() - .5) * .5) * .62; dots += `<circle cx="${f1(x)}" cy="${f1(Math.max(8, y))}" r="2.1" style="--d:${k * 14}ms"/>`; }

  el.innerHTML = `<div class="nv" aria-hidden="true" style="--c1x:${f1(-c1.x)}px;--c1y:${f1(-c1.y)}px;--c5x:${f1(-edit.mx)}px;--c5y:${f1(-edit.my)}px">
  <div class="nv-vis">
    <div class="nv-tb"><i class="nv-app"></i><span class="nv-ttl">PTV Visum 2025 - Network: TBRPM.ver<b class="nv-mod">*</b> - [Network editor]</span><span class="nv-win"><i></i><i></i><i></i></span></div>
    <div class="nv-mb">${'File Edit View Lists Filters Calculate Graphics Network Demand Scripts Windows Help'.split(' ').map(m => `<span>${m}</span>`).join('')}</div>
    <div class="nv-tl">${bar()}<span class="nv-cb">Select filter...</span>${bar(6)}<span class="nv-cb nv-wide">Network editor</span></div>
    <div class="nv-bd">
      <div class="nv-dk">
        <div class="nv-pn nv-net"><div class="nv-ph">Network</div><ul>${types.map(t => `<li class="nv-t-${t.split(' ')[0].toLowerCase()}">${icon(glyph[t] || '<rect x="5" y="5" width="14" height="14" rx="2"/>', 'nv-gl')}${funnel}${t}</li>`).join('')}</ul></div>
        <div class="nv-pn nv-qv"><div class="nv-ph">Quick view (<span class="nv-qt">Links</span>)</div><table><tbody class="nv-qb"></tbody></table></div>
      </div>
      <div class="nv-ed">
        <div class="nv-eh">Network editor (Edit: <span class="nv-qt2">Links</span>)</div>
        <div class="nv-et">${bar(9)}<span class="nv-cb">Select GPar...</span></div>
        <div class="nv-map">${svg}
          <div class="nv-leg"><p class="nv-lt">Tampa Bay Regional Planning Model (v10.1.1)</p><p>Links</p>
            <div class="nv-lv"><p>VOL_ALL</p><ul>${legRows('v', [['0 / no value'], ['<= 2,200'], ['2,200 - 4,700'], ['4,700 - 9,000'], ['9,000 - 18,000'], ['> 18,000']])}</ul></div>
            <div class="nv-lc"><p>VCAP_PM</p><ul>${legRows('c', [['0', '(no volume)'], ['<= 0.50', '(LOS A-B)'], ['0.50 - 0.70', '(LOS C)'], ['0.70 - 0.85', '(LOS D)'], ['0.85 - 1.00', '(LOS E)'], ['1.00 - 1.20', '(LOS F)'], ['> 1.20', '(LOS F, severe)']])}</ul></div>
            <p class="nv-lx">Connectors <i class="nv-dash"></i></p><p class="nv-lx">Zones <i class="nv-abc">Abc</i></p></div>
          <div class="nv-fw nv-list"><div class="nv-fh">Links<i>&times;</i></div><div class="nv-ltb">${bar(6)}</div>
            <table><thead><tr><th></th><th>No</th><th>FromNodeNo</th><th>ToNodeNo</th><th>VCAP_PM</th></tr></thead><tbody>${top.map(row).join('')}</tbody></table></div>
          <div class="nv-chart"><p>Traffic counts vs model volumes <span>Example values</span></p>
            <svg viewBox="0 0 220 150"><path class="nv-band" d="M18 132L208 -12V40z"/><path class="nv-ax" d="M18 4V132H214"/><path class="nv-diag" d="M18 132L208 14"/>${dots}
              <text x="116" y="146" text-anchor="middle">Count</text><text x="9" y="70" text-anchor="middle" transform="rotate(-90 9 70)">Model volume</text></svg></div>
          <div class="nv-cap"></div>
        </div>
      </div>
    </div>
    <div class="nv-tabs"><span class="on">Network editor<i>&times;</i></span><span class="nv-ltab">Links<i>&times;</i></span></div>
    <div class="nv-sb"><span class="nv-sl"><span class="nv-sx">Ready</span><i class="nv-pb"><i></i></i></span><span class="nv-sc">1:49271</span><span>541,392.6</span><span>1,325,817.4</span></div>
  </div>
  <div class="nv-chat">
    <div class="nv-hd"><i class="nv-mk"></i><b>TDM - Assistant</b><span class="nv-ex">Example values</span>
      <span class="nv-ib">${icon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/>')}</span><span class="nv-ib">${icon('<path d="M12 5v14M5 12h14"/>')}</span>
      <span class="nv-sub"><i class="nv-dot"></i><span class="nv-stx"></span></span></div>
    <div class="nv-log">
      <div class="nv-empty"><i class="nv-mk lg"></i><h4>Ask about your model</h4><p>I work on the model that is open in Visum right now: I can read data, run analyses, and change what the map shows.</p>
        <span class="nv-try">Try asking</span>${['What model and scenario are loaded?', 'Summarize daily VMT and delay by county', 'Show a PM peak congestion map', 'Top 10 most congested links in the PM peak'].map(c => `<span class="nv-chip">${c}${icon('<path d="M5 12h14M12 5l7 7-7 7"/>')}</span>`).join('')}</div>
      <div class="nv-think"><span class="nv-dots"><i></i><i></i><i></i></span>Thinking...</div>
    </div>
    <div class="nv-ft"><div class="nv-comp"><span class="nv-in"></span><span class="nv-phd">Ask about the model, or tell Visum what to show...</span><i class="nv-send">${icon('<path d="M12 19V5M5 12l7-7 7 7"/>')}</i></div>
      <div class="nv-hint"><span><kbd>Enter</kbd> to send</span><span><kbd>Shift</kbd> + <kbd>Enter</kbd> for a new line</span><span class="nv-mem">Edits stay in memory until you save in Visum</span></div></div>
  </div>
</div>`;

  const $ = s => el.querySelector(s), nv = $('.nv'), map = $('.nv-map');
  const log = $('.nv-log'), think = $('.nv-think'), empty = $('.nv-empty'), inp = $('.nv-in'), comp = $('.nv-comp'), cap = $('.nv-cap');
  // map labels read at the chat's small size and never under 10.5 px, whatever the stage size
  new ResizeObserver(() => {
    const w = map.clientWidth, h = map.clientHeight;
    if (w) nv.style.setProperty('--ls', (Math.max(parseFloat(getComputedStyle(nv).fontSize) * .86, 10.5) / 12 / Math.max(w / 1000, h / 700)).toFixed(3));
  }).observe(map);

  const node = html => { const d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; };
  const put = n => log.insertBefore(n, think);
  const WHO = '<div class="nv-who"><i class="nv-mk sm"></i>TDM - Assistant</div>';
  const step = s => el.classList.add('step-' + s);
  const text = (s, v) => { $(s).textContent = v; };
  const qv = (type, rows, fl = 1) => { text('.nv-qt', type); text('.nv-qt2', type); $('.nv-qb').className = 'nv-qb' + (fl ? ' fl' : ''); $('.nv-qb').innerHTML = rows.map(r => tri(...r)).join(''); };
  const status = (dot, v) => { $('.nv-dot').className = 'nv-dot ' + dot; text('.nv-stx', v); };
  const READY = 'TBRPM v10.1.1 · 2906 zones · Ready';
  const LINK = n => [['No', edit.no], ['FromNodeNo', 6238], ['ToNodeNo', 6244], ['NumLanes', n], ['V0PrT', '45mph']];

  // The start picture of a scene, as a hard cut: nothing transitions back from the scene before.
  function reset(o) {
    el.classList.add('nv-cut');
    log.querySelectorAll('.nv-u, .nv-a').forEach(n => n.remove());
    log.classList.remove('is-think');
    empty.classList.toggle('off', !o.empty);
    inp.textContent = ''; comp.classList.remove('is-on'); cap.classList.remove('on');
    ['nv-vol', 'nv-s5'].forEach(c => el.classList.toggle(c, !!o[c]));
    if (o.hist) { put(node(`<div class="nv-u"><div class="nv-bub">${esc(U[o.hist - 1])}</div></div>`)); put(node(`<div class="nv-a">${WHO}<p>${A[o.hist - 1]}</p></div>`)); }
    qv('Links', o['nv-s5'] ? LINK(2) : [['Count', 0]], 0);
    status('ready', READY); text('.nv-sx', 'Ready'); text('.nv-sc', o['nv-s5'] ? '1:25932' : '1:49271');
    $('.E .nv-nl').textContent = 2;
    void el.offsetWidth;
    el.classList.remove('nv-cut');
  }

  // One exchange: the user's message is typed and sent, the assistant's tool cards tick one by one (Visum changes on the
  // tick), then the answer streams in. Times run in call order, so in still mode the same calls draw the end picture.
  function talk(t, items) {
    let ms = 200, turn = null;
    for (const it of items) {
      if (it.u) {
        const b = node(`<div class="nv-u"><div class="nv-bub">${esc(it.u)}</div></div>`);
        t.at(ms, () => comp.classList.add('is-on'));
        ms = t.type(ms + 150, inp, it.u, it.cps || 48) + 220;
        t.at(ms, () => { inp.textContent = ''; comp.classList.remove('is-on'); empty.classList.add('off'); b.classList.add('nv-new'); put(b); log.classList.add('is-think'); });
        ms += 380; turn = null;
        continue;
      }
      if (!turn) { const a = turn = node(`<div class="nv-a nv-new">${WHO}</div>`); t.at(ms, () => put(a)); }
      const a = turn;
      if (it.tool) {
        const c = node(`<div class="nv-tool${it.warn ? ' warn' : ''} nv-new"><span class="nv-st"><i class="nv-spin"></i>${icon('<path d="M5 12l5 5L20 7"/>', 'nv-ck')}</span><span class="nv-nm">${it.tool.replace(/_/g, ' ').replace(/^./, s => s.toUpperCase())}</span><span class="nv-ar">${esc(it.args || '')}</span>${icon('<path d="M9 6l6 6-6 6"/>', 'nv-chev')}${it.out ? `<pre>${esc(it.out)}</pre>` : ''}</div>`);
        t.at(ms, () => { log.classList.remove('is-think'); a.append(c); cap.textContent = it.tool; cap.classList.add('on'); it.go && it.go(); });
        ms += it.wait || 520;
        t.at(ms, () => { c.classList.add('ok'); if (it.out) c.classList.add('open'); it.done && it.done(); });
        ms += 160;
      } else {
        const p = node(it.html || '<p></p>');
        t.at(ms, () => { log.classList.remove('is-think'); p.classList.add('nv-new'); a.append(p); });
        ms = it.html ? ms + 200 : t.type(ms, p, it.a, 160) + 200;
      }
    }
  }

  const U = ['Zoom to Tampa International Airport and show me the zone data.', 'Color links by daily volume and label them.', 'Which links are over capacity in the PM peak? Open a list.', 'How close is the model to the counts?', 'Undo that.'];
  const A = [
    'Zoomed to TAZ 509, Tampa Intl Airport Main Terminal. Three more airport zones nearby: 510, 511 and 528. Population and employment are in Quick view.',
    'Links are colored by daily volume in five classes, with labels for speed, lanes and volume. Legend is top right.',
    '1,240 of 26,948 links have PM v/c above 1.0. The filtered link list is open, sorted by v/c.',
    '3,000 links have counts. Areawide R-squared is 0.90 and %RMSE is 40%. I opened a scatter chart of volume against count.',
    'Undone. Both directions are back to 2 lanes.',
  ];
  const table = `<div class="nv-tbl"><table><thead><tr><th>Group</th><th>Links</th><th>%RMSE</th><th>GEH&lt;5</th><th>R²</th></tr></thead><tbody>
    <tr><td>Freeway</td><td>400</td><td>22%</td><td>70%</td><td>0.93</td></tr><tr><td>Arterial</td><td>2,600</td><td>41%</td><td>63%</td><td>0.86</td></tr>
    <tr><td>All</td><td>3,000</td><td>40%</td><td>64%</td><td>0.90</td></tr></tbody></table></div>`;

  return [
    { length: 7000, enter(t) {   // 1. plain-English control
      reset({ empty: 1 });
      talk(t, [
        { u: U[0] },
        { tool: 'find_zones', args: 'name_contains="airport"', done: () => step('find') },
        { tool: 'zoom_to_zone', args: 'zone_no=509', done: () => { step('zoom1'); text('.nv-sc', '1:28983'); } },
        { tool: 'get_zone_data', args: 'zone_no=509', done: () => { step('qv'); qv('Zones', [['No', 509], ['Name', 'Tampa Intl Airport Main Terminal'], ['POP', 0], ['EMP', '6,000']]); } },
        { a: A[0] },
      ]);
    } },
    { length: 6500, enter(t) {   // 2. map styling
      reset({ hist: 1 });
      talk(t, [
        { u: U[1] },
        { tool: 'style_links_by_attribute', args: 'attribute=VOL_ALL', done: () => step('vol') },
        { tool: 'set_labels', args: 'object_type=links, attributes=["V0PRT","NUMLANES","VOL_ALL"]', done: () => step('lbl') },
        { tool: 'set_legend', done: () => step('leg') },
        { a: A[1] },
      ]);
    } },
    { length: 6500, enter(t) {   // 3. filters, lists and queries
      reset({ 'nv-vol': 1, hist: 2 });
      talk(t, [
        { u: U[2] },
        { tool: 'set_filter', args: 'object_type=links, conditions=["VCAP_PM > 1"]', out: 'Filter applied on links: 1240 of 26948 objects are now active. Condition(s): VCAP_PM > 1', done: () => step('filt') },
        { tool: 'open_list', args: 'object_type=links, sort_by=VCAP_PM, descending=true', done: () => step('list') },
        { a: A[2] },
      ]);
    } },
    { length: 7000, enter(t) {   // 4. planning summaries and validation
      reset({ 'nv-vol': 1, hist: 3 });
      talk(t, [
        { u: U[3] },
        { tool: 'count_validation_summary' },
        { tool: 'viz_count_vs_volume', done: () => step('chart') },
        { a: A[3] },
        { html: table },
      ]);
    } },
    { length: 8000, enter(t) {   // 5. edits with preview and undo
      reset({ 'nv-vol': 1, 'nv-s5': 1, hist: 4 });
      const nl = $('.E .nv-nl'), lanes = n => { nl.textContent = n; qv('Links', LINK(n)); };
      talk(t, [
        { u: 'Make Kennedy Blvd between nodes 6238 and 6244 three lanes, but show me first.', cps: 60 },
        { tool: 'bulk_edit', args: 'object_type=links, attribute=NUMLANES, value=3, keys=["6238-6244","6244-6238"]', done: () => { step('prev'); lanes('2 → 3'); } },
        { a: 'Preview: 2 link directions would change from 2 to 3 lanes. Nothing is changed yet. Apply?' },
        { u: 'Apply it.', cps: 45 },
        { tool: 'bulk_edit', args: 'object_type=links, attribute=NUMLANES, value=3, dry_run=false', done: () => { step('apply'); lanes(3); } },
        { u: U[4], cps: 45 },
        { tool: 'undo_last_edit', done: () => { step('undo'); lanes(2); } },
        { a: A[4] },
      ]);
    } },
    { length: 8000, enter(t) {   // 6. confirm before runs and saves
      reset({ 'nv-vol': 1, hist: 5 });
      talk(t, [
        { u: 'Rerun the highway assignment.' },
        { tool: 'run_model_stage', args: 'stage=highway_assignment', warn: 1,
          out: 'CONFIRMATION REQUIRED - Nothing was executed. This runs model steps on the LIVE Visum model and overwrites results (volumes, matrices, output files)...' },
        { a: 'This overwrites volumes, matrices and output files in the open model. Nothing runs until you confirm. Run highway assignment?' },
        { u: 'Yes, run it.', cps: 45 },
        { tool: 'run_model_stage', args: 'confirm=true, stage=highway_assignment', wait: 1300,
          go: () => { step('busy'); status('busy', 'TBRPM v10.1.1 · Working...'); text('.nv-sx', 'Highway assignment'); },
          done: () => { step('ran'); status('ready', READY); text('.nv-sx', 'Ready'); } },
        { tool: 'job_status', wait: 350 },
        { tool: 'show_link_congestion', args: 'period=pm', wait: 400, done: () => step('los') },
        { a: 'Assignment finished. The PM congestion map is on.' },
      ]);
    } },
  ];
});
