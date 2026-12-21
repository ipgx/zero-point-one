/* index.html: the bone / deep switch, the formats stage, plates, the study wall, figures. */
(function () {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const STUDIES = window.STUDIES || [], PLATES = window.PLATES = window.PLATES || {}, DISCS = window.STUDY_PLATES || {};

  // ── Bone / deep: the light and the dark ground (kept as data-mode figure / ground) ──
  const mode = $('.mode');
  const setMode = m => { root.dataset.mode = m; mode.setAttribute('aria-pressed', m === 'figure'); };
  setMode(root.dataset.mode);
  mode.addEventListener('click', () => {
    setMode(root.dataset.mode === 'figure' ? 'ground' : 'figure');
    try { localStorage.setItem('mode', root.dataset.mode); } catch (e) { /* private window: the choice lasts for this page only */ }
  });

  // ── Formats: one sheet of paper takes the shape of each kind of work as the page scrolls ──
  (function formats() {
    const sec = $('.formats');
    if (!sec || still) return;
    const shape = $('.formats-shape', sec), items = $$('.formats-list li', sec), says = $$('.formats-say > div', sec), plates = $$('.plate', shape);
    plates.forEach(el => {
      if (el.dataset.plate === 'site') {
        const dense = STUDIES.reduce((a, b) => (b.buildings > a.buildings ? b : a), STUDIES[0]);
        if (dense) drawDisc(el, DISCS[dense.id]);
      } else if (PLATES[el.dataset.plate]) drawPlate(el, PLATES[el.dataset.plate]);
    });
    const N = items.length;
    let presets = [], active = -1, queued = false;
    function update() {
      queued = false;
      const r = sec.getBoundingClientRect();
      const p = Math.min(0.9999, Math.max(0, -r.top / (r.height - innerHeight)));
      const f = p * N, i = Math.floor(f), t = Math.max(0, (f - i - 0.6) / 0.4);  // hold a shape, then move to the next
      const e = t * t * (3 - 2 * t), a = presets[i], b = presets[Math.min(N - 1, i + 1)];
      ['--w', '--h', '--r'].forEach((name, k) => shape.style.setProperty(name, (a[k] + (b[k] - a[k]) * e).toFixed(1) + 'px'));
      const now = Math.min(N - 1, i + (e > 0.5 ? 1 : 0));
      if (now === active) return;
      active = now;
      items.forEach((el, k) => el.classList.toggle('on', k === now));
      says.forEach((el, k) => { el.classList.toggle('on', k === now); el.inert = k !== now; });
      plates.forEach(el => el.classList.toggle('on', +el.dataset.format === now));
    }
    function measure() {
      const vw = innerWidth, vh = innerHeight, small = vw <= 1000;
      const title = $('.formats-title', sec), titleBottom = title.offsetTop + title.offsetHeight;  // the sheet is centred, so it clears the title by staying this far off both edges
      const W = small ? vw - 32 : Math.min(vw * 0.5, vw * 0.75 - 300), H = small ? Math.max(180, vh - 470) : Math.min(vh * 0.72, vh - 2 * (titleBottom + 12));
      const fit = (ratio, maxW, maxH) => { const h = Math.min(maxH, maxW / ratio); return [h * ratio, h]; };
      const [sw, sh] = fit(4, small ? vw - 32 : vw * 0.88, H), d = Math.min(W, H);
      const [mw, mh] = fit(2500 / 2700, W, H), [pw, ph] = fit(0.72, W, H);
      // [sheet width, sheet height, corner radius, drawing width]: strip, disc, mosaic, plan sheet, site
      presets = [[sw, sh, 0, sw], [d, d, d / 2, d], [mw, mh, 0, mw], [pw, ph, 0, pw * 0.84], [d * 0.46, d * 0.46, d * 0.23, d * 0.46]];
      plates.forEach(el => { el.style.width = presets[+el.dataset.format][3].toFixed(0) + 'px'; });
      active = -1;
      update();
    }
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener('resize', measure);
    measure();
  })();

  // ── Plates and discs are drawn as they come near the screen ──────────
  const draw = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return;
    const el = en.target, key = el.dataset.plate;
    const plate = () => { if (PLATES[key]) drawPlate(el, PLATES[key], { miles: +el.dataset.miles }); };
    draw.unobserve(el);
    if (el.classList.contains('site-disc')) drawDisc(el, DISCS[el.parentNode.dataset.id]);
    else if (PLATES[key]) plate();
    // a plate far down the page (the transit plates) brings its data when it comes near
    else document.head.append(Object.assign(document.createElement('script'), { src: `data/plate-${key}.js`, onload: plate }));
  }), { rootMargin: '700px 0px' });
  $$('.work .plate[data-plate], .site-disc').forEach(el => draw.observe(el));

  const seen = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('in'); seen.unobserve(en.target); }
  }), { threshold: 0.12 });
  $$('.reveal, .grow, .plate-box').forEach(el => seen.observe(el));  // a plate unfolds when its box is seen

  // ── Study wall: the type chips filter the discs and the index table ──
  const chips = $$('.chip');
  chips.forEach(chip => chip.addEventListener('click', () => {
    const cat = chip.dataset.cat;
    chips.forEach(c => c.setAttribute('aria-pressed', c === chip));
    $$('.site, table.index tbody tr').forEach(el => { el.hidden = cat !== 'all' && el.dataset.cat !== cat; });
  }));

  // ── Figures open at full size ────────────────────────────────────────
  const box = $('.lightbox');
  if (box) {
    $$('.fig').forEach(fig => fig.addEventListener('click', () => {
      const img = $('img', box), d = fig.dataset;
      img.src = d.full;
      img.alt = d.shows;
      $('.lightbox-kind', box).textContent = d.kind;
      $('.lightbox-title', box).textContent = d.title;
      $('.lightbox-shows', box).textContent = d.shows;
      $('.lightbox-note', box).textContent = d.note;
      box.showModal();
      root.classList.add('locked');
    }));
    box.addEventListener('click', e => { if (e.target === box || e.target.closest('.lightbox-close')) box.close(); });
    box.addEventListener('close', () => root.classList.remove('locked'));  // Escape closes it too
  }

  // ── The bar marks the section on screen ──────────────────────────────
  // the last section whose top has passed half the screen: a tall section stays marked all the way through
  const links = $$('.bar-nav a'), targets = links.map(a => $(a.hash));
  function spy() {
    let on = -1;
    targets.forEach((t, k) => { if (t && t.getBoundingClientRect().top < innerHeight / 2) on = k; });
    links.forEach((a, k) => (k === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  }
  addEventListener('scroll', spy, { passive: true });
  spy();

  // ── Deep links land again once the web fonts have swapped in and moved the text ──
  let id = '';
  try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* a malformed hash names no section */ }
  const target = id && document.getElementById(id);
  if (target) document.fonts.ready.then(() => { if (performance.now() < 4000) target.scrollIntoView({ behavior: 'instant' }); });
  // smooth scrolling starts after load: a smooth first jump to the hash makes the re-scroll above overshoot
  addEventListener('load', () => root.classList.add('loaded'));
})();
