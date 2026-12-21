/* index.html opening, "geoglyph": the regional model's roads (data/cover.js, CFRPM v7 2025 base) carved into sand in the
   order a shortest-path search from downtown Orlando reaches them; then the county segments with a v/c on file warm up.
   One fragment shader lights the grooves with a slow sun. Without WebGL2 the finished carving is drawn once in 2D;
   with reduced motion it is shown finished and still. It only animates while on screen, and Pause stops it. */
(function () {
  'use strict';
  const box = document.getElementById('cv-map');
  if (!box) return;
  const root = document.documentElement, hero = box.parentNode;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ORIGIN = [-81.379, 28.541];            // downtown Orlando, the search's source (the same point tools/cover.py uses)
  const STEP = 150, SNAP = 25, DETOUR = 1.3;   // metres per drawn piece; junction snap, m; stand-in detour for roads the search can't reach
  const CLASSES = ['local', 'collector', 'arterial', 'freeway'];  // drawing order: big roads on top
  const WIDTH = { freeway: 2.2, arterial: 1.45, collector: 1, local: .72 };  // groove width, css px, region view
  const HEAT = [64, 128, 191, 255];            // v/c under 0.5, to 0.85, to 1.0, over 1.0 (the key's breaks)
  const CARVE = 9000, WARM = 2600, MILE = 1609.344;
  const $ = s => hero.querySelector(s);

  // ── Geometry ─────────────────────────────────────────────────────────
  const merc = (lon, lat) => [(lon + 180) / 360, (1 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / Math.PI) / 2];
  const metres = (x0, y0, x1, y1) => Math.hypot((x1 - x0) * 111320 * Math.cos((y0 + y1) * Math.PI / 360), (y1 - y0) * 110540);  // lon/lat in

  // The search: chains become a graph (shared vertices are junctions), Dijkstra from the vertex nearest the origin.
  function network(C) {
    const id = new Map(), X = [], Y = [];
    const node = (x, y) => { const k = (x + 2e6) * 4e6 + (y + 2e6); let i = id.get(k); if (i === undefined) { i = X.length; id.set(k, i); X.push(x / 1e4); Y.push(y / 1e4); } return i; };
    const chains = [];
    for (const g of C.roads) for (const l of g.lines) {
      const n = [];
      for (let i = 0, x = 0, y = 0; i < l.length; i += 2) n.push(node(x += l[i], y += l[i + 1]));
      chains.push({ cls: g.cls, n });
    }
    const eu = [], ev = [], ew = [], deg = new Int32Array(X.length);
    const edge = (u, v, w) => { eu.push(u); ev.push(v); ew.push(w); deg[u]++; deg[v]++; };
    for (const c of chains) for (let i = 1; i < c.n.length; i++) { const a = c.n[i - 1], b = c.n[i]; if (a !== b) edge(a, b, metres(X[a], Y[a], X[b], Y[b])); }

    // Simplifying the chains can drop the vertex where a side road meets a through road: a dead end within SNAP metres of
    // another road's segment is joined to both ends of that segment, through the point where it meets it.
    const CELL = .004, grid = new Map(), segs = eu.length, kx = 111320 * Math.cos(28.6 * Math.PI / 180), ky = 110540;
    for (let s = 0; s < segs; s++) {
      const a = eu[s], b = ev[s];
      for (let i = Math.floor(Math.min(X[a], X[b]) / CELL); i <= Math.floor(Math.max(X[a], X[b]) / CELL); i++)
        for (let j = Math.floor(Math.min(Y[a], Y[b]) / CELL); j <= Math.floor(Math.max(Y[a], Y[b]) / CELL); j++) {
          const k = i * 1e5 + j, list = grid.get(k);
          if (list) list.push(s); else grid.set(k, [s]);
        }
    }
    let snapped = 0;
    for (let e = 0; e < X.length; e++) {
      if (deg[e] !== 1) continue;
      const ci = Math.floor(X[e] / CELL), cj = Math.floor(Y[e] / CELL);
      let best = SNAP, bs = -1, bt = 0;
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const s of grid.get(i * 1e5 + j) || []) {
        const a = eu[s], b = ev[s];
        if (a === e || b === e) continue;
        const ax = (X[a] - X[e]) * kx, ay = (Y[a] - Y[e]) * ky, dx = (X[b] - X[a]) * kx, dy = (Y[b] - Y[a]) * ky;
        const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(ax + t * dx, ay + t * dy);
        if (d < best) { best = d; bs = s; bt = t; }
      }
      if (bs >= 0) { edge(e, eu[bs], best + bt * ew[bs]); edge(e, ev[bs], best + (1 - bt) * ew[bs]); snapped++; }
    }

    // adjacency, then Dijkstra with a binary heap (stale entries are skipped)
    const n = X.length, m = eu.length, start = new Int32Array(n + 1), adj = new Int32Array(2 * m), wt = new Float64Array(2 * m);
    for (let i = 0; i < m; i++) { start[eu[i] + 1]++; start[ev[i] + 1]++; }
    for (let i = 0; i < n; i++) start[i + 1] += start[i];
    const fill = start.slice(0, n);
    for (let i = 0; i < m; i++) { let k = fill[eu[i]]++; adj[k] = ev[i]; wt[k] = ew[i]; k = fill[ev[i]]++; adj[k] = eu[i]; wt[k] = ew[i]; }
    let src = 0, near = Infinity;
    for (let i = 0; i < n; i++) { const d = metres(X[i], Y[i], ORIGIN[0], ORIGIN[1]); if (d < near) { near = d; src = i; } }
    const dist = new Float64Array(n).fill(Infinity), hd = [], hn = [];
    const push = (d, v) => {
      let i = hd.length; hd.push(d); hn.push(v);
      while (i) { const p = (i - 1) >> 1; if (hd[p] <= d) break; hd[i] = hd[p]; hn[i] = hn[p]; i = p; }
      hd[i] = d; hn[i] = v;
    };
    dist[src] = 0; push(0, src);
    while (hd.length) {
      const d = hd[0], u = hn[0], ld = hd.pop(), lv = hn.pop(), len = hd.length;
      if (len) {  // sift the last entry down from the top
        let i = 0;
        for (;;) { let c = 2 * i + 1; if (c >= len) break; if (c + 1 < len && hd[c + 1] < hd[c]) c++; if (hd[c] >= ld) break; hd[i] = hd[c]; hn[i] = hn[c]; i = c; }
        hd[i] = ld; hn[i] = lv;
      }
      if (d > dist[u]) continue;
      for (let k = start[u]; k < start[u + 1]; k++) { const v = adj[k], nd = d + wt[k]; if (nd < dist[v]) { dist[v] = nd; push(nd, v); } }
    }
    // self-check: once settled, no edge between two reached vertices can shorten either one's distance
    let bad = 0, reached = 0, dmax = 0;
    for (let i = 0; i < m; i++) if (dist[eu[i]] < Infinity && dist[ev[i]] < Infinity && Math.abs(dist[eu[i]] - dist[ev[i]]) > ew[i] + 1e-6) bad++;
    for (let i = 0; i < n; i++) if (dist[i] < Infinity) { reached++; dmax = Math.max(dmax, dist[i]); }
    console.assert(dist[src] === 0 && reached > .9 * n, 'geoglyph: the search reaches most of the network', reached, n);
    // shortcut: fragments the search can't reach are timed by straight-line distance; snap them properly if a gap ever shows
    for (let i = 0; i < n; i++) if (dist[i] === Infinity) dist[i] = Math.min(dmax, DETOUR * metres(X[i], Y[i], ORIGIN[0], ORIGIN[1]));

    // drawn pieces, each with the moment the front reaches it (0..254 of the longest distance), grouped by class and moment
    const MX = new Float64Array(n), MY = new Float64Array(n);
    for (let i = 0; i < n; i++) [MX[i], MY[i]] = merc(X[i], Y[i]);
    const length = new Float64Array(256), raw = {};
    CLASSES.forEach(c => { raw[c] = { b: [], xy: [] }; });
    for (const c of chains) {
      const P = raw[c.cls];
      for (let i = 1; i < c.n.length; i++) {
        const a = c.n[i - 1], b = c.n[i];
        if (a === b) continue;
        const L = metres(X[a], Y[a], X[b], Y[b]), k = Math.max(1, Math.ceil(L / STEP)), da = dist[a], db = dist[b];
        for (let j = 0; j < k; j++) {
          const s0 = j / k, s1 = (j + 1) / k, q = Math.min(254, Math.floor(Math.min(da + s0 * L, db + (1 - s1) * L) / dmax * 255));
          P.b.push(q);
          P.xy.push(MX[a] + (MX[b] - MX[a]) * s0, MY[a] + (MY[b] - MY[a]) * s0, MX[a] + (MX[b] - MX[a]) * s1, MY[a] + (MY[b] - MY[a]) * s1);
          length[q] += L / k;
        }
      }
    }
    const per = {};
    for (const c of CLASSES) {  // counting sort by moment
      const { b, xy } = raw[c], at = new Int32Array(256), out = new Float32Array(xy.length);
      b.forEach(q => at[q + 1]++);
      for (let q = 0; q < 255; q++) at[q + 1] += at[q];
      const put = at.slice();
      b.forEach((q, i) => { const o = put[q]++ * 4; out[o] = xy[i * 4]; out[o + 1] = xy[i * 4 + 1]; out[o + 2] = xy[i * 4 + 2]; out[o + 3] = xy[i * 4 + 3]; });
      per[c] = { at, xy: out };
    }
    const carved = new Float64Array(256);  // road length carved once the front passes each moment
    for (let q = 0, s = 0; q < 256; q++) carved[q] = s += length[q];

    const walls = HEAT.map(() => []);
    for (const w of C.walls) {
      const k = w.vc < 0.5 ? 0 : w.vc < 0.85 ? 1 : w.vc < 1.005 ? 2 : 3, pts = [];  // v/c has two decimals: 1.00 is at capacity
      for (let i = 0, x = 0, y = 0; i < w.line.length; i += 2) pts.push(...merc((x += w.line[i]) / 1e5, (y += w.line[i + 1]) / 1e5));
      walls[k].push(pts);
    }
    const sites = (window.STUDIES || []).map(s => {
      let best = 0, bd = Infinity;
      for (let i = 0; i < n; i++) { const d = Math.abs(X[i] - s.lng) + Math.abs(Y[i] - s.lat); if (d < bd) { bd = d; best = i; } }
      return { m: merc(s.lng, s.lat), at: (dist[best] + metres(X[best], Y[best], s.lng, s.lat)) / dmax, name: s.name };
    });
    const b = C.meta.bbox;
    return { per, carved, walls, sites, dmax, total: carved[255], reached, n, snapped, bad, box: [merc(b[0], b[3]), merc(b[2], b[1])] };
  }

  // Real places, placed by hand from their coordinates; water names in italic, as maps set them.
  const PLACES = [  // [kind, name, lon, lat, label to the left]
    ['lake', 'Lake Apopka', -81.625, 28.62], ['lake', 'Lake Harris', -81.815, 28.77], ['lake', 'Lake Jesup', -81.235, 28.72],
    ['lake', 'Lake Monroe', -81.295, 28.835], ['lake', 'Lake Tohopekaliga', -81.395, 28.205], ['lake', 'East Lake Toho', -81.28, 28.3],
    ['lake', 'Lake Kissimmee', -81.265, 27.93], ['lake', 'Lake George', -81.6, 29.28],
    ['spring', 'Wekiwa Springs', -81.4603, 28.7122, true], ['spring', 'Blue Spring', -81.3398, 28.9474], ['spring', 'Silver Springs', -82.0526, 29.2165],
  ];

  // ── View: the region on wide screens, the metro on small ones, centred in the room the type leaves ──
  let NET = null, V = null, dpr = 1;
  function view() {
    const w = box.clientWidth, h = box.clientHeight, wide = innerWidth > 1000;
    const [ox, oy] = merc(...ORIGIN), RH = NET.box[1][1] - NET.box[0][1];
    let s, cx, cy;
    if (wide) { s = Math.min(h * 1.08, w * .78) / RH; cx = w * .63; cy = h * .47; }
    else {  // the type stacks at the bottom: the drawing takes the room above it
      const bar = (document.querySelector('.bar') || {}).offsetHeight || 0, text = $('.cv-text').getBoundingClientRect().top - box.getBoundingClientRect().top;
      const top = bar + 8, bottom = Math.max(top + 160, text - 8), span = (innerWidth <= 600 ? 105e3 : 160e3) / (40075017 * Math.cos(ORIGIN[1] * Math.PI / 180));
      s = w / span; cx = w * .5; cy = (top + bottom) / 2;
    }
    const v = { w, h, s, X: mx => cx + (mx - ox) * s, Y: my => cy + (my - oy) * s, k: Math.min(1.7, Math.max(.85, Math.sqrt(s / 150000))) };
    // the carving is timed to what is on screen: a phone sees the metro, and its last visible road should arrive at the end
    let last = 0;
    for (const c of CLASSES) {
      const { at, xy } = NET.per[c];
      for (let q = 254; q > last; q--) {
        let hit = false;
        for (let i = at[q] * 4; i < at[q + 1] * 4 && !hit; i += 4) { const x = v.X(xy[i]), y = v.Y(xy[i + 1]); hit = x > 0 && x < w && y > 0 && y < h; }
        if (hit) { last = q; break; }
      }
    }
    v.end = Math.min(1.004, (last + 1) / 255 + .004);
    return v;
  }

  // the carving as data: red = groove, green = when the front reaches it (times red), blue = heat; one texture for the shader
  function paint(cv) {
    const W = Math.round(V.w * dpr), H = Math.round(V.h * dpr);
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.lineCap = g.lineJoin = 'round';
    const out = (x0, y0, x1, y1) => (x0 < -4 && x1 < -4) || (y0 < -4 && y1 < -4) || (x0 > V.w + 4 && x1 > V.w + 4) || (y0 > V.h + 4 && y1 > V.h + 4);
    for (const c of CLASSES) {
      const { at, xy } = NET.per[c];
      g.lineWidth = WIDTH[c] * V.k;
      for (let q = 0; q < 255; q++) {
        if (at[q] === at[q + 1]) continue;
        g.strokeStyle = `rgb(255,${q},0)`;
        g.beginPath();
        for (let i = at[q] * 4; i < at[q + 1] * 4; i += 4) {
          const x0 = V.X(xy[i]), y0 = V.Y(xy[i + 1]), x1 = V.X(xy[i + 2]), y1 = V.Y(xy[i + 3]);
          if (!out(x0, y0, x1, y1)) { g.moveTo(x0, y0); g.lineTo(x1, y1); }
        }
        g.stroke();
      }
    }
    g.globalCompositeOperation = 'lighter';  // heat adds blue and leaves the groove and its moment alone
    g.lineWidth = 2.6 * V.k;
    NET.walls.forEach((lines, k) => {
      g.strokeStyle = `rgb(0,0,${HEAT[k]})`;
      g.beginPath();
      for (const p of lines) for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](V.X(p[i]), V.Y(p[i + 1]));
      g.stroke();
    });
    g.globalCompositeOperation = 'source-over';
  }

  // ── Colours: CSS custom properties on the hero, so day and night are set in css/monument.css ──
  const ink = document.createElement('canvas').getContext('2d');
  const rgb = c => { ink.fillStyle = '#000'; ink.fillStyle = c; const s = ink.fillStyle; return s[0] === '#' ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255) : s.match(/[\d.]+/g).slice(0, 3).map(v => v / 255); };
  const TOKENS = ['base', 'light', 'shadow', 'floor', 'ember', 'heat-lo', 'heat-hi', 'bg'];
  const palette = () => { const css = getComputedStyle(hero); return Object.fromEntries(TOKENS.map(t => [t, rgb(css.getPropertyValue('--gl-' + t).trim() || '#000')]).concat([['night', +css.getPropertyValue('--gl-night') || 0]])); };

  // ── WebGL2: one full-screen triangle and one fragment shader ─────────
  const VERT = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
  const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uDpr, uFront, uHeat, uTime, uNight, uFade;
uniform vec3 uSun, uBase, uLight, uShadow, uFloor, uEmber, uHeatLo, uHeatHi, uBg;
out vec4 outColor;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float cut(vec2 uv) {  // how deep the sand is cut here, 0..1: the groove once the front has passed
  vec4 s = texture(uTex, uv);
  return s.r * (1. - smoothstep(uFront - .004, uFront, s.g / max(s.r, .004)));
}
void main() {
  vec2 fc = gl_FragCoord.xy, uv = fc / uRes, px = 1. / uRes, p = fc / uDpr;
  vec4 wide = textureLod(uTex, uv, 4.);
  float warm = wide.b * uHeat;
  vec2 wob = vec2(noise(p * .05 + vec2(0., uTime * .9)), noise(p * .05 + vec2(7.3, uTime * .75))) - .5;
  vec2 q = uv + wob * warm * 7. * uDpr * px;  // heat haze: hot ground bends the light a little
  vec4 s = texture(uTex, q);
  float h = cut(q), e = 1.15 * uDpr;
  vec2 g = vec2(cut(q + vec2(e * px.x, 0.)) - cut(q - vec2(e * px.x, 0.)), cut(q + vec2(0., e * px.y)) - cut(q - vec2(0., e * px.y)));
  vec2 dir = normalize(vec2(.86, .5));  // wind ripples
  float ph = dot(p, dir) * .36 + noise(p * .006) * 13. + noise(p * .02) * 2.;
  vec2 rip = dir * cos(ph) * .055 * smoothstep(.25, .9, noise(p * .0035 + 3.1));
  vec3 n = normalize(vec3(g * 2.3 + rip, 1.));
  float lit = max(dot(n, uSun), 0.) / uSun.z;  // 1 on flat ground
  vec3 col = lit < 1. ? mix(uShadow, uBase, lit) : mix(uBase, uLight, min(lit - 1., 1.));
  col = mix(col, uFloor, h * .5);
  float arr = s.g / max(s.r, .004), since = uFront - arr;
  float tip = s.r * step(0., since) * exp(-since * since / .00012);
  float wa = wide.g / max(wide.r, .004), wd = uFront - wa;
  float halo = min(wide.r * 3., 1.) * exp(-wd * wd / .00035) * step(-.004, wd);
  col = mix(col, uEmber, clamp(tip * .95 + halo * .28, 0., 1.));
  float hv = s.b, hot = smoothstep(.82, 1., hv), pulse = .8 + .2 * sin(uTime * 1.15 + noise(p * .008) * 6.283);
  col = mix(col, uHeatLo, clamp(hv * hv * uHeat * .55, 0., 1.));            // warmth grows with v/c
  col = mix(col, uHeatHi, clamp(hot * uHeat * (.7 + .3 * pulse), 0., 1.));  // over capacity: an ember that breathes
  col = mix(col, uHeatHi, smoothstep(.1, .32, wide.b) * uHeat * .2 * pulse);
  col *= 1. + (hash(floor(fc)) - .5) * mix(.05, .07, uNight) + (noise(p * .0032) - .5) * .06;
  vec2 c = (uv - .5) * vec2(1., 1.15);
  col *= 1. - .2 * dot(c, c) * (1. + uNight);
  col = mix(uBg, col, smoothstep(0., uFade, fc.y));
  outColor = vec4(col + (hash(fc + 7.) - .5) / 255., 1.);
}`;

  function webgl(cv) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: false });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindVertexArray(gl.createVertexArray());
    const u = {};
    ['uTex', 'uRes', 'uDpr', 'uFront', 'uHeat', 'uTime', 'uNight', 'uFade', 'uSun', 'uBase', 'uLight', 'uShadow', 'uFloor', 'uEmber', 'uHeatLo', 'uHeatHi', 'uBg']
      .forEach(k => { u[k] = gl.getUniformLocation(prog, k); });
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(u.uTex, 0);
    const data = document.createElement('canvas');
    let P = palette();
    return {
      layout() {
        paint(data);
        cv.width = data.width; cv.height = data.height;
        gl.viewport(0, 0, cv.width, cv.height);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);  // texture rows run bottom up, like gl_FragCoord
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);  // the channels are data, not colour
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, data);
        gl.generateMipmap(gl.TEXTURE_2D);
        data.width = data.height = 1;  // the pixels live on the GPU now
      },
      colours() { P = palette(); },
      draw(front, heat, time, sun) {
        gl.uniform2f(u.uRes, cv.width, cv.height);
        gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uFront, front); gl.uniform1f(u.uHeat, heat); gl.uniform1f(u.uTime, time);
        gl.uniform1f(u.uNight, P.night); gl.uniform1f(u.uFade, 90 * dpr);
        gl.uniform3fv(u.uSun, sun);
        gl.uniform3fv(u.uBase, P.base); gl.uniform3fv(u.uLight, P.light); gl.uniform3fv(u.uShadow, P.shadow); gl.uniform3fv(u.uFloor, P.floor);
        gl.uniform3fv(u.uEmber, P.ember); gl.uniform3fv(u.uHeatLo, P['heat-lo']); gl.uniform3fv(u.uHeatHi, P['heat-hi']); gl.uniform3fv(u.uBg, P.bg);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  }

  // No WebGL2: the finished carving, once, in 2D: a light edge, a dark edge and the groove floor, then the heat.
  function flat(cv) {
    let P = palette();
    const css = c => `rgb(${c.map(v => Math.round(v * 255))})`;
    return {
      layout() {},
      colours() { P = palette(); },
      draw() {
        cv.width = Math.round(V.w * dpr); cv.height = Math.round(V.h * dpr);
        const g = cv.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = css(P.base); g.fillRect(0, 0, V.w, V.h);
        g.lineCap = g.lineJoin = 'round';
        [[-.6, P.light], [.6, P.shadow], [0, P.floor]].forEach(([o, col]) => CLASSES.forEach(c => {
          const xy = NET.per[c].xy;
          g.strokeStyle = css(col); g.lineWidth = WIDTH[c] * V.k; g.beginPath();
          for (let i = 0; i < xy.length; i += 4) { g.moveTo(V.X(xy[i]) + o, V.Y(xy[i + 1]) + o); g.lineTo(V.X(xy[i + 2]) + o, V.Y(xy[i + 3]) + o); }
          g.stroke();
        }));
        g.lineWidth = 2 * V.k;
        NET.walls.forEach((lines, k) => {
          const t = k / 3, mix = P['heat-lo'].map((v, i) => v + (P['heat-hi'][i] - v) * t);
          g.strokeStyle = css(mix); g.globalAlpha = .35 + .65 * t; g.beginPath();
          for (const p of lines) for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](V.X(p[i]), V.Y(p[i + 1]));
          g.stroke();
        });
        g.globalAlpha = 1;
      },
    };
  }

  // ── Marks over the drawing: the origin, the study sites as the front reaches them, a few lakes and springs ──
  const SVG = 'http://www.w3.org/2000/svg';
  let marks = [];
  function layoutMarks() {
    const svg = box.querySelector('.cv-marks');
    svg.setAttribute('viewBox', `0 0 ${V.w} ${V.h}`);
    const [ox, oy] = merc(...ORIGIN), x0 = V.X(ox), y0 = V.Y(oy);
    const flip = x0 + 200 > V.w ? ' text-anchor="end"' : '', tx = flip ? -16 : 16;  // the label reads leftward near the right edge
    let html = `<g class="mk-origin" transform="translate(${x0.toFixed(1)} ${y0.toFixed(1)})"><circle class="mk-ping" r="9"/><circle r="9"/><path d="M-14 0H14M0 -14V14"/>` +
      `<text x="${tx}" y="-12"${flip}>Origin · downtown Orlando</text><text class="mk-sub" x="${tx}" y="1"${flip}>28.541° N, 81.379° W</text></g>`;
    // marks and names stay off the type and the ledger: none where a box (relative to the drawing) would cover it
    const at = el => { const r = el.getBoundingClientRect(), b = box.getBoundingClientRect(); return [r.left - b.left - 12, r.top - b.top - 16, r.right - b.left + 12, r.bottom - b.top + 8]; };
    const keep = [at($('.cv-text')), at($('.cv-key')), [0, 0, V.w, ((document.querySelector('.bar') || {}).offsetHeight || 0) + 26]];
    const free = (x0, x1, y) => keep.every(([l, t, r, b]) => x1 < l || x0 > r || y < t || y - 12 > b) && x0 > 8 && x1 < V.w - 8;
    html += NET.sites.map((s, i) => { const x = V.X(s.m[0]), y = V.Y(s.m[1]);
      return free(x - 4, x + 4, y + 4) ? `<circle class="mk-site" data-i="${i}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4"/>` : ''; }).join('');
    html += PLACES.map(([kind, name, lon, lat, left]) => {
      const [mx, my] = merc(lon, lat), x = V.X(mx), y = V.Y(my), w = name.length * 6.2;  // about 6 px a letter at 13 px italic
      if (kind === 'spring') {
        if (!free(left ? x - w - 10 : x - 6, left ? x + 6 : x + w + 10, y + 4)) return '';
        return `<g class="mk-spring" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="2"/><circle r="5.5"/>` +
          `<text x="${left ? -9 : 9}" y="3.5"${left ? ' text-anchor="end"' : ''}>${name}</text></g>`;
      }
      return free(x - w / 2, x + w / 2, y) ? `<text class="mk-lake" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle">${name}</text>` : '';
    }).join('');
    svg.innerHTML = html;
    marks = [...svg.querySelectorAll('.mk-site')];
  }

  // ── Running it ───────────────────────────────────────────────────────
  const count = { carved: $('[data-carved]'), front: $('[data-front]'), total: $('[data-total]') };
  const fmt = v => Math.round(v).toLocaleString('en-US');
  let R = null, t0 = 0, last = 0, held = 0, front = 0, heat = 0, paused = false, seen = true, raf = 0, shown = 0, fixed = still;
  const sunAt = t => {  // a low sun from the upper left, drifting slowly
    const az = (135 + 18 * Math.sin(t * .045)) * Math.PI / 180, el = 27 * Math.PI / 180;
    return [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
  };
  function show(now) {
    const t = fixed ? 1e9 : now - t0, k = Math.min(1, Math.max(0, t / CARVE));
    front = k < 1 ? k * k * (3 - 2 * k) * V.end : 1.004;  // eased: a slow start, a long middle, a quiet end; 1.004 is past the last road
    heat = Math.min(1, Math.max(0, (t - CARVE * .9) / WARM));
    const sun = sunAt(fixed ? 0 : now / 1000);
    R.draw(front, heat, fixed ? 0 : now / 1000, sun);
    if (now - shown > 120 || front >= 1) {  // words and marks at a calm 8 per second
      shown = now;
      const q = Math.min(255, Math.floor(front * 255));
      if (count.carved) count.carved.textContent = fmt(NET.carved[Math.max(0, q - 1)] / MILE);
      if (count.front) count.front.textContent = fmt(Math.min(front, V.end, 1) * NET.dmax / MILE);
      marks.forEach(m => m.classList.toggle('on', NET.sites[+m.dataset.i].at <= front));
      hero.style.setProperty('--ux', (sun[0] / Math.hypot(sun[0], sun[1])).toFixed(3));  // towards the sun, on screen: the carved type
      hero.style.setProperty('--uy', (-sun[1] / Math.hypot(sun[0], sun[1])).toFixed(3));  // takes its light from the same sun
      hero.classList.toggle('is-carved', front >= 1);
    }
  }
  function loop(now) {
    raf = 0;
    if (paused || !seen || document.hidden || !R) return;
    if (front < 1 || now - last > 33) { last = now; show(now); }  // after the carving, 30 frames a second is plenty for a drifting sun
    raf = requestAnimationFrame(loop);
  }
  const wake = () => { if (!raf && !fixed && !paused && seen && !document.hidden && R) { if (held) { t0 += performance.now() - held; held = 0; } raf = requestAnimationFrame(loop); } };
  const sleep = () => { if (!held) held = performance.now(); };

  const pause = $('.cv-pause'), again = $('.cv-again');
  if (pause) pause.addEventListener('click', () => {
    paused = !paused;
    pause.textContent = paused ? 'Play' : 'Pause';  // the label says what a press does
    pause.dataset.state = paused ? 'paused' : '';
    if (paused) sleep(); else wake();
  });
  if (again) again.addEventListener('click', () => {
    t0 = performance.now(); held = 0; front = 0;
    if (paused) { paused = false; pause.textContent = 'Pause'; pause.dataset.state = ''; }
    wake();
  });
  new IntersectionObserver(([en]) => { seen = en.isIntersecting; if (seen) wake(); else sleep(); }).observe(box);
  document.addEventListener('visibilitychange', () => { if (document.hidden) sleep(); else wake(); });

  function start(cv) {
    dpr = Math.min(devicePixelRatio || 1, innerWidth <= 600 ? 1.5 : 1.75);
    V = view();
    try { R = webgl(cv); } catch (e) { console.warn('geoglyph: WebGL2 failed, drawn flat instead:', e.message); R = null; }
    if (!R) { hero.classList.add('is-flat'); R = flat(cv); fixed = true; }
    R.layout();
    layoutMarks();
    if (count.total) count.total.textContent = fmt(NET.total / MILE);
    box.classList.add('on');
    t0 = performance.now() + 500;
    let wait = 0;
    new ResizeObserver(() => {  // a new size: a new view and texture
      if (box.clientWidth === V.w && box.clientHeight === V.h) return;
      clearTimeout(wait);
      wait = setTimeout(() => { V = view(); R.layout(); layoutMarks(); show(held || performance.now()); }, 160);  // paused: the paused moment
    }).observe(box);
    new MutationObserver(() => { R.colours(); show(held || performance.now()); }).observe(root, { attributes: true, attributeFilter: ['data-mode'] });
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); paused = true; });  // the last frame stays; a reload brings it back
    if (fixed) { hero.classList.add('is-still'); show(performance.now()); } else wake();
  }

  // ── After the first paint, so the data never holds up the page ──────
  document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(() => setTimeout(() => {
    const s = document.createElement('script');
    s.src = 'data/cover.js';
    s.onload = () => {
      const t = performance.now();
      NET = network(window.COVER);
      console.assert(NET.bad === 0, 'geoglyph: shortest paths are consistent', NET.bad);
      console.info(`geoglyph: ${NET.reached} of ${NET.n} vertices reached, ${NET.snapped} junctions snapped, ${Math.round(performance.now() - t)} ms`);
      const cv = document.createElement('canvas');
      cv.setAttribute('aria-hidden', 'true');
      box.prepend(cv);
      box.insertAdjacentHTML('beforeend', `<svg class="cv-marks" xmlns="${SVG}" aria-hidden="true"></svg>`);
      start(cv);
    };
    s.onerror = () => console.warn('geoglyph: data/cover.js did not load; the cover keeps its plain sand');
    document.head.append(s);
  })));
})();
