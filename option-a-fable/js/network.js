/* The regional model's roads (data/cover.js) as a graph, and the fastest-path tree from one place to all of it.
   Pure functions, no DOM: js/cover.js draws what they return, tools/test_network.mjs checks them in Node.

   data/cover.js stores the roads as merged, simplified lines, so most junctions are no longer shared points.
   build() puts them back: where a line stops on or beside another road it joins it there, and two roads that cross join
   where they cross, unless one of them is a freeway (freeways pass over; they are joined only where a line stops on them).
   Every link is taken as two-way. */
(function (root) {
  const MPH = { freeway: 65, arterial: 40, collector: 30, local: 25 };  // assumed free-flow speeds for the drawing; the model's own speeds are not in the file
  const CLASS = ['freeway', 'arterial', 'collector', 'local'];
  const KX = 0.88, UNIT = 11.1, CELL = 40, SNAP = 3;  // x shrink at 28.6° N; metres per unit (1e-4 degree); grid cell and snap distance, in units

  function build(C) {
    // segments: [ax, ay, bx, by, class index, line index], coordinates in 1e-4 degree; tips: where each line starts and stops, as [segment, end]
    const S = [], cut = [], tips = [];
    let line = 0;
    C.roads.forEach(g => g.lines.forEach(a => {
      line++;
      tips.push([S.length, 0]);
      for (let i = 2, x = a[0], y = a[1]; i < a.length; i += 2) {
        const nx = x + a[i], ny = y + a[i + 1];
        S.push([x, y, nx, ny, CLASS.indexOf(g.cls), line]);
        x = nx; y = ny;
      }
      tips.push([S.length - 1, 1]);
    }));
    S.forEach((s, i) => { cut[i] = []; });

    // grid of segment indices; a long segment is listed in every cell its box overlaps
    const grid = new Map(), cell = (cx, cy) => cx * 100003 + cy;
    S.forEach((s, i) => {
      const x0 = Math.floor(Math.min(s[0], s[2]) / CELL), x1 = Math.floor(Math.max(s[0], s[2]) / CELL);
      const y0 = Math.floor(Math.min(s[1], s[3]) / CELL), y1 = Math.floor(Math.max(s[1], s[3]) / CELL);
      for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
        const k = cell(cx, cy), list = grid.get(k);
        if (list) list.push(i); else grid.set(k, [i]);
      }
    });

    // crossings: two roads that are not freeways and share no end point join where they cross
    const joins = [];  // [segment, t, segment, u]
    grid.forEach(list => {
      for (let p = 0; p < list.length; p++) for (let q = p + 1; q < list.length; q++) {
        const i = list[p], j = list[q], a = S[i], b = S[j];
        if (!a[4] || !b[4] || a[5] === b[5]) continue;  // class 0 is a freeway; a line does not join itself
        const rx = a[2] - a[0], ry = a[3] - a[1], sx = b[2] - b[0], sy = b[3] - b[1], d = rx * sy - ry * sx;
        if (!d) continue;
        const t = ((b[0] - a[0]) * sy - (b[1] - a[1]) * sx) / d, u = ((b[0] - a[0]) * ry - (b[1] - a[1]) * rx) / d;
        if (t <= 0 || t >= 1 || u <= 0 || u >= 1) continue;
        const x = a[0] + t * rx, y = a[1] + t * ry;
        // a pair listed in several cells counts once: in the cell that holds the crossing
        if (grid.get(cell(Math.floor(x / CELL), Math.floor(y / CELL))) === list) joins.push([i, t, j, u]);
      }
    });

    // nodes: one per distinct point
    const X = [], Y = [], ids = new Map();
    const node = (x, y) => {
      const k = Math.round(x * 8) * 1e7 + Math.round(y * 8);
      let n = ids.get(k);
      if (n === undefined) { n = X.length; ids.set(k, n); X.push(x); Y.push(y); }
      return n;
    };
    const ends = S.map(s => [node(s[0], s[1]), node(s[2], s[3])]);
    const degree = new Uint16Array(X.length);
    ends.forEach(([a, b]) => { degree[a]++; degree[b]++; });
    joins.forEach(([i, t, j, u]) => {
      const n = node(S[i][0] + t * (S[i][2] - S[i][0]), S[i][1] + t * (S[i][3] - S[i][1]));
      cut[i].push([t, n]); cut[j].push([u, n]);
    });

    // line ends: where a line stops alone, or two lines stop together (the road changes class or lanes there),
    // the point joins the nearest other road within SNAP. A point where three or more segments meet is a junction already.
    const extra = [], seen = new Set();  // extra: [node, node, class], short joints drawn like any other piece
    tips.forEach(([i, e]) => {
      const n = ends[i][e], s = S[i];
      if (degree[n] > 2 || seen.has(n)) return;
      seen.add(n);
      const px = X[n], py = Y[n], cx = Math.floor(px / CELL), cy = Math.floor(py / CELL);
      let best = SNAP, hit = -1, at = 0;
      for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) (grid.get(cell(gx, gy)) || []).forEach(j => {
        if (ends[j][0] === n || ends[j][1] === n) return;  // a segment that already ends here
        const b = S[j], sx = b[2] - b[0], sy = b[3] - b[1], len2 = sx * sx + sy * sy;
        const t = len2 ? Math.max(0, Math.min(1, ((px - b[0]) * sx + (py - b[1]) * sy) / len2)) : 0;
        const d = Math.hypot((px - b[0] - t * sx) * KX, py - b[1] - t * sy);
        if (d < best) { best = d; hit = j; at = t; }
      });
      if (hit < 0) return;
      const b = S[hit], m = at <= 0 ? ends[hit][0] : at >= 1 ? ends[hit][1] : node(b[0] + at * (b[2] - b[0]), b[1] + at * (b[3] - b[1]));
      if (at > 0 && at < 1) cut[hit].push([at, m]);
      if (m !== n) extra.push([n, m, s[4]]);
    });

    // edges: each segment in the pieces its cuts leave
    const EA = [], EB = [], EC = [], EL = [];
    const edge = (a, b, c) => {
      if (a === b) return;
      EA.push(a); EB.push(b); EC.push(c); EL.push(Math.hypot((X[a] - X[b]) * KX, Y[a] - Y[b]) * UNIT);
    };
    S.forEach((s, i) => {
      let from = ends[i][0];
      cut[i].sort((p, q) => p[0] - q[0]).forEach(([, n]) => { edge(from, n, s[4]); from = n; });
      edge(from, ends[i][1], s[4]);
    });
    extra.forEach(([a, b, c]) => edge(a, b, c));

    // adjacency in compressed rows: node n's edges are adj[start[n] .. start[n + 1])
    const N = X.length, E = EA.length, start = new Uint32Array(N + 1), adj = new Uint32Array(2 * E);
    for (let e = 0; e < E; e++) { start[EA[e] + 1]++; start[EB[e] + 1]++; }
    for (let n = 0; n < N; n++) start[n + 1] += start[n];
    const fill = start.slice(0, N);
    for (let e = 0; e < E; e++) { adj[fill[EA[e]]++] = e; adj[fill[EB[e]]++] = e; }
    // each node speaks for half the road that meets it: the weight of the travellers who start there
    const weight = new Float32Array(N);
    for (let e = 0; e < E; e++) { weight[EA[e]] += EL[e] / 2; weight[EB[e]] += EL[e] / 2; }
    return { N, E, x: Float32Array.from(X), y: Float32Array.from(Y), a: Uint32Array.from(EA), b: Uint32Array.from(EB), cls: Uint8Array.from(EC),
      len: Float32Array.from(EL), start, adj, weight, joins: joins.length, joints: extra.length };
  }

  // The node nearest a place given in degrees.
  function nearest(G, lon, lat) {
    const px = lon * 1e4, py = lat * 1e4;
    let best = Infinity, hit = 0;
    for (let n = 0; n < G.N; n++) { const d = ((G.x[n] - px) * KX) ** 2 + (G.y[n] - py) ** 2; if (d < best) { best = d; hit = n; } }
    return { node: hit, metres: Math.sqrt(best) * UNIT };
  }

  // Dijkstra's algorithm from one node: the fastest path to every node it can reach, at the assumed speeds.
  // Then each node sends its weight down its path, so an edge's flow is the road length that drains through it.
  function tree(G, rootNode) {
    const { N, start, adj, a, b, len, cls } = G;
    const time = new Float64Array(N).fill(Infinity), via = new Int32Array(N).fill(-1), order = [];
    const heap = [], pace = CLASS.map(c => 60 / (MPH[c] * 1609.344));  // minutes per metre
    const push = (t, n) => {
      let i = heap.length;
      heap.push([t, n]);
      while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= t) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          let m = i; const l = 2 * i + 1, r = l + 1;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[i], heap[m]] = [heap[m], heap[i]]; i = m;
        }
      }
      return top;
    };
    time[rootNode] = 0;
    push(0, rootNode);
    while (heap.length) {
      const [t, n] = pop();
      if (t > time[n]) continue;
      order.push(n);
      for (let k = start[n]; k < start[n + 1]; k++) {
        const e = adj[k], m = a[e] === n ? b[e] : a[e], tm = t + len[e] * pace[cls[e]];
        if (tm < time[m]) { time[m] = tm; via[m] = e; push(tm, m); }
      }
    }
    const flow = Float32Array.from(G.weight);
    for (let i = order.length - 1; i > 0; i--) { const n = order[i], e = via[n]; flow[a[e] === n ? b[e] : a[e]] += flow[n]; }
    return { root: rootNode, order, time, via, flow };  // flow[n]: what passes through node n on its way to the root, in metres of road
  }

  root.Network = { build, nearest, tree, MPH, CLASS };
})(typeof window === 'undefined' ? globalThis : window);
