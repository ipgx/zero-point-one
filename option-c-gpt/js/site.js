/* index.html: the figure/ground switch, the formats stage, plates, the study wall, figures. */
(function () {
  const root = document.documentElement;

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const STUDIES = window.STUDIES || [], PLATES = window.PLATES = window.PLATES || {}, DISCS = window.STUDY_PLATES || {};

  // ── Figure / ground ──────────────────────────────────────────────────
  const mode = $('.mode');
  const setMode = m => { root.dataset.mode = m; mode.setAttribute('aria-pressed', m === 'figure'); };
  setMode(root.dataset.mode);
  mode.addEventListener('click', () => {
    setMode(root.dataset.mode === 'figure' ? 'ground' : 'figure');
    try { localStorage.setItem('mode', root.dataset.mode); } catch (e) { /* private window: the choice lasts for this page only */ }
  });

  const menu = $('.menu'), bar = $('.bar');
  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', open);
    if (open) $('.bar-nav a').focus();
  }
  menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', e => { if (!menu.contains(e.target)) toggleMenu(false); });
  bar.addEventListener('focusout', e => { if (!bar.contains(e.relatedTarget)) toggleMenu(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      toggleMenu(false);
      menu.focus();
    }
  });

  // One diagram at a time, with a direct link to the work it comes from.
  const choices = $$('.formats-list button'), plates = $$('.formats-shape .plate'), captions = $$('.formats-say > div');
  function select(i) {
    choices.forEach((btn, k) => {
      btn.setAttribute('aria-pressed', k === i);
      plates[k].hidden = captions[k].hidden = k !== i;
    });
    const el = plates[i], key = el.dataset.plate;
    if (el.firstChild) return;
    if (key === 'site') {
      const dense = STUDIES.reduce((a, b) => b.buildings > a.buildings ? b : a);
      drawDisc(el, DISCS[dense.id]);
    } else drawPlate(el, PLATES[key], { labels: false });
  }
  choices.forEach((b, i) => b.addEventListener('click', () => select(i)));
  select(0);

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
    bar.classList.toggle('solid', scrollY > 20);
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
