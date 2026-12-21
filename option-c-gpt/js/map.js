/* map.html: the local regional network, county segments and study sites. Detailed street tiles are optional. */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const when = d => MONTHS[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4);
  const TYPES = [['TIA', 'Traffic impact analysis', 'TIA'], ['TOA', 'Traffic operations analysis', 'TOA'],
    ['TFA', 'Transportation facilities analysis', 'TFA'], ['other', 'Other study', 'Other']];

  // Date order, oldest first: the order of the timeline and of the arrow keys.
  const STUDIES = (window.STUDIES || []).slice().sort((a, b) => a.date.localeCompare(b.date) || b.no.localeCompare(a.no));
  const DISCS = window.STUDY_PLATES || {};
  const byId = Object.fromEntries(STUDIES.map(s => [s.id, s]));
  const linked = location.hash.slice(1);
  const state = { types: new Set(TYPES.map(t => t[0])), streets: false, network: true, segments: true, sel: Object.hasOwn(byId, linked) ? linked : null };

  const panel = $('.panel'), timeline = $('#timeline'), sheet = $('#sheet'), note = $('#note'), tip = $('#tip');

  // ── Geometry ─────────────────────────────────────────────────────────
  const HALF = 804.672;  // half a mile, in metres
  const reach = (s, m) => [m / (111320 * Math.cos(s.lat * Math.PI / 180)), m / 110540];  // metres as degrees of longitude, latitude
  const ring = (s, m) => { const [dx, dy] = reach(s, m); return Array.from({ length: 65 }, (_, i) => [s.lng + dx * Math.cos(i / 32 * Math.PI), s.lat + dy * Math.sin(i / 32 * Math.PI)]); };
  const around = (s, m) => { const [dx, dy] = reach(s, m); return [[s.lng - dx, s.lat - dy], [s.lng + dx, s.lat + dy]]; };
  const boundsOf = pts => pts.reduce((b, [x, y]) => [[Math.min(b[0][0], x), Math.min(b[0][1], y)], [Math.max(b[1][0], x), Math.max(b[1][1], y)]], [[180, 90], [-180, -90]]);
  const STEPS = [0, -1.6, 1.6, -3.2, 3.2];  // where a county name may sit, in name heights above or below its spot
  const big = () => Math.min(20, Math.max(12, innerWidth * 0.0135));  // the county names' size in map.css
  const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];  // rectangles [x0, y0, x1, y1]

  // First view: Orange County and the studies in the two counties that share most of its work.
  const orange = window.COUNTIES.features.find(f => f.properties.name === 'Orange').geometry;
  const HOME = boundsOf([...orange.coordinates.flat(orange.type === 'Polygon' ? 1 : 2),
    ...STUDIES.filter(s => ['Orange', 'Lake', 'Osceola'].includes(s.county)).map(s => [s.lng, s.lat])]);

  // Room the fixed panels take from the drawing, so views and counts use the part that is visible.
  function pad() {
    const open = document.body.classList.contains('has-sheet'), wide = innerWidth > 1000;  // the same break as map.css
    const p = panel.getBoundingClientRect(), t = timeline.getBoundingClientRect(), h = $('.hud').getBoundingClientRect();
    const o = wide
      ? { top: h.bottom + 12, left: p.right + 24, right: (open ? sheet.offsetWidth : 0) + 36, bottom: innerHeight - t.top + 20 }
      : { top: Math.max(p.bottom, h.bottom) + 10, left: 30, right: 30, bottom: (open ? sheet.offsetHeight : innerHeight - t.top) + 12 };
    return innerWidth - o.left - o.right > 80 && innerHeight - o.top - o.bottom > 40 ? o : { top: 70, left: 20, right: 20, bottom: 20 };
  }

  // ── The drawing ──────────────────────────────────────────────────────
  const C = { ground: '#080f1e', lift: '#0d1b30', water: '#050a14', local: '#253754', road: '#3d5573', freeway: '#6283a6',
    segment: '#a4bdd4', paper: '#f5ecd9', label: '#c4d0de', red: '#f3b770' };
  // COVER line deltas are ten-thousandths of a degree, starting over for each line.
  const network = { type: 'FeatureCollection', features: window.COVER.roads.map(r => ({
    type: 'Feature', properties: { cls: r.cls }, geometry: { type: 'MultiLineString', coordinates: r.lines.map(line => {
      const path = [];
      for (let i = 0, x = 0, y = 0; i < line.length; i += 2) path.push([(x += line[i]) / 1e4, (y += line[i + 1]) / 1e4]);
      return path;
    }) },
  })) };
  const zoomed = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops];
  const show = on => (on ? 'visible' : 'none');
  const SEGMENTS = ['segment-casing', 'segments', 'segment-ends'];
  const street = (id, classes, minzoom, color, width) => ({
    id, type: 'line', source: 'tiles', 'source-layer': 'transportation', minzoom,
    filter: ['all', ['in', ['get', 'class'], ['literal', classes]], ['!=', ['get', 'brunnel'], 'tunnel']],
    layout: { 'line-cap': 'round', 'line-join': 'round', visibility: show(state.streets) },
    paint: { 'line-color': color, 'line-width': width },
  });
  const byClass = (freeway, arterial, collector) => ['match', ['get', 'cls'], 'freeway', freeway, 'arterial', arterial, collector];
  const lit = ['boolean', ['feature-state', 'hover'], false];
  const segmentWidth = extra => zoomed(8, ['+', byClass(1.5, 1, 0.6), extra], 12, ['+', byClass(3, 2.1, 1.4), extra], 15, ['+', byClass(4.6, 3.4, 2.6), extra]);
  const rings = s => ({ type: 'FeatureCollection', features: s ? [1, 0.5].map(k => ({ type: 'Feature', properties: { k }, geometry: { type: 'LineString', coordinates: ring(s, HALF * k) } })) : [] });
  const ends = { type: 'FeatureCollection', features: [...new Set(window.OC_SEGMENTS.features.flatMap(f => f.geometry.coordinates.flatMap(l => [String(l[0]), String(l[l.length - 1])])))]
    .map(k => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: k.split(',').map(Number) } })) };

  const style = () => ({
    version: 8,
    ...(state.streets && { glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf' }),
    sources: {
      ...(state.streets && {
        tiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
        guard: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      }),
      network: { type: 'geojson', data: network },
      counties: { type: 'geojson', data: window.COUNTIES },
      segments: { type: 'geojson', data: window.OC_SEGMENTS, promoteId: 'id' },
      ends: { type: 'geojson', data: ends },
      ring: { type: 'geojson', data: rings(byId[state.sel]) },
    },
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': C.ground } },
      { id: 'lift', type: 'fill', source: 'counties', filter: ['==', ['get', 'name'], 'Orange'], paint: { 'fill-color': C.lift } },
      { id: 'water', type: 'fill', source: 'tiles', 'source-layer': 'water', paint: { 'fill-color': C.water } },
      street('service', ['service'], 14, C.local, zoomed(14, 0.3, 17, 2)),
      street('local', ['minor'], 11, C.local, zoomed(11, 0.3, 14, 0.9, 17, 3.5)),
      street('collector', ['tertiary', 'secondary'], 8, C.road, zoomed(8, 0.3, 12, 0.8, 14, 1.4, 17, 5)),
      street('arterial', ['primary', 'trunk'], 6, C.road, zoomed(6, 0.4, 12, 1, 14, 1.9, 17, 7)),
      street('freeway', ['motorway'], 5, C.freeway, zoomed(5, 0.5, 12, 1.5, 14, 2.5, 17, 9)),
      { id: 'figure', type: 'fill', source: 'tiles', 'source-layer': 'building', minzoom: 13,
        paint: { 'fill-color': C.paper, 'fill-opacity': zoomed(13, 0.25, 14.3, 0.62) } },
      { id: 'network', type: 'line', source: 'network', layout: { 'line-cap': 'round', 'line-join': 'round', visibility: show(state.network) },
        paint: { 'line-color': byClass(C.freeway, C.road, C.local), 'line-width': zoomed(7, byClass(0.9, 0.65, 0.4), 14, byClass(3.2, 2, 1.4)) } },
      { id: 'county-lines', type: 'line', source: 'counties', paint: { 'line-color': C.road, 'line-width': 1 } },
      { id: 'orange-line', type: 'line', source: 'counties', filter: ['==', ['get', 'name'], 'Orange'],
        paint: { 'line-color': C.segment, 'line-width': 1.2, 'line-dasharray': [10, 4, 2, 4] } },
      { id: 'segment-casing', type: 'line', source: 'segments', layout: { 'line-cap': 'round', 'line-join': 'round', visibility: show(state.segments) },
        paint: { 'line-color': C.ground, 'line-width': segmentWidth(2.2) } },
      { id: 'segments', type: 'line', source: 'segments', layout: { 'line-cap': 'round', 'line-join': 'round', visibility: show(state.segments) },
        paint: { 'line-color': ['case', lit, C.paper, C.segment], 'line-width': segmentWidth(['case', lit, 2, 0]) } },
      { id: 'segment-ends', type: 'circle', source: 'ends', minzoom: 10.5, layout: { visibility: show(state.segments) },
        paint: { 'circle-radius': zoomed(10.5, 1.2, 15, 3.4), 'circle-color': C.ground, 'circle-stroke-color': C.segment, 'circle-stroke-width': zoomed(10.5, 0.7, 15, 1.4) } },
      { id: 'road-names', type: 'symbol', source: 'tiles', 'source-layer': 'transportation_name', minzoom: 13,
        layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']], 'text-font': ['Noto Sans Regular'],
          'text-size': zoomed(13, 10, 16, 12), 'text-transform': 'uppercase', 'text-letter-spacing': 0.08, visibility: show(state.streets) },
        paint: { 'text-color': C.label, 'text-halo-color': C.ground, 'text-halo-width': 1.6 } },
      { id: 'towns', type: 'symbol', source: 'tiles', 'source-layer': 'place', minzoom: 8, maxzoom: 13.5,
        filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
        layout: { 'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': 11,
          'text-transform': 'uppercase', 'text-letter-spacing': 0.14, 'text-padding': 12 },
        paint: { 'text-color': C.label, 'text-halo-color': C.ground, 'text-halo-width': 1.6 } },
      { id: 'ring-half', type: 'line', source: 'ring', filter: ['==', ['get', 'k'], 1], paint: { 'line-color': C.red, 'line-width': 1.6 } },
      { id: 'ring-quarter', type: 'line', source: 'ring', filter: ['==', ['get', 'k'], 0.5], paint: { 'line-color': C.red, 'line-width': 1, 'line-dasharray': [3, 3] } },
      // Unseen twins of the study and county names, which are HTML: placed first, so town and road names give way to them.
      { id: 'guard', type: 'symbol', source: 'guard',
        layout: { 'text-field': ['get', 't'], 'text-font': ['Noto Sans Regular'], 'text-size': ['get', 'px'], 'text-letter-spacing': ['get', 'ls'], 'text-transform': 'uppercase',
          'text-anchor': ['get', 'a'], 'text-offset': ['match', ['get', 'o'], 'left', ['literal', [1.2, 0]], 'right', ['literal', [-1.2, 0]], ...STEPS.slice(1).flatMap(k => [String(k), ['literal', [0, k]]]), ['literal', [0, 0]]],
          'text-allow-overlap': true, 'text-padding': 4 },
        paint: { 'text-opacity': 0 } },
    ].filter(layer => state.streets || (layer.source !== 'tiles' && layer.source !== 'guard')),
  });

  // ── Legend and timeline ──────────────────────────────────────────────
  $('#types').innerHTML = TYPES.map(([cat, long, short]) => {
    const n = STUDIES.filter(s => s.cat === cat).length;
    return `<button class="layer" type="button" data-type="${cat}" aria-pressed="true" aria-label="${long}, ${n} ${n === 1 ? 'study' : 'studies'}">` +
      `<i class="glyph glyph--${cat}"></i><span><span class="long">${long}</span><span class="short">${short}</span></span><b>${n}</b></button>`;
  }).join('');
  $('#segment-count').textContent = window.OC_SEGMENTS.features.length;
  const year = STUDIES[0].date.slice(0, 4);
  const period = year + '  /  Latest report by month';
  $('#period').textContent = period;
  // shortcut: twelve columns for one calendar year; widen this loop when a second year of studies is added
  console.assert(STUDIES.every(s => s.date.startsWith(year)), 'the timeline draws one calendar year');
  $('#months').innerHTML = MONTHS.map((m, i) => `<li data-m="${m}">` + STUDIES.filter(s => +s.date.slice(5, 7) === i + 1).map(s =>
    `<button class="tick" type="button" data-id="${s.id}" aria-pressed="false" aria-label="${esc(s.name)}, ${esc(s.kind.toLowerCase())}, ${when(s.date)}">` +
    `<i class="glyph glyph--${s.cat}"></i></button>`).join('') + '</li>').join('');
  const ticks = $$('.tick');
  const tickOf = id => ticks.find(t => t.dataset.id === id);
  ticks.forEach(t => {
    t.addEventListener('click', () => select(t.dataset.id));
    t.addEventListener('pointerenter', () => hot(t.dataset.id));
    t.addEventListener('pointerleave', () => hot(null));
    t.addEventListener('focus', () => hot(t.dataset.id));
    t.addEventListener('blur', () => hot(null));
  });

  document.body.classList.toggle('has-sheet', !!state.sel);  // before the first view is fitted: the sheet takes room
  let map;
  try {
    map = new maplibregl.Map({
      container: 'map', style: style(), attributionControl: false, renderWorldCopies: false,
      bounds: state.sel ? around(byId[state.sel], HALF * 1.25) : HOME, fitBoundsOptions: { padding: pad(), maxZoom: 15.5 },
      minZoom: 6, maxZoom: 17, maxBounds: [[-90, 22], [-74, 34]], dragRotate: false, pitchWithRotate: false, touchPitch: false,
    });
  } catch (e) {  // no WebGL: the table on the portfolio page lists the same studies
    document.body.classList.add('no-map');
    document.body.classList.remove('has-sheet');  // a deep link asked for a study sheet, which only the map can fill
    note.innerHTML = 'This browser cannot draw the map. The same studies are listed <a href="index.html#index-of-studies">as a table</a>.';
    note.hidden = false;
    return;
  }
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  let ready = false;
  map.on('style.load', () => { ready = true; paint(); labels(); });
  function streets(on) {
    note.hidden = true;
    if (on === state.streets) return;
    state.streets = on;
    ready = false;
    guarded = '';
    map.setStyle(style(), { diff: false });
    render();
  }
  function offline() {
    streets(false);
    note.textContent = 'Online street tiles are unavailable. The other layers work offline.';
    note.hidden = false;
  }
  map.on('error', e => {
    if (state.streets && e.sourceId === 'tiles') offline();
    else console.warn('map:', e.error && e.error.message);
  });

  function paint() {
    if (!ready) return;
    map.getSource('ring').setData(rings(byId[state.sel]));
    map.setLayoutProperty('network', 'visibility', show(state.network));
    SEGMENTS.forEach(id => map.setLayoutProperty(id, 'visibility', show(state.segments)));
  }

  // The local site plans share the ring's projection and centre. Keep their footprint in map units as we zoom.
  const plan = document.createElement('div');
  plan.className = 'site-context';
  plan.setAttribute('aria-hidden', 'true');
  const marker = new maplibregl.Marker({ element: plan });
  function sizePlan() {
    if (plan.hidden) return;
    const [sw, ne] = around(byId[state.sel], HALF).map(p => map.project(p));
    plan.style.width = ne.x - sw.x + 'px';
    plan.style.height = sw.y - ne.y + 'px';
  }
  map.on('zoom', sizePlan);

  // ── Marks: one button per study, shape by type ───────────────────────
  const GLYPH = { TIA: '<circle cx="9" cy="9" r="6"/>', TOA: '<rect x="3.5" y="3.5" width="11" height="11"/>', TFA: '<path d="M9 2.2 15.8 14.6H2.2z"/>',
    other: '<circle class="halo" cx="9" cy="9" r="7.6"/><circle class="open" cx="9" cy="9" r="4.8"/>' };
  const pins = STUDIES.map((s, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'pin pin--' + s.cat;
    el.tabIndex = -1;  // the timeline is the keyboard route to every study
    el.style.setProperty('--i', i);
    el.setAttribute('aria-label', `${s.name}, ${s.kind.toLowerCase()}, ${when(s.date)}`);
    el.innerHTML = `<svg viewBox="0 0 18 18" aria-hidden="true">${GLYPH[s.cat]}</svg><span class="pin-label">${esc(s.name)}</span>`;
    let down = null;
    el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    el.addEventListener('click', e => {
      e.stopPropagation();
      if (e.detail && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;  // the end of a drag, not a click
      select(s.id);
    });
    el.addEventListener('pointerenter', () => hot(s.id));
    el.addEventListener('pointerleave', () => hot(null));
    new maplibregl.Marker({ element: el }).setLngLat([s.lng, s.lat]).addTo(map);
    return { s, el, label: el.lastChild, w: 0 };
  });
  // County names, for the far view: only the counties that hold a study, each with its count.
  const counties = window.COUNTIES.features.filter(f => STUDIES.some(s => s.county === f.properties.name)).map(f => {
    const el = document.createElement('div');
    el.className = 'county';
    el.innerHTML = `<span>${esc(f.properties.name)} <b></b></span>`;
    new maplibregl.Marker({ element: el }).setLngLat(f.properties.at).addTo(map);
    return { name: f.properties.name, at: f.properties.at, el, span: el.firstChild, n: el.querySelector('b'), k: 0 };
  });

  // Labels are placed greedily, the selected and the pointed-at first, then newest first; one that would cover a mark,
  // another label or a panel is left out. County names come after, each at the first step clear of all that; none clear and it is cut. shortcut: marks that overlap are not fanned apart, zoom in or use the timeline; add leaders if sites get denser.
  let hotId = null;
  function labels() {
    const shown = pins.filter(p => !p.el.hidden), at = new Map(shown.map(p => [p, map.project([p.s.lng, p.s.lat])]));
    const taken = shown.map(p => { const { x, y } = at.get(p); return [x - 9, y - 9, x + 9, y + 9]; });
    const box = el => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
    taken.push(...[$('.bar'), panel, timeline, $('.hud'), note, ...(state.sel ? [sheet] : [])].map(box));
    const rank = p => (p.s.id === state.sel ? 2e3 : p.s.id === hotId ? 1e3 : 0) + pins.indexOf(p);
    shown.slice().sort((a, b) => rank(b) - rank(a)).forEach(p => {
      const { x, y } = at.get(p), spots = [[x + 12, y - 10, x + 12 + p.w, y + 10], [x - 12 - p.w, y - 10, x - 12, y + 10]];
      const onScreen = r => r[0] >= 4 && r[2] <= innerWidth - 4;
      let i = spots.findIndex(r => onScreen(r) && !taken.some(t => hit(r, t)));
      if (i < 0 && rank(p) >= 1e3) i = spots.findIndex(onScreen);  // the study in hand shows its name wherever it fits
      p.el.dataset.label = ['right', 'left'][i] || 'none';
      if (i >= 0) taken.push(spots[i]);
    });
    const h = big();
    counties.filter(c => !c.el.hidden).forEach(c => {
      const b = box(c.el);  // the marker box is not moved, only its name inside it
      const k = b[0] < 0 || b[2] > innerWidth ? undefined : STEPS.find(k => !taken.some(t => hit([b[0], b[1] + k * h, b[2], b[3] + k * h], t)));
      c.el.classList.toggle('cut', k === undefined);
      if (k === undefined) return;
      c.k = k;
      c.span.style.translate = `0 ${k * h}px`;
      taken.push([b[0], b[1] + k * h, b[2], b[3] + k * h]);
    });
    guard(shown);
  }
  // The tile labels cannot see HTML, so each name on show gets a twin in the 'guard' layer: same place, about the same size, no ink.
  let guarded = '';
  function guard(shown) {
    if (!ready || !state.streets) return;
    const twin = (at, t, a, px, ls, o = a) => ({ type: 'Feature', properties: { t, a, px, ls, o }, geometry: { type: 'Point', coordinates: at } });
    const features = shown.map(p => { const side = p.el.dataset.label; return twin([p.s.lng, p.s.lat], side === 'none' ? 'O' : p.s.name, { right: 'left', left: 'right' }[side] || 'center', 10.5, 0.06); })
      .concat(map.getZoom() >= 10.8 ? [] : counties.filter(c => !c.el.hidden && !c.el.classList.contains('cut')).map(c => twin(c.at, c.name + ' 0', 'center', big(), 0.34, String(c.k))));
    const key = JSON.stringify(features.map(f => f.properties));
    if (key !== guarded) { guarded = key; map.getSource('guard').setData({ type: 'FeatureCollection', features }); }
  }
  const measure = () => { pins.forEach(p => { p.w = p.label.offsetWidth || p.w; }); labels(); };
  function hot(id) {
    hotId = id;
    $('#period').textContent = id ? when(byId[id].date) + '  /  ' + byId[id].name : period;
    pins.forEach(p => p.el.classList.toggle('hot', p.s.id === id));
    ticks.forEach(t => t.classList.toggle('hot', t.dataset.id === id));
    labels();
  }

  // ── The sheet for one study ──────────────────────────────────────────
  function sheetBody(s) {
    const county = s.place.includes(s.county + ' County') ? s.place : `${s.place}, ${s.county} County`;
    const num = v => (v == null ? '<span aria-hidden="true">&ndash;</span><span class="vh">not reported</span>' : Number(v).toLocaleString('en-US'));
    const trips = s.trips || [];
    const held = s.held && !trips.some(v => v != null);
    const facts = [['Location', s.where], ['Land use', s.use], ['Size', s.size], ['Horizon', s.horizon]].filter(f => f[1]);
    return `<div class="sheet-title"><span class="site-disc"><i class="glyph glyph--${s.cat}"></i></span>` +
      `<div><p class="micro">${esc(s.kind)}</p><h2 tabindex="-1">${esc(s.name)}</h2><p class="micro">${esc(county)} <b>${when(s.date)}</b></p></div></div>` +
      (held ? '<p class="sheet-held">Trip figures are held back until the report is final.</p>'
        : '<dl class="sheet-trips">' + ['Daily trips', 'AM peak hour', 'PM peak hour'].map((label, i) => `<div><dt class="micro">${label}</dt><dd>${num(trips[i])}</dd></div>`).join('') + '</dl>') +
      '<dl class="sheet-facts">' + facts.map(([k, v]) => `<dt class="micro">${k}</dt><dd>${esc(v)}</dd>`).join('') + '</dl>' +
      (s.scope ? `<h3 class="micro">Scope</h3><p>${esc(s.scope)}</p>` : '') +
      (s.points.length ? '<h3 class="micro">Findings</h3><ol class="sheet-points">' + s.points.map(p => `<li>${esc(p)}</li>`).join('') + '</ol>' : '') +
      '<h3 class="micro">Documents</h3><ul class="sheet-docs">' + s.docs.map(d => `<li><span>${esc(d.type)}</span><span class="micro">${d.date ? when(d.date) : ''} <b>${esc(d.status)}</b></span></li>`).join('') + '</ul>' +
      (s.img ? `<h3 class="micro">Report figure</h3><a class="sheet-fig" href="${esc(s.img.src)}" target="_blank" rel="noopener"><img src="${esc(s.img.src)}" width="${s.img.w}" height="${s.img.h}" alt="${esc(s.img.alt)}" loading="lazy"></a>` + (s.img.credit ? `<p class="micro sheet-credit">${esc(s.img.credit)}</p>` : '') : '') +
      '<p class="micro sheet-key">The outer ring marks half a mile around the site. The dashed ring marks a quarter mile.</p>';
  }

  function render() {
    const s = byId[state.sel], shown = STUDIES.filter(x => state.types.has(x.cat));
    document.body.classList.toggle('has-sheet', !!s);
    sheet.inert = !s;
    plan.hidden = !s || state.streets || !DISCS[s.id]?.[0];
    if (!plan.hidden) {
      plan.replaceChildren();
      drawDisc(plan, [DISCS[s.id][0], '']);
      $('svg', plan).setAttribute('preserveAspectRatio', 'none');
      marker.setLngLat([s.lng, s.lat]).addTo(map);
      sizePlan();
    }
    if (s && sheet.dataset.id !== s.id) {
      sheet.dataset.id = s.id;
      $('#sheet-no').innerHTML = `(No. ${s.no} / ${STUDIES.length}) <b>${esc(s.status)}</b>`;
      $('#sheet-body').innerHTML = sheetBody(s);
      if (DISCS[s.id]?.some(Boolean)) drawDisc($('.site-disc', sheet), DISCS[s.id]);
      else $('.sheet-title', sheet).insertAdjacentHTML('afterend', '<p class="sheet-held">I don’t have local building or road segment data for this site. Turn on Streets for the online map.</p>');
      sheet.scrollTop = 0;
    }
    pins.forEach(p => { p.el.hidden = !state.types.has(p.s.cat); p.el.classList.toggle('on', p.s === s); });
    ticks.forEach(t => { t.disabled = !state.types.has(byId[t.dataset.id].cat); t.setAttribute('aria-pressed', t.dataset.id === state.sel); });
    const stop = tickOf(state.sel) || ticks.find(t => !t.disabled);  // one tab stop on the timeline; the arrow keys move along it
    ticks.forEach(t => { t.tabIndex = t === stop ? 0 : -1; });
    $$('[data-type]').forEach(b => b.setAttribute('aria-pressed', state.types.has(b.dataset.type)));
    $$('[data-layer]').forEach(b => b.setAttribute('aria-pressed', state[b.dataset.layer]));
    counties.forEach(c => { const n = shown.filter(x => x.county === c.name).length; c.n.textContent = n; c.el.hidden = !n; });
    $('#empty').hidden = shown.length > 0;
    paint();
    labels();
    count();
  }

  function select(id, fly = true) {
    const s = byId[id];
    if (!s) return;
    state.types.add(s.cat);  // a link to a study of a hidden type shows that type again
    state.sel = id;
    history.replaceState(null, '', '#' + id);
    render();
    if (fly) map.fitBounds(around(s, HALF * 1.25), { padding: pad(), maxZoom: 15.5, speed: 1.6 });
    if (innerWidth <= 1000 && !sheet.contains(document.activeElement)) $('#sheet-close').focus({ preventScroll: true });
  }
  function close(refocus) {
    const id = state.sel;
    if (!id) return;
    state.sel = null;
    history.replaceState(null, '', location.pathname + location.search);
    render();
    if (refocus) tickOf(id).focus({ preventScroll: true });
  }
  function step(dir) {
    const list = STUDIES.filter(s => state.types.has(s.cat));
    if (!list.length) return;
    const i = list.indexOf(byId[state.sel]);
    const next = list[i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length];
    select(next.id);
    if (!sheet.contains(document.activeElement)) tickOf(next.id).focus();  // focus follows the selection along the timeline
  }

  // ── Read-outs ────────────────────────────────────────────────────────
  function count() {
    const o = pad(), list = STUDIES.filter(s => state.types.has(s.cat));
    const inside = list.filter(s => { const p = map.project([s.lng, s.lat]); return p.x > o.left - 14 && p.x < innerWidth - o.right + 14 && p.y > o.top - 40 && p.y < innerHeight - o.bottom + 14; }).length;
    $('#showing').innerHTML = `In view <b>${inside} / ${list.length}</b>`;
    $('#outside').textContent = list.length - inside ? `+${list.length - inside}` : '';
  }
  function hud() {
    const c = map.getCenter(), z = map.getZoom();
    $('#coords').textContent = `${c.lat.toFixed(4)}° N  ${(-c.lng).toFixed(4)}° W  Z ${z.toFixed(1)}`;
    const mpp = 78271.517 * Math.cos(c.lat * Math.PI / 180) / 2 ** z;  // metres per pixel, 512 px tiles
    const miles = [50, 20, 10, 5, 2, 1, 0.5, 0.25, 0.1].find(m => m * 1609.344 / mpp <= 120) || 0.1;
    $('#scale').style.width = (miles * 1609.344 / mpp).toFixed(0) + 'px';
    $('#scale-label').textContent = miles + ' mi';
    map.getContainer().classList.toggle('near', z >= 10.8);  // county names are for the far view
  }
  let queued = false;
  map.on('move', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; labels(); hud(); }); } });
  map.on('moveend', count);
  map.on('resize', () => { labels(); count(); });

  // A segment answers when pointed at or tapped: it lights up and prints its limits.
  let litId = null;
  function probe(e) {
    if (!ready) return;
    const f = map.queryRenderedFeatures([[e.point.x - 5, e.point.y - 5], [e.point.x + 5, e.point.y + 5]], { layers: ['segments'] })[0];
    if (litId !== null && (!f || f.id !== litId)) map.setFeatureState({ source: 'segments', id: litId }, { hover: false });
    litId = f ? f.id : null;
    tip.hidden = !f;
    map.getCanvas().style.cursor = f ? 'crosshair' : '';
    if (!f) return;
    map.setFeatureState({ source: 'segments', id: f.id }, { hover: true });
    const p = f.properties;
    tip.textContent = `Seg ${p.id} · ${p.name} · ${p.from} to ${p.to}` + (p.lanes ? ` · ${p.lanes} lanes` : '');
    const x = Math.max(12, Math.min(e.point.x + 14, innerWidth - tip.offsetWidth - 12));  // kept on screen
    const y = Math.min(innerHeight - tip.offsetHeight - 12, e.point.y + 16);
    tip.style.translate = `${x}px ${y}px`;
  }
  map.on('mousemove', probe);
  map.on('click', probe);
  map.on('mouseout', () => probe({ point: { x: -99, y: -99 } }));

  // ── Controls ─────────────────────────────────────────────────────────
  $('#types').addEventListener('click', e => {
    const b = e.target.closest('[data-type]');
    if (!b) return;
    state.types.has(b.dataset.type) ? state.types.delete(b.dataset.type) : state.types.add(b.dataset.type);
    if (state.sel && !state.types.has(byId[state.sel].cat)) close(); else render();
  });
  $$('[data-layer]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.layer === 'streets') return !state.streets && !navigator.onLine ? offline() : streets(!state.streets);
    state[b.dataset.layer] = !state[b.dataset.layer];
    render();
  }));
  $$('[data-view]').forEach(b => b.addEventListener('click', () => {
    const list = STUDIES.filter(s => state.types.has(s.cat));
    const all = b.dataset.view === 'all' && list.length;
    map.fitBounds(all ? boundsOf(list.map(s => [s.lng, s.lat])) : HOME, { padding: pad(), maxZoom: 13, speed: 1.6 });
  }));
  $('#reset').addEventListener('click', () => { TYPES.forEach(t => state.types.add(t[0])); render(); });
  $('#zoom-in').addEventListener('click', () => map.zoomIn());
  $('#zoom-out').addEventListener('click', () => map.zoomOut());
  $('#sheet-close').addEventListener('click', e => close(e.detail === 0));  // closed from the keyboard: focus goes back to the timeline
  $$('[data-step]').forEach(b => b.addEventListener('click', () => step(+b.dataset.step)));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && state.sel) return close(sheet.contains(document.activeElement));
    if ((e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('.maplibregl-canvas, input, textarea, select')) return;
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
  });
  addEventListener('hashchange', () => { const id = location.hash.slice(1); if (Object.hasOwn(byId, id)) select(id); else close(); });

  render();
  hud();
  measure();
  if (document.fonts) document.fonts.ready.then(measure);

  console.assert(hit([0, 0, 10, 10], [5, 5, 15, 15]) && !hit([0, 0, 10, 10], [10, 0, 20, 10]), 'label overlap test');
  console.assert(Math.abs(ring(STUDIES[0], HALF)[16][1] - STUDIES[0].lat - HALF / 110540) < 1e-9, 'the ring reaches half a mile north');
  console.assert(pins.length === STUDIES.length && ticks.length === STUDIES.length, 'every study has a mark and a tick');
  console.assert(network.features.every(f => f.geometry.coordinates.every(l => l.length > 1)), 'every model polyline has at least two points');
})();
