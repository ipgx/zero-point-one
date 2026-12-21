/* index.html cover: the regional model's roads (data/cover.js) drawn as one living network.
   js/network.js turns the roads into a graph and finds the fastest path from one place to every road; this file draws it.
   The roads appear in the order they are reached, so the growing edge is a line of equal travel time. A road is as thick as
   the cube root of what drains through it (Murray's law, the rule that sizes blood vessels), so the trunk draws itself.
   Then lights ride the paths: rings of equal travel time that gather at the root and spread out again.
   Views: paths, pressure (county segments by volume to capacity) and downtown (js/cover-iso.js, MapLibre, loaded when asked for).
   Colors come from the page tokens and follow the bone / deep switch. With reduced motion the finished drawing appears at once. */
(function () {
  const box = document.getElementById('cv-map');
  if (!box || !window.Network) return;
  const root = document.documentElement, reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const sec = box.closest('.cv'), marks = $('.cv-marks', sec), text = $('.cv-text', sec);
  const out = { place: $('#cv-place'), min: $('#cv-min'), unit: $('#cv-unit'), ms: $('#rd-ms') };
  const views = $$('[data-view]', $('.cv-key', sec)), froms = $$('[data-at]', sec);
  const KX = 0.88, LEVELS = 12, HALO = 5, GROW = 9.5, REGROW = 5, BEAT = 15;  // x shrink at this latitude; line weights; first level with a halo; seconds to grow, to regrow, and for one ring to cross the region
  // water and places, for bearings only: [name, lon, lat, kind]. The lakes are the holes the roads leave.
  const GEO = [['Atlantic Ocean', -80.43, 28.43, 'water far'], ['Lake Apopka', -81.625, 28.625, 'water'], ['Lake George', -81.6, 29.285, 'water'],
    ['Lake Toho', -81.385, 28.2, 'water far'], ['Green Swamp', -81.98, 28.38, 'water far'],
    ['Ocala', -82.14, 29.187, 'town left'], ['Daytona Beach', -81.023, 29.211, 'town left'], ['Lakeland', -81.95, 28.04, 'town left'], ['Melbourne', -80.608, 28.084, 'town']];
  const add = (tag, attrs) => new Promise((ok, no) => document.head.append(Object.assign(document.createElement(tag), attrs, { onload: ok, onerror: no })));
  const ease = p => (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);

  const canvas = name => { const c = box.appendChild(document.createElement('canvas')); c.className = 'cv-c cv-c--' + name; return c.getContext('2d'); };
  const gh = canvas('halo'), gb = canvas('base'), gl = canvas('life'), gv = canvas('vc');  // the glow of the trunk; the roads; the growing edge and the lights; volume to capacity

  // ── Colors: the page's own ground, figure and two lights ──────────────
  const ink = document.createElement('canvas').getContext('2d');
  const rgb = c => { ink.fillStyle = c; const s = ink.fillStyle; return s[0] === '#' ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) : s.match(/[\d.]+/g).slice(0, 3).map(Number); };
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  function palette() {
    const css = getComputedStyle(root), tok = n => rgb(css.getPropertyValue(n).trim());
    const bg = tok('--bg'), fg = tok('--fg'), glow = tok('--glow'), red = tok('--red'), mute = tok('--mute'), deep = root.dataset.mode !== 'figure';
    const col = [`rgba(${fg},${deep ? 0.13 : 0.17})`];  // level 0: roads that no fastest path uses
    for (let L = 1; L <= LEVELS; L++) {
      const t = (L - 1) / (LEVELS - 1), a = ((deep ? 0.3 : 0.44) + (deep ? 0.7 : 0.56) * Math.min(1, t * 2.6)).toFixed(2);
      col[L] = `rgba(${deep ? (t < 0.45 ? mix(fg, glow, t * 1.5) : mix(mix(fg, glow, 0.68), [255, 255, 255], (t - 0.45) * 1.5)) : fg},${a})`;
    }
    return { deep, col, halo: `rgba(${glow},.034)`, front: deep ? `rgba(${mix(glow, [255, 255, 255], 0.6)},.9)` : `rgba(${red},.9)`,
      spark: deep ? `rgba(${mix(glow, [255, 255, 255], 0.55)},.95)` : `rgba(${red},.95)`, tail: deep ? `rgba(${glow},.5)` : `rgba(${red},.45)`,
      vc: [`rgba(${mix(bg, fg, 0.34)},1)`, `rgba(${mute},1)`, `rgba(${fg},1)`, `rgba(${red},1)`], hot: `rgba(${red},.16)` };
  }
  const vcClass = v => (v < 0.5 ? 0 : v < 0.85 ? 1 : v < 1.005 ? 2 : 3);  // v/c carries two decimals: 1.00 is at capacity, 1.01 is over

  // ── State ────────────────────────────────────────────────────────────
  let G, T, P, W, H, S, OX, OY, SX, SY, wid = [], soft = 1, lit = [];  // graph, tree, palette; box size; pixels per unit and origin; node positions; line widths, halo scale and the trunk paths that glow
  let seq, when, lev, tmax, ptr = 0, tip = 0, gt = 0, dur = GROW, phase = 'wait', waves = [], rootName = 'downtown Orlando';
  let raf = 0, last = 0, onScreen = true, spots = [], spot = 0;  // study sites: each lights up as the growing edge reaches it
  let hover = null, tag;  // the fastest path from the pointer to the root, and the label that says its minutes
  const place = (lon, lat) => [OX + lon * 1e4 * KX * S, OY - lat * 1e4 * S];
  const unplace = (x, y) => [(x - OX) / (KX * S) / 1e4, (OY - y) / S / 1e4];

  // ── Layout: the region sits in the part of the screen the type leaves clear ──
  function layout() {
    W = box.clientWidth; H = box.clientHeight;
    const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(7e6 / (W * H))), b = window.COVER.meta.bbox, bw = (b[2] - b[0]) * 1e4 * KX, bh = (b[3] - b[1]) * 1e4;  // d: at most about 7 million pixels a canvas
    [gh, gb, gl, gv].forEach(g => { g.canvas.width = Math.round(W * d); g.canvas.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0); g.lineCap = g.lineJoin = 'round'; });
    const bar = ($('.bar') || {}).offsetHeight || 0, wide = innerWidth > 1000;  // the break in css/cover.css
    let cx, cy;
    if (wide) { S = Math.min(W * 0.64 / bw, H * 1.12 / bh); cx = W * 0.575; cy = H * 0.53; }  // the region bleeds a little off the top and bottom
    else { const room = Math.max(200, text.getBoundingClientRect().top - box.getBoundingClientRect().top - bar + 56); S = Math.min(W * 1.04 / bw, room / bh); cx = W / 2; cy = bar + room / 2; }
    OX = cx - (b[0] + b[2]) / 2 * 1e4 * KX * S; OY = cy + (b[1] + b[3]) / 2 * 1e4 * S;
    SX = new Float32Array(G.N); SY = new Float32Array(G.N);
    for (let n = 0; n < G.N; n++) { SX[n] = OX + G.x[n] * KX * S; SY[n] = OY - G.y[n] * S; }
    const k = Math.max(0.55, Math.min(1.25, (bh * S / 900) ** 0.7)), thin = 0.5 * k, thick = 5.4 * k;
    wid = [0.5 * k]; soft = Math.max(0.4, Math.min(1.2, S / 0.0486));  // halo size against the drawing's scale on a 1440 px screen
    for (let L = 1; L <= LEVELS; L++) wid[L] = thin + (thick - thin) * (L - 1) / (LEVELS - 1);
  }

  // ── Drawing ──────────────────────────────────────────────────────────
  function stroke(from, to) {  // roads seq[from .. to) at their final weight
    const paths = [];
    for (let i = from; i < to; i++) {
      const e = seq[i], L = lev[e], x0 = SX[G.a[e]], y0 = SY[G.a[e]], x1 = SX[G.b[e]], y1 = SY[G.b[e]], p = paths[L] || (paths[L] = new Path2D());
      p.moveTo(x0, y0); p.lineTo(x1, y1);
      if (L >= HALO) { const h = lit[L] || (lit[L] = new Path2D()); h.moveTo(x0, y0); h.lineTo(x1, y1); }
    }
    paths.forEach((p, L) => { gb.strokeStyle = P.col[L]; gb.lineWidth = wid[L]; gb.stroke(p); });
  }
  // The glow of the trunk roads is redrawn whole each time, one path a level: drawn piece by piece, the pieces would overlap and brighten.
  function halo() {
    gh.clearRect(0, 0, W, H);
    if (!P.deep) return;
    gh.globalCompositeOperation = 'lighter'; gh.strokeStyle = P.halo;
    lit.forEach((p, L) => [2.4, 4.4, 7.5, 12].forEach(k => { gh.lineWidth = Math.min(wid[L], wid[8]) * k * soft; gh.stroke(p); }));  // four soft steps stand in for a blur
  }
  function drawRoads() { gb.clearRect(0, 0, W, H); lit = []; if (seq) stroke(0, ptr); halo(); }
  function drawPressure() {
    gv.clearRect(0, 0, W, H);
    const paths = [0, 1, 2, 3].map(() => new Path2D());
    window.COVER.walls.forEach(w => {
      const p = paths[vcClass(w.vc)], a = w.line;
      for (let i = 0, x = 0, y = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; p[i ? 'lineTo' : 'moveTo'](OX + x / 10 * KX * S, OY - y / 10 * S); }  // walls are stored in 1e-5 degree
    });
    const k = wid[0] / 0.5;
    if (P.deep) { gv.globalCompositeOperation = 'lighter'; gv.strokeStyle = P.hot; gv.lineWidth = 7 * k; gv.stroke(paths[3]); gv.globalCompositeOperation = 'source-over'; }
    paths.forEach((p, c) => { gv.strokeStyle = P.vc[c]; gv.lineWidth = [0.9, 1.1, 1.4, 2][c] * k; gv.stroke(p); });
  }
  function clock(t, done) {
    const min = String(Math.round(t)), unit = done ? `minutes to the farthest road from ${rootName}` : `minutes out from ${rootName}`;
    if (out.min.textContent !== min) out.min.textContent = min;  // written only when it changes, not every frame
    if (out.unit.textContent !== unit) out.unit.textContent = unit;
  }

  // ── Marks: the root, the study sites and a few names, as HTML over the drawing ──
  function mark() {
    const at = (el, [x, y]) => { el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`; };
    if (!marks.firstChild) {
      marks.innerHTML = '<span class="cv-root"><i></i></span>'
        + (window.STUDIES || []).map(s => `<i class="cv-site" data-at="${s.lng},${s.lat}"></i>`).join('')
        + GEO.map(([name, lon, lat, kind]) => `<span class="cv-geo cv-geo--${kind.replace(/ /g, ' cv-geo--')}" data-at="${lon},${lat}"><b>${name}</b></span>`).join('');
      spots = $$('.cv-site', marks).map(el => ({ el, node: Network.nearest(G, ...el.dataset.at.split(',').map(Number)).node }));
      tag = marks.appendChild(Object.assign(document.createElement('span'), { className: 'cv-tip micro', hidden: true }));
    }
    $$('[data-at]', marks).forEach(el => at(el, place(...el.dataset.at.split(',').map(Number))));
    if (T) at(marks.firstChild, [SX[T.root], SY[T.root]]);
  }

  // ── A tree from one root, then the order and weight in which its roads are drawn ──
  function plant(node, name) {
    T = Network.tree(G, node);
    rootName = name;
    const top = Math.cbrt(T.flow[node]);
    when = new Float32Array(G.E).fill(Infinity); lev = new Uint8Array(G.E); tmax = 0;
    for (let i = 1; i < T.order.length; i++) {
      const n = T.order[i], e = T.via[n];
      when[e] = T.time[n]; lev[e] = 1 + Math.round((LEVELS - 1) * Math.cbrt(T.flow[n]) / top);
      if (T.time[n] > tmax) tmax = T.time[n];
    }
    // a road no fastest path uses appears once both its ends are reached; the few pieces nothing reaches come last
    for (let e = 0; e < G.E; e++) if (!lev[e]) { const t = Math.max(T.time[G.a[e]], T.time[G.b[e]]); when[e] = t < Infinity ? t : tmax; }
    seq = Uint32Array.from({ length: G.E }, (_, e) => e).sort((p, q) => when[p] - when[q]);
    out.place.textContent = name;
    froms.forEach(b => b.setAttribute('aria-pressed', b.dataset.name === name));
  }
  function grow(seconds) {
    ptr = tip = gt = spot = 0; dur = seconds; waves = []; lit = [];
    [gh, gb, gl].forEach(g => g.clearRect(0, 0, W, H));
    mark();
    spots.sort((a, b) => T.time[a.node] - T.time[b.node]).forEach(s => s.el.classList.toggle('on', reduce.matches));
    if (reduce.matches) { ptr = seq.length; drawRoads(); clock(tmax, true); phase = 'rest'; return; }
    phase = 'grow';
    wake();
  }

  // ── Lights: a ring of equal travel time, each light on its own fastest path ──
  function wave(outward, delay) {
    const count = innerWidth > 1000 ? 240 : 110, parts = [], far = () => T.order[1 + (Math.random() * (T.order.length - 1) | 0)];
    for (let k = 0; k < count; k++) {
      let n = far(), m = far();
      if (T.time[m] > T.time[n]) n = m;  // the farther of two draws: more lights start out at the edge of the region
      const path = [n];
      while (n !== T.root) { const e = T.via[n]; n = G.a[e] === n ? G.b[e] : G.a[e]; path.push(n); }
      parts.push({ path, i: outward ? path.length - 2 : 0, x: NaN, y: 0 });
    }
    return { outward, t: outward ? 0 : tmax, delay, parts };
  }
  function lights(dt) {
    gl.clearRect(0, 0, W, H);
    const tm = T.time, r = Math.max(1.2, wid[1] * 3), tails = new Path2D(), heads = new Path2D();
    waves.forEach((w, k) => {
      if ((w.delay -= dt) > 0) return;
      w.t += (w.outward ? 1 : -1) * tmax / BEAT * dt;
      if (w.t < 0 || w.t > tmax) { waves[k] = wave(w.outward, 0.6); return; }
      w.parts.forEach(q => {
        const p = q.path;
        if (w.t > tm[p[0]]) return;  // not yet picked up on the way in, or already home on the way out
        let i = q.i;
        if (w.outward) while (i > 0 && tm[p[i]] < w.t) i--; else while (i < p.length - 2 && tm[p[i + 1]] > w.t) i++;
        q.i = i;
        const a = p[i], b = p[i + 1], f = (tm[a] - w.t) / (tm[a] - tm[b] || 1), x = SX[a] + (SX[b] - SX[a]) * f, y = SY[a] + (SY[b] - SY[a]) * f;
        if (q.x !== q.x) { q.x = x; q.y = y; }
        q.x += (x - q.x) * 0.22; q.y += (y - q.y) * 0.22;  // the tail follows the head: longer where the road is fast
        tails.moveTo(q.x, q.y); tails.lineTo(x, y);
        heads.moveTo(x + r, y); heads.arc(x, y, r, 0, 6.3);
      });
    });
    gl.globalCompositeOperation = P.deep ? 'lighter' : 'source-over';
    gl.strokeStyle = P.tail; gl.lineWidth = r * 1.5; gl.stroke(tails);
    gl.fillStyle = P.spark; gl.fill(heads);
    trace();
  }
  function trace() {  // the hovered path, in ember, over whatever else the lights canvas holds
    if (!hover) return;
    gl.globalCompositeOperation = 'source-over'; gl.strokeStyle = P.vc[3]; gl.lineWidth = Math.max(1.8, wid[1] * 4);
    gl.beginPath(); hover.forEach((n, i) => gl[i ? 'lineTo' : 'moveTo'](SX[n], SY[n])); gl.stroke();
  }

  // ── The loop: runs only while the cover is on screen, the tab is visible and something moves ──
  const moving = () => onScreen && !document.hidden && sec.dataset.view !== 'downtown' && (phase === 'grow' || phase === 'live');
  function tick(now) {
    raf = 0;
    if (!moving()) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (phase === 'grow') {
      gt += dt;
      const p = Math.min(1, gt / dur), t = tmax * ease(p), band = tmax * 0.035;
      let end = ptr;
      while (end < seq.length && when[seq[end]] <= t) end++;
      stroke(ptr, end); ptr = end; halo();
      while (tip < ptr && when[seq[tip]] < t - band) tip++;
      gl.clearRect(0, 0, W, H);  // the growing edge: the roads reached in the last few minutes, lit
      const edge = new Path2D();
      for (let i = tip; i < ptr; i++) { const e = seq[i]; if (lev[e]) { edge.moveTo(SX[G.a[e]], SY[G.a[e]]); edge.lineTo(SX[G.b[e]], SY[G.b[e]]); } }
      gl.globalCompositeOperation = P.deep ? 'lighter' : 'source-over'; gl.strokeStyle = P.front; gl.lineWidth = wid[1] * 2.4; gl.stroke(edge);
      while (spot < spots.length && (T.time[spots[spot].node] <= t || p >= 1)) spots[spot++].el.classList.add('on');
      clock(t, p >= 1);
      if (p >= 1) { stroke(ptr, seq.length); ptr = seq.length; halo(); gl.clearRect(0, 0, W, H); phase = 'live'; waves = [0, 1, 2, 3].map(k => wave(k % 2 > 0, 1.2 + k * BEAT / 4)); }  // two rings on the way in, two on the way out
    } else lights(dt);
    raf = requestAnimationFrame(tick);
  }
  function wake() { if (!raf && moving()) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  // ── Controls ─────────────────────────────────────────────────────────
  function reroot(node, name) { point(); plant(node, name); grow(REGROW); }
  froms.forEach(b => {
    b.dataset.name = b.dataset.name || b.textContent;
    b.addEventListener('click', () => { if (!G) return; if (sec.dataset.view === 'downtown') show('paths'); reroot(Network.nearest(G, ...b.dataset.at.split(',').map(Number)).node, b.dataset.name); });
  });
  // a click anywhere on the drawing grows it again from the nearest road
  sec.addEventListener('click', e => {
    if (!G || e.target.closest('a, button, .cv-key') || !getSelection().isCollapsed || sec.dataset.view === 'downtown') return;
    const r = box.getBoundingClientRect(), [lon, lat] = unplace(e.clientX - r.left, e.clientY - r.top), hit = Network.nearest(G, lon, lat);
    if (hit.metres > 5000) return;
    const lonlat = [G.x[hit.node] / 1e4, G.y[hit.node] / 1e4];
    const near = froms.find(b => { const [x, y] = b.dataset.at.split(',').map(Number); return Math.hypot((x - lonlat[0]) * KX, y - lonlat[1]) < 0.05; });  // about 5 km
    reroot(hit.node, near ? near.dataset.name : `${lonlat[1].toFixed(3)}° N, ${(-lonlat[0]).toFixed(3)}° W`);
  });
  // the pointer asks a question of the drawing: how long from here, and by which roads
  function point(e) {
    const was = hover;
    hover = null;
    if (e && e.pointerType === 'mouse' && T && (phase === 'live' || phase === 'rest') && sec.dataset.view !== 'downtown' && !e.target.closest('a, button, .cv-key, .cv-text')) {
      const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, hit = Network.nearest(G, ...unplace(x, y));
      if (hit.metres < 3000 && T.time[hit.node] < Infinity) {
        hover = [hit.node];
        for (let n = hit.node; n !== T.root;) { const via = T.via[n]; n = G.a[via] === n ? G.b[via] : G.a[via]; hover.push(n); }
        tag.textContent = `${Math.round(T.time[hit.node])} min to ${rootName}`;
        tag.hidden = false;
        tag.style.translate = `${x > W - 230 ? x - tag.offsetWidth - 28 : x}px ${y}px`;
      }
    }
    if (tag) tag.hidden = !hover;
    if (phase === 'rest' && (hover || was)) { gl.clearRect(0, 0, W, H); trace(); }  // nothing else redraws the lights canvas when motion is reduced
  }
  sec.addEventListener('pointermove', point);
  sec.addEventListener('pointerleave', () => point());
  let iso;  // the downtown view, made on first use
  function show(view) {
    sec.dataset.view = view;
    views.forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
    if (view === 'downtown') {
      iso = iso || add('script', { src: 'js/cover-iso.js' }).then(() => window.CoverIso(window.COVER, () => ({ center: unplace(W / 2, H / 2), zoom: Math.log2(1e4 * KX * S * 360 / 512) })));  // MapLibre's zoom for this drawing's scale
      iso.then(m => m && sec.dataset.view === 'downtown' && m.enter()).catch(e => { console.warn('downtown view:', e && (e.message || e.type)); show('pressure'); });
    } else if (iso) iso.then(m => m && m.leave()).catch(() => {});
    wake();
  }
  views.forEach(b => b.addEventListener('click', () => show(b.dataset.view)));

  // ── Start after the first paint, so the data never holds up the page ──
  document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(() => setTimeout(() => {
    add('script', { src: 'data/cover.js' }).then(() => {
      const t0 = performance.now();
      G = Network.build(window.COVER);
      P = palette();
      layout();
      const home = froms.find(b => b.getAttribute('aria-pressed') === 'true') || froms[0];
      plant(Network.nearest(G, ...home.dataset.at.split(',').map(Number)).node, home.dataset.name);
      out.ms.textContent = Math.round(performance.now() - t0);  // the first time: building the graph and the search
      drawPressure();
      root.classList.add('cv-ready');
      grow(GROW);
      let wait = 0;
      new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(() => { if (box.clientWidth !== W || box.clientHeight !== H) { layout(); drawRoads(); drawPressure(); mark(); } }, 120); }).observe(box);
      new IntersectionObserver(([en]) => { onScreen = en.isIntersecting; wake(); }).observe(sec);
      document.addEventListener('visibilitychange', wake);
      new MutationObserver(() => { P = palette(); drawRoads(); drawPressure(); }).observe(root, { attributes: true, attributeFilter: ['data-mode'] });
    }).catch(e => { console.warn('cover:', e && (e.message || e.type)); out.unit.textContent = 'the roads did not load'; });
  }, 60)));
})();
