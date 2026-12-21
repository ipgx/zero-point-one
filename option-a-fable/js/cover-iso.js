/* The cover's downtown view: the model roads and county volume to capacity over OpenFreeMap streets and buildings, drawn with MapLibre.
   js/cover.js loads this file (and MapLibre) the first time the view is asked for. It opens on the same frame as the cover drawing,
   then travels to an isometric view of downtown Orlando, where segments with a volume to capacity ratio stand up as walls.
   Not interactive: the page scrolls over it. Colors come from the page tokens and follow the bone / deep switch.

   window.CoverIso(COVER, frame) -> Promise of { enter(), leave() };  frame() gives the cover drawing's { center, zoom }. */
window.CoverIso = function (C, frame) {
  const box = document.getElementById('cv-map'), root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const text = document.querySelector('.cv-text');
  const DOWNTOWN = [-81.379, 28.541], FOV = 10, SPAN = 2600, WALL = 60, HALF = 7;  // iso target; vertical field of view, deg; ground width in the clear part, m; wall height at v/c 1, m; ribbon half width, m
  const CLS = { freeway: 1.5, arterial: 1, collector: 0.7, local: 0.5 };  // line weight by road class, before lanes
  const add = (tag, attrs) => new Promise((ok, no) => document.head.append(Object.assign(document.createElement(tag), attrs, { onload: ok, onerror: no })));
  const inOut = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

  // ── Colors: mixes of the page's own ground and figure ────────────────
  const ink = document.createElement('canvas').getContext('2d');
  const rgb = c => { ink.fillStyle = c; const s = ink.fillStyle; return s[0] === '#' ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) : s.match(/[\d.]+/g).slice(0, 3).map(Number); };
  function palette() {
    const css = getComputedStyle(root), tok = n => rgb(css.getPropertyValue(n).trim());
    const bg = tok('--bg'), fg = tok('--fg'), m = t => `rgb(${bg.map((v, i) => Math.round(v + (fg[i] - v) * t))})`;
    const mute = `rgb(${tok('--mute')})`, red = `rgb(${tok('--red')})`;
    // the key in css/cover.css uses the same shares of the figure color
    return { bg: m(0), water: m(0.07), street: m(0.2), building: m(0.5), label: mute, red,
      road: { freeway: m(0.62), arterial: m(0.46), collector: m(0.34), local: m(0.26) }, vc: [m(0.34), mute, m(1), red] };
  }

  // ── Geometry ─────────────────────────────────────────────────────────
  const pts = (a, k) => { const out = []; for (let i = 0, x = 0, y = 0; i < a.length; i += 2) out.push([(x += a[i]) / k, (y += a[i + 1]) / k]); return out; };
  // a wall is one thin quad per segment of its line, HALF metres either side; quads keep sharp turns clean where mitred outlines would spike
  const ribbon = l => l.slice(1).map((b, i) => {
    const a = l[i], kx = 111320 * Math.cos(a[1] * Math.PI / 180), ky = 110540;
    const dx = (b[0] - a[0]) * kx, dy = (b[1] - a[1]) * ky, n = Math.hypot(dx, dy) || 1, ox = -dy / n * HALF / kx, oy = dx / n * HALF / ky;
    return [[[a[0] + ox, a[1] + oy], [b[0] + ox, b[1] + oy], [b[0] - ox, b[1] - oy], [a[0] - ox, a[1] - oy], [a[0] + ox, a[1] + oy]]];
  });
  const f = (properties, geometry) => ({ type: 'Feature', properties, geometry }), fc = features => ({ type: 'FeatureCollection', features });
  const walls = C.walls.map(w => [w.vc, pts(w.line, 1e5)]);
  const G = {
    roads: fc(C.roads.map(r => f({ cls: r.cls, lanes: r.lanes }, { type: 'MultiLineString', coordinates: r.lines.map(l => pts(l, 1e4)) }))),
    lines: fc(walls.map(([vc, l]) => f({ vc }, { type: 'LineString', coordinates: l }))),
    ribbons: fc(walls.map(([vc, l]) => f({ vc }, { type: 'MultiPolygon', coordinates: ribbon(l) }))),
    sites: fc((window.STUDIES || []).map(s => f({}, { type: 'Point', coordinates: [s.lng, s.lat] }))),
  };
  console.assert(G.lines.features.length === C.meta.segments, 'one wall per segment in the meta count');
  const q = G.ribbons.features[0].geometry.coordinates[0][0], w = Math.hypot((q[0][0] - q[3][0]) * 111320 * Math.cos(q[0][1] * Math.PI / 180), (q[0][1] - q[3][1]) * 110540);
  console.assert(Math.abs(w - 2 * HALF) < 0.5, 'a wall ribbon is 2 * HALF metres wide', w);

  // ── Camera: downtown in isometric, centred in the part of the screen the type leaves clear ──
  function pad() {
    const r = box.getBoundingClientRect(), t = text.getBoundingClientRect(), wide = innerWidth > 1000;  // the break in css/cover.css
    const bar = (document.querySelector('.bar') || {}).offsetHeight || 0;
    const o = wide ? { top: bar + 24, left: Math.min(t.right - r.left, r.width * 0.42) + 24, right: 32, bottom: 32 } : { top: bar + 16, left: 16, right: 16, bottom: r.bottom - t.top + 16 };
    return r.width - o.left - o.right > 160 && r.height - o.top - o.bottom > 160 ? o : { top: 0, left: 0, right: 0, bottom: 0 };
  }
  const none = { top: 0, left: 0, right: 0, bottom: 0 };
  const camera = {
    plan: () => ({ ...frame(), pitch: 0, bearing: 0, padding: none }),
    // the zoom at which SPAN metres fill the clear width; never under 14, the first zoom whose building tiles carry heights
    iso: p => ({ center: DOWNTOWN, zoom: Math.min(15, Math.max(14, Math.log2((box.clientWidth - p.left - p.right) * 40075017 * Math.cos(DOWNTOWN[1] * Math.PI / 180) / (512 * SPAN)))),
      pitch: 54.7, bearing: -45, padding: p }),  // 54.7 degrees from straight down is the true isometric angle
  };

  // ── The map ──────────────────────────────────────────────────────────
  const zoom = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops];
  const vcColor = P => ['step', ['get', 'vc'], P.vc[0], 0.5, P.vc[1], 0.85, P.vc[2], 1.005, P.vc[3]];
  const weight = ['*', ['match', ['get', 'cls'], 'freeway', CLS.freeway, 'arterial', CLS.arterial, 'collector', CLS.collector, CLS.local], ['+', 0.55, ['*', 0.15, ['get', 'lanes']]]];
  const style = P => ({
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      tiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      roads: { type: 'geojson', data: G.roads }, lines: { type: 'geojson', data: G.lines },
      ribbons: { type: 'geojson', data: G.ribbons }, sites: { type: 'geojson', data: G.sites },
    },
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': P.bg } },
      { id: 'water', type: 'fill', source: 'tiles', 'source-layer': 'water', paint: { 'fill-color': P.water } },
      { id: 'streets', type: 'line', source: 'tiles', 'source-layer': 'transportation', minzoom: 11,
        filter: ['all', ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']]], ['!=', ['get', 'brunnel'], 'tunnel']],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': P.street, 'line-width': zoom(11, 0.3, 14, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 2, ['secondary', 'tertiary'], 1.4, 0.8]) } },
      // model roads and v/c lines lie on the ground, so they go under the buildings
      { id: 'roads', type: 'line', source: 'roads', layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['match', ['get', 'cls'], 'freeway', P.road.freeway, 'arterial', P.road.arterial, 'collector', P.road.collector, P.road.local],
          'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 7, ['*', weight, 0.6], 13, ['*', weight, 3.4]], 'line-opacity': zoom(12, 1, 14, 0.4) } },
      { id: 'vc', type: 'line', source: 'lines', layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': vcColor(P), 'line-width': zoom(7, 1.1, 11, 2.4), 'line-opacity': zoom(11.5, 1, 13, 0) } },
      { id: 'buildings', type: 'fill-extrusion', source: 'tiles', 'source-layer': 'building', minzoom: 12.5,
        paint: { 'fill-extrusion-color': P.building, 'fill-extrusion-opacity': 0.92,
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 0], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0] } },  // heights come with the zoom 14 tiles
      { id: 'walls', type: 'fill-extrusion', source: 'ribbons', minzoom: 10.5,
        paint: { 'fill-extrusion-color': vcColor(P), 'fill-extrusion-opacity': 0.95, 'fill-extrusion-height': zoom(10.5, 0, 13, ['*', ['get', 'vc'], WALL]) } },
      { id: 'names', type: 'symbol', source: 'tiles', 'source-layer': 'transportation_name', minzoom: 12.5,
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 600, 'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']], 'text-font': ['Noto Sans Regular'],
          'text-size': 10, 'text-transform': 'uppercase', 'text-letter-spacing': 0.1, 'text-padding': 24 },
        paint: { 'text-color': P.label, 'text-halo-color': P.bg, 'text-halo-width': 1.5 } },
      { id: 'sites', type: 'circle', source: 'sites', paint: { 'circle-radius': zoom(7, 2, 13, 3.5), 'circle-color': P.red, 'circle-stroke-color': P.bg, 'circle-stroke-width': 1 } },
    ],
  });

  return Promise.all([add('link', { rel: 'stylesheet', href: 'vendor/maplibre-gl.css' }), add('script', { src: 'vendor/maplibre-gl.js' })]).then(() => {
    const holder = box.appendChild(Object.assign(document.createElement('div'), { className: 'cv-iso' }));
    const map = new maplibregl.Map({ container: holder, style: style(palette()), interactive: false, attributionControl: false, renderWorldCopies: false, ...camera.plan() });
    map.setVerticalFieldOfView(FOV);  // narrow, so the view is close to a parallel projection
    let shown = false;
    map.on('resize', () => { if (shown && !map.isMoving()) map.jumpTo(camera.iso(pad())); });
    map.on('error', e => console.warn('downtown view:', e.error && e.error.message));  // a tile host that is down leaves the local layers drawn
    const paint = () => style(palette()).layers.forEach(l => Object.entries(l.paint).forEach(([k, v]) => map.setPaintProperty(l.id, k, v)));
    new MutationObserver(function repaint() { try { paint(); } catch (e) { map.once('styledata', repaint); } }).observe(root, { attributes: true, attributeFilter: ['data-mode'] });
    return {
      enter() {  // from the cover's own frame down to the streets
        shown = true;
        map.resize();
        map.jumpTo(camera.plan());
        if (still) map.jumpTo(camera.iso(pad())); else map.flyTo({ ...camera.iso(pad()), duration: 7000, easing: inOut, essential: true });
      },
      leave() { shown = false; map.stop(); },
    };
  });
};
