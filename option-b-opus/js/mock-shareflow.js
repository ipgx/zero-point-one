/* ShareFlow AI interface animation (Tools section): the app's dark screen, a sidebar and the map of Orange County's 841 CMS
   segments, playing the six features of _work/results/briefs/shareflow.md (section 2, script in section 4) in order.
   Runtime: js/mock-kit.js. Roads, v/c, LOS, AADT, fee zones, the lens and the "Most value" run come from data/mock-shareflow.js
   (tools/mock_shareflow.py); the other numbers are the app's as the brief records them. Dollar values: only the county and
   zone totals the film shows (spec, POLICY). Rows are labeled by road segment, never by development. */
'use strict';
(() => {
  const ZONES = [   // fee zone pots (s07.json "pots"; brief section 3), zone colors (scenario.js line 37)
    { c: '#8bb5e0', got: 411345, need: 5735020, over: 29 }, { c: '#d1b8ed', got: 4105991, need: 8016300, over: 44 },
    { c: '#eab270', got: 2833133, need: 10385873, over: 44 }, { c: '#a6ce72', got: 6881109, need: 10245980, over: 58 },
  ];
  const LEGENDS = {   // the app's legends (s02.json chips; scenario.js legendHTML)
    vc: ['Future volume / capacity', 'V/C ratio', [['#79aca0', '0–0.50'], ['#b8db70', '0.50–0.75'], ['#e9cf68', '0.75–1.00'], ['#ed6075', '> 1.00'], ['#c8f36a', 'County boundary']]],
    los: ['Future level of service', 'Reported LOS', [['#79aca0', 'A'], ['#91c4a0', 'B'], ['#b8db70', 'C'], ['#e9cf68', 'D'], ['#ed985a', 'E'], ['#ed6075', 'F']]],
    aadt: ['Annual average daily traffic', 'Vehicles / day', [['#79aca0', '< 10k'], ['#b8db70', '10k–25k'], ['#e9cf68', '25k–50k'], ['#ed985a', '50k–100k'], ['#ed6075', '≥ 100k']]],
    zone: ['Fee zone', 'Zone', ZONES.map((z, i) => [z.c, 'Zone ' + (i + 1)])],
    scn: ['Scenario · over-capacity walls', 'Height = v/c above 1.00', [['#ed6075', 'Over capacity'], ['#e9cf68', 'Part-funded'], ['#79aca0', 'Levelled'], ['#e8eee2', 'Capacity line']]],
  };
  const vcI = v => (v > 1 ? 3 : v >= 0.75 ? 2 : v >= 0.5 ? 1 : 0);   // app.js vcIdx: exactly 1.00 is not over capacity
  const aadtI = a => (a < 1e4 ? 0 : a < 25e3 ? 1 : a < 5e4 ? 2 : a < 1e5 ? 3 : 4);
  const fmt = v => Math.round(v).toLocaleString('en-US');
  const money = v => (v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `$${(v / 1e3).toFixed(1)}K` : `$${Math.round(v)}`);
  const svg = (d, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  const IC = {
    search: svg('M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zm5-2 5 5'), down: svg('m6 9 6 6 6-6'), left: svg('M19 12H5m6-6-6 6 6 6'),
    gauge: svg('M5 17a8 8 0 1 1 14 0m-7-3 3-4'), dollar: svg('M12 3v18m4-14H10a2.5 2.5 0 0 0 0 5h4a2.5 2.5 0 0 1 0 5H7'),
    bldg: svg('M6 21V4h12v17M9 8h2m2 0h2m-6 4h2m2 0h2m-6 4h2m2 0h2'), spark: svg('M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 17l1 2 2 1-2 1-1 2-1-2-2-1 2-1z'),
    send: svg('m4 12 16-8-6 16-3-7z'), lines: svg('M4 7h16M4 12h10M4 17h13'), sliders: svg('M4 8h10m4 0h2M4 16h3m4 0h9M14 6v4M7 14v4'),
    plus: svg('M12 5v14M5 12h14'), minus: svg('M5 12h14'), full: svg('M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5'),
    locate: svg('M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0-5v3m0 12v3M3 12h3m12 0h3'), layers: svg('m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5'),
    out: svg('M12 4v11m-4-4 4 4 4-4M5 20h14'), sun: svg('M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0-6v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5'),
    side: svg('M4 4h16v16H4zm6 0v16'), table: svg('M4 5h16v14H4zm0 5h16M10 5v14'), pin: svg('M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z'),
  };

  function build(el) {
    const D = window.SF_MOCK, [W, H] = D.box;
    const seg = id => D.segs.find(s => s[0] === id);
    const roads = D.segs.map(([, d, vc, los, aadt, z]) =>
      `<path class="v${vcI(vc)} l${los} a${aadtI(aadt)} z${z}" style="--d:${Math.round((parseFloat(d.slice(1)) - 50) * 0.6)}ms" d="${d}"/>`).join('');
    const all = D.segs.map(s => s[1]).join('');
    // over-capacity walls, grouped by what the run does to them and by height band (the app: wall height = v/c above 1.00)
    const band = v => (v > 1.6 ? 3 : v > 1.3 ? 2 : 1);
    const walls = [0, 1, 2].flatMap(f => [1, 2, 3].map(b => {
      const d = D.segs.filter(s => s[2] > 1 && s[6] === f && band(s[2]) === b).map(s => s[1]).join('');
      return d ? `<path class="w w${f}" style="--h:${[0, 0.55, 1, 1.6][b]}" d="${d}"/>` : '';
    })).join('');
    // the lens is drawn in view coordinates: the view centres it, so it sits at the middle of the box
    const R = D.lens.r * D.lens.z, cx = W / 2, cy = H / 2, L1 = 26;
    const bars = D.lens.bars.map(([, a, vc], i) => {
      const u = Math.cos(a * Math.PI / 180), v = Math.sin(a * Math.PI / 180), len = vc * L1;
      return `<line class="rb b${i} v${vcI(vc)}" style="--len:${len.toFixed(1)}" x1="${(cx + R * u).toFixed(1)}" y1="${(cy + R * v).toFixed(1)}" x2="${(cx + (R + len) * u).toFixed(1)}" y2="${(cy + (R + len) * v).toFixed(1)}"/>`;
    }).join('');
    const pct = (x, y) => `left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%`;
    const barLabels = D.lens.bars.map(([, a, vc]) => {
      const r = R + vc * L1 + 13;
      return `<span class="lbl l-bar" style="${pct(cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180))}">${vc.toFixed(2)}</span>`;
    }).join('');
    // v/c histogram of all 841 segments, 0.05 wide bins to 2.10+ (the sidebar's "V/C range")
    const bins = Array(43).fill(0);
    D.segs.forEach(s => bins[Math.min(42, Math.floor(s[2] / 0.05))]++);
    const top = Math.max(...bins);
    const hist = bins.map((n, i) => `<i class="v${vcI(i * 0.05 + 0.001)}" style="height:${(8 + 92 * n / top).toFixed(0)}%"></i>`).join('');
    const legend = Object.entries(LEGENDS).map(([k, [t, u, rows]]) =>
      `<div class="lg lg-${k}"><p><span>${t}</span><span>${u}</span></p><div>${rows.map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}</div></div>`).join('');
    const zoneCards = ZONES.map((z, i) => `<div class="zc"><p><i style="background:${z.c}"></i>Zone ${i + 1}</p><b class="zv">${money(z.got)}</b>
      <small>${z.over} over capacity · ${money(z.need)} to level</small><span class="zbar"><i style="width:${(z.got / z.need * 100).toFixed(0)}%;background:${z.c}"></i></span></div>`).join('');
    const answer = ZONES.map((z, i) => `<div class="ar"><span class="rk">0${i + 1}</span><span class="an"><b>Zone ${i + 1}</b><small>${D.zones[i][0]} segments · ${z.over} over capacity</small></span>
      <span class="cov"><b>${Math.round(z.got / z.need * 100)}%</b><small>${money(z.got)} of ${money(z.need)}</small></span><span class="abar"><i style="width:${(z.got / z.need * 100).toFixed(0)}%;background:${z.c}"></i></span></div>`).join('');
    const pots = D.zones.map(([, x, y], i) => `<span class="potc" style="${pct(x, y)}"><small><i style="background:${ZONES[i].c}"></i>Zone ${i + 1}</small><b>${money(ZONES[i].got)}</b></span>`).join('');
    const rows = D.table.map(([id, name, ln, cap, vc, los]) => `<div class="tr${id === '373.1' ? ' hero' : ''}"><span class="id">${id}</span><span class="rd">${name}</span><span class="n">${ln}</span>
      <span class="n cap">${fmt(cap)}</span><span class="n vcv">${vc.toFixed(2)}</span><span><b class="los los${los}">${los}</b></span></div>`).join('');
    const cmp = [['Most value', D.run.compare.value], ['Worst first', D.run.compare.worst], ['Most people', D.run.compare.people]].map(([n, v], i) =>
      `<div class="cr${i ? '' : ' best'}"><span>${n}</span><b>${fmt(v)} <small>veh-h</small></b><span class="cbar"><i style="width:${(v / D.run.compare.value * 100).toFixed(1)}%"></i></span></div>`).join('');

    el.innerHTML = `<div class="sf" aria-hidden="true" data-color="vc" data-chip="vc" data-pane="explore" data-view="county">
<aside class="sb">
  <div class="brand"><i class="logo">$</i><span><b>ShareFlow AI</b><small>Orange County roadway segments</small></span>${IC.sun}${IC.side}</div>
  <div class="tabs"><span class="tab t-ex">Explore</span><span class="tab">Corridors</span><span class="tab">Dollar trail</span><span class="tab t-scn">Scenarios</span></div>
  <div class="panes">
    <section class="pane p-explore">
      <div class="field">${IC.search}Search road, limits or segment ID</div>
      <p class="sum"><span><b class="n-seg">841</b> segments</span> <span><b class="n-mi">1,106</b> mi</span> <span class="red"><b class="n-over">175</b> over capacity</span><br>avg v/c <b class="n-avg">0.76</b> <small>length-weighted</small></p>
      <p class="lab">Visualize</p><div class="field sel"><span>V/C ratio · future</span>${IC.down}</div>
      <p class="lab">Lens <span>0.50 mi · 2,640 ft</span></p>
      <div class="lens3"><div class="lc lc-cap">${IC.gauge}<b>Capacity</b><small>v/c, deficit, $ to level</small></div><div class="lc">${IC.dollar}<b>Prop share</b><small>$ collected, developments</small></div><div class="lc">${IC.bldg}<b>Parcels</b><small>land-use mix within radius</small></div></div>
      <div class="slider"><span class="track"><i></i></span><span class="ticks"><span>.10</span><span>.50</span><span>1.0</span><span>1.5</span><span>2.0 mi</span></span></div>
      <div class="swap"><p class="hint">Drag a lens onto the map, or press <kbd>L</kbd> and click.</p>
        <div class="lres"><p><b>Capacity</b> 0.50 mi</p><div><span><small>Segments</small><b>3</b></span><span><small>Over capacity</small><b class="red">2</b></span><span><small>Avg v/c</small><b class="yel">0.89</b></span><span><small>Deficit trips</small><b>314</b></span></div></div></div>
      <p class="lab">V/C range <span class="pill">0.00 – 2.10+</span></p>
      <div class="hist"><div class="hb">${hist}</div><span class="track two"><i></i></span></div>
      <div class="cls"><span><i class="v0"></i>0–0.50</span><span><i class="v1"></i>0.50–0.75</span><span><i class="v2"></i>0.75–1.00</span><span><i class="v3"></i>&gt; 1.00</span><span>All</span></div>
    </section>
    <section class="pane p-inspect">
      <div class="back">${IC.left}Explore<span>560 of 841</span><b>‹</b><b>›</b></div>
      <div class="tags"><span>#373.1</span><span>Orange County</span><span class="bad">Below adopted LOS</span></div>
      <h3>Reams Rd</h3>
      <div class="ft"><span><small>From</small>Floridian Pl</span><i>→</i><span><small>To</small>Taborfield Ave</span></div>
      <div class="vcc"><div class="vcn"><span><small>Background v/c</small><b>1.23</b></span><i>→</i><span><small>Future v/c</small><b>1.89</b></span><em>Δ +0.659</em></div><span class="vbar"><i></i></span></div>
      <div class="t2"><div class="tile"><small>Functional class</small><b>Major Collector</b></div><div class="tile"><small>Jurisdiction</small><b>Orange County</b></div></div>
      <div class="corr">Corridor · 3 segments</div>
      <p class="lab perf">Performance <span class="pill">PM peak · est.</span><u>Every number, sourced</u></p>
      <div class="t4">
        <div class="tile k k1"><small>Vehicle throughput</small><b><span class="c1">880</span> <em>veh/h</em></b><small>of 1,662 demanded</small></div>
        <div class="tile k k2"><small>Emission rate</small><b><span class="c2">512</span> <em>g/mi</em></b><small>at 15 mph est.</small></div>
        <div class="tile k k3"><small>AADT</small><b><span class="c3">21,558</span> <em>veh/day</em></b><small>station 6009</small></div>
        <div class="tile k k4"><small>Jobs + population</small><b><span class="c4">8,095</span></b><small>7,181 residents · 914 jobs</small></div>
      </div>
    </section>
    <section class="pane p-scn">
      <p class="eyebrow">Scenario planning</p>
      <h3>Where does the money do the most good?</h3>
      <div class="pot"><div class="pt"><span><small>Collected</small><b>$14.2M</b></span><span><small>To level all 175 <em>est.</em></small><b class="dim">$34.4M</b></span></div>
        <span class="pbar"><i></i></span><small>Collected covers <b>41%</b> of the estimate</small></div>
      <div class="stack">
        <div class="pre"><p class="lab">Fee zones <span>collected · need</span></p><div class="zc4">${zoneCards}</div>
          <p class="lab">Strategy</p><div class="seg3"><span class="s-val">Most value</span><span>Worst first</span><span>Most people</span></div>
          <p class="desc">Peak-hour vehicle-hours of delay saved per dollar, best first.</p><div class="run">Run scenario</div></div>
        <div class="post"><p class="lab">Result · Most value <span>each zone spends its own pot</span></p>
          <div class="t4 res">
            <div class="tile"><small>Segments funded</small><b class="r1">${D.run.segments}</b></div>
            <div class="tile"><small>Levelled to capacity</small><b><span class="r2">${D.run.fully}</span> <em>of 175</em></b></div>
            <div class="tile lime"><small>Delay saved</small><b><span class="r3">${fmt(D.run.delay)}</span> <em>veh-h</em></b><small>every peak hour, est.</small></div>
            <div class="tile"><small>CO₂ avoided</small><b><span class="r4">${fmt(D.run.co2)}</span> <em>kg</em></b><small>every peak hour, est.</small></div>
          </div>
          <p class="lab">Which strategy gives the most value?</p><div class="cmp">${cmp}</div></div>
      </div>
    </section>
  </div>
  <p class="sbf"><span>ShareFlow AI 6.0 · 841 CMS segments</span><u>About the data</u></p>
</aside>
<div class="map">
  <div class="tilt">
    <svg class="world-svg" viewBox="0 0 ${W} ${H}">
      <g class="world">
        <path class="cty" d="${D.county}"/>
        <path class="casing" d="${all}"/>
        <g class="roads">${roads}</g>
        <g class="walls">${walls}</g>
        <g class="selg"><path class="s-case" d="${seg('373.1')[1]}"/><path class="s-line" d="${seg('373.1')[1]}"/></g>
      </g>
      <g class="lens"><path class="dim" fill-rule="evenodd" d="M-2000-2000H3000V3000H-2000ZM${cx - R} ${cy}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0Z"/>
        <circle class="ring1" cx="${cx}" cy="${cy}" r="${R + L1}"/><circle class="ring" cx="${cx}" cy="${cy}" r="${R}"/>${bars}<circle class="hub" cx="${cx}" cy="${cy}" r="4"/></g>
    </svg>
    ${barLabels}
    <span class="lbl l-mi" style="${pct(cx, cy + R - 16)}">0.50 mi</span>
    <div class="lbl l-head" style="${pct(cx, cy - R - L1 - 40)}"><p><i></i><b>3</b> segments · <b class="red">2</b> over capacity · avg v/c <b class="yel">0.89</b></p><span class="lu"><i></i><i></i><i></i></span><small>2 parcels · mostly Commercial</small></div>
    <span class="lbl l-road" style="${pct(cx + 12, cy + R + 72)}"><b>4:</b> Alafaya Tr</span>
    <div class="lbl l-reams" style="${pct(W / 2, H / 2 - 30)}"><b><em>373.1:</em> Reams Rd</b><small>Floridian Pl → Taborfield Ave</small></div>
    ${pots}
  </div>
  <div class="ttl"><b>ShareFlow AI</b><p><span class="sub">Future volume / capacity</span><span class="pill cnt">841 of 841 segments</span></p></div>
  <div class="ai">${IC.spark}<span class="ph">Ask ShareFlow AI… e.g. which roads move the most vehicles?</span><span class="q"></span>${IC.lines}${IC.sliders}<i class="send">${IC.send}</i></div>
  <div class="ans"><p class="say">4 fee zones: Zone 4 carries the most over-capacity segments (58 of 253).</p>
    <div class="ah"><b>Transportation Impact Fee zones</b><small>Prop share collected vs. $ to level, by zone</small></div>${answer}</div>
  <div class="rt"><span class="exp">${IC.out}Export</span><div class="tools"><i>${IC.plus}</i><i>${IC.minus}</i><i class="cmpss"><b></b></i><i>${IC.full}</i><i>${IC.locate}</i><i>${IC.layers}</i></div></div>
  <div class="bl"><div class="chips"><span class="fc c-vc"><i></i>V/C</span><span class="fc c-los"><i></i>LOS</span><span class="fc c-aadt"><i></i>AADT</span><span class="fc"><i></i>Lanes</span><span class="fc"><i></i>Speed</span><span class="fc"><i></i>Capacity</span><span class="fc all">${IC.layers}All fields <em>68</em></span></div>
    <div class="legend">${legend}</div></div>
  <div class="br"><span class="tpill">${IC.table}Segments table <em>841</em></span>
    <div class="loc"><p><span>Orange County</span><span>N ↑</span></p><svg viewBox="0 0 ${W} ${H}"><path class="cty" d="${D.county}"/><path class="lr" d="${all}"/><rect class="vr" x="0" y="0" width="0" height="0"/></svg></div></div>
  <div class="pop"><b class="pt">Every number, sourced</b>
    <div class="pr"><small>Vehicle throughput</small><b>880 veh/h</b></div><i class="dash"></i>
    <div class="pr"><small>Formula</small><code>min(Total_Peak, Capacity)</code><small>min(1,662, 880) = 880 veh/h</small></div><i class="dash"></i>
    <div class="pr"><small>Source</small><b>CMS roadway segment tables</b><small>PM peak hour, peak direction</small></div></div>
  <div class="drawer"><span class="grip"></span>
    <div class="dbar"><span class="dseg"><b>All <em>841</em></b><span>Filtered <em>841</em></span><span>Selected <em>0</em></span></span><span class="field ds">${IC.search}Reams Rd</span><span class="edited"><i></i>1 edited <u>Reset all</u></span></div>
    <div class="tbl"><div class="tr th"><span>ID</span><span>Road</span><span class="n">Lanes</span><span class="n">Capacity ✎</span><span class="n">v/c</span><span>LOS</span></div>${rows}</div>
    <p class="dfoot"><b>1–8</b> of 8</p></div>
  <div class="report"><div class="pg p3"></div><div class="pg p2"></div><div class="pg p1"><b>Concurrency Segment LOS Summary</b><small>All segments · 52 pages · 841 segments</small>
    <p class="rg">Reams Rd</p><p class="rl hero"><span>373.1</span><span>Floridian Pl</span><span>Taborfield Ave</span><span>2,000</span><span>C</span></p>${'<p class="rl"><i></i></p>'.repeat(9)}</div></div>
</div>
<span class="cur"><svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 1.5L10 19z"/></svg></span>
</div>`;

    const $ = s => el.querySelector(s), $$ = s => el.querySelectorAll(s);
    const root = $('.sf'), world = $('.world'), cur = $('.cur'), vr = $('.vr');
    // chevrons (peak direction, toward Taborfield Ave as in the app) and node dots on the selected segment
    const line = $('.s-line'), len = line.getTotalLength(), g = $('.selg');
    const P = k => line.getPointAtLength(k);
    for (let k = 1; k < 8; k++) {
      const a = P(len * k / 8), b = P(len * k / 8 + 0.2), deg = Math.atan2(a.y - b.y, a.x - b.x) * 180 / Math.PI;
      g.insertAdjacentHTML('beforeend', `<path class="chev" transform="translate(${a.x.toFixed(2)} ${a.y.toFixed(2)}) rotate(${deg.toFixed(0)})" d="M-.25-.3.05 0-.25.3"/>`);
    }
    [P(0), P(len)].forEach(p => g.insertAdjacentHTML('beforeend', `<circle class="node" cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r=".42"/>`));

    const VIEWS = { county: [W / 2, H / 2, 1], lens: [...D.lens.c, D.lens.z], reams: [...D.reams.c, D.reams.z] };
    function view(name) {
      const [x, y, z] = VIEWS[name];
      root.dataset.view = name;
      world.style.transform = `translate(${W / 2 - z * x}px, ${H / 2 - z * y}px) scale(${z})`;
      Object.entries({ x: x - W / 2 / z, y: y - H / 2 / z, width: W / z, height: H / z }).forEach(([k, v]) => vr.setAttribute(k, v.toFixed(1)));
    }
    function point(target) {   // the cursor goes to the middle of an element (percent of the stage, so a resize keeps it close)
      const r = target.getBoundingClientRect(), b = el.getBoundingClientRect();
      cur.style.left = ((r.left + r.width / 2 - b.left) / b.width * 100).toFixed(2) + '%';
      cur.style.top = ((r.top + r.height / 2 - b.top) / b.height * 100).toFixed(2) + '%';
    }
    const T = {   // text the scenes change, with the value every scene starts from
      sub: [$('.sub'), 'Future volume / capacity'], cnt: [$('.cnt'), '841 of 841 segments'], q: [$('.q'), ''],
      seg: [$('.n-seg'), '841'], mi: [$('.n-mi'), '1,106'], over: [$('.n-over'), '175'], avg: [$('.n-avg'), '0.76'],
      sel: [$('.field.sel span'), 'V/C ratio · future'],
      cap: [$('.hero .cap'), '880'], vc: [$('.hero .vcv'), '1.89'], los: [$('.hero .los'), 'F'],
      r1: [$('.r1'), String(D.run.segments)], r2: [$('.r2'), String(D.run.fully)], r3: [$('.r3'), fmt(D.run.delay)], r4: [$('.r4'), fmt(D.run.co2)],
    };
    const potEls = [...$$('.potc b')], zoneEls = [...$$('.zv')];
    function reset(color = 'vc', chip = color) {
      Object.values(T).forEach(([n, v]) => { n.textContent = v; });
      potEls.forEach((n, i) => { n.textContent = money(ZONES[i].got); });
      zoneEls.forEach((n, i) => { n.textContent = money(ZONES[i].got); });
      $('.hero .los').className = 'los losF';
      Object.assign(root.dataset, { color, chip, pane: 'explore' });
      view('county');
    }
    const set = (k, v) => () => { root.dataset[k] = v; };

    return [
      { length: 6500, enter(t) {   // 1. Every road, every field
        reset('none', 'vc');
        ['seg', 'mi', 'over'].forEach(k => { T[k][0].textContent = '0'; });
        T.avg[0].textContent = '0.00';
        t.at(300, set('color', 'vc'));
        t.count(500, T.seg[0], 0, D.sum.n, 900);
        t.count(650, T.mi[0], 0, D.sum.mi, 900);
        t.count(800, T.over[0], 0, D.sum.over, 900);
        t.count(800, T.avg[0], 0, D.sum.avg, 900, v => v.toFixed(2));
        [['los', 'Future level of service', 'LOS · future', 2100], ['aadt', 'Annual average daily traffic', 'AADT', 3300],
          ['vc', 'Future volume / capacity', 'V/C ratio · future', 4500]].forEach(([k, s, pick, ms]) =>
          t.at(ms, () => { Object.assign(root.dataset, { color: k, chip: k }); T.sub[0].textContent = s; T.sel[0].textContent = pick; }));
        t.step(5200, 'all');
      } },
      { length: 7000, enter(t) {   // 2. Brush the map with a lens
        reset();
        t.at(200, () => view('lens'));
        t.at(300, () => point($('.lc-cap')));
        t.step(1100, 'cur');
        t.step(1500, 'grab');
        t.at(1700, () => point($('.tilt')));
        t.step(2500, 'ring');
        t.step(2850, 'rim');
        t.step(3300, 'head');
        t.step(3700, 'lres');
      } },
      { length: 7500, enter(t) {   // 3. Every number, with its source
        reset();
        t.at(150, () => view('reams'));
        t.step(700, 'sel');
        t.at(900, set('pane', 'inspect'));
        [['c1', 880], ['c2', 512], ['c3', 21558], ['c4', 8095]].forEach(([c, v], i) => {
          t.step(1700 + i * 450, 'k' + (i + 1));
          t.count(1700 + i * 450, $('.' + c), 0, v, 700);
        });
        t.step(4300, 'pop');
      } },
      { length: 8000, enter(t) {   // 4. Plan where money goes
        reset('vc', 'scn');
        t.at(0, () => { root.dataset.pane = 'scn'; T.sub[0].textContent = 'Scenario planning · Most value'; T.cnt[0].textContent = '175 over capacity'; });
        t.step(200, 'tilt');
        t.step(900, 'walls');
        t.at(1300, () => point($('.run')));
        t.step(1400, 'strat');
        t.step(1500, 'cur');
        t.step(2500, 'press');
        t.step(2700, 'funded');
        potEls.forEach((n, i) => t.count(2700, n, ZONES[i].got, 0, 1300, money));
        zoneEls.forEach((n, i) => t.count(2700, n, ZONES[i].got, 0, 1300, money));
        t.step(4200, 'results');
        t.count(4300, T.r1[0], 0, D.run.segments, 700);
        t.count(4300, T.r2[0], 0, D.run.fully, 700);
        t.count(4300, T.r3[0], 0, D.run.delay, 900);
        t.count(4300, T.r4[0], 0, D.run.co2, 900);
        t.step(5600, 'compare');
      } },
      { length: 6500, enter(t) {   // 5. Ask the map
        reset();
        t.step(200, 'typing');
        const end = t.type(300, T.q[0], 'compare the fee zones', 22);
        t.step(end + 150, 'send');
        t.at(end + 450, () => { Object.assign(root.dataset, { color: 'zone', chip: 'zone' }); T.sub[0].textContent = T.sel[0].textContent = 'Fee zone'; });
        t.step(end + 650, 'answer');
      } },
      { length: 7500, enter(t) {   // 6. Edit a cell, print the report
        reset();
        t.at(100, () => view('reams'));
        t.step(300, 'sel');
        t.step(500, 'drawer');
        t.at(1000, () => point($('.hero .cap')));
        t.step(1100, 'cur');
        t.step(1700, 'cell');
        const end = t.type(1800, T.cap[0], '2000', 9);
        t.at(end + 300, () => {
          T.cap[0].textContent = '2,000'; T.los[0].textContent = 'C'; T.los[0].className = 'los losC'; T.over[0].textContent = '174';
        });
        t.step(end + 300, 'edited');
        t.count(end + 300, T.vc[0], 1.89, 0.83, 500, v => v.toFixed(2));
        t.at(end + 1100, () => point($('.exp')));
        t.step(end + 1900, 'export');
        t.step(end + 2300, 'report');
      } },
    ];
  }

  // without the kit or the data the stage stays empty and the page still reads (spec: missing pieces are fine)
  const go = () => window.MockKit && window.SF_MOCK && MockKit.define('shareflow', build);
  // the data file may be listed after this one; MockKit.define needs it at build time
  if (window.SF_MOCK) go(); else addEventListener('DOMContentLoaded', go, { once: true });
})();
