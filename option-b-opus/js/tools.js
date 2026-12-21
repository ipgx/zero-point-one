/* Tool sheets: drives each interface animation (el.mock, see js/mock-kit.js) and its film.
   A stage plays while at least half of it is on screen and the tab is visible; the visitor's pause, a picked feature
   or a playing film hold it. With reduced motion nothing plays by itself: the features switch still scenes. */
'use strict';
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const runs = [];

  document.querySelectorAll('.tk-sheet').forEach(sheet => {
    const stage = sheet.querySelector('.tk-mock'), video = sheet.querySelector('.tk-film video');
    const m = stage && stage.mock;

    if (video) {
      new IntersectionObserver(([en]) => { if (!en.isIntersecting) video.pause(); }).observe(video);
      // the poster is fetched when the film comes within a screen of the view.
      // shortcut: without JS a film shows no poster, print poster= again in tools/page_tools.py if that matters
      new IntersectionObserver(([en], io) => { if (en.isIntersecting) { video.poster = video.dataset.poster; io.disconnect(); } }, { rootMargin: '100% 0px' }).observe(video);
    }
    if (!m) {  // mimic missing or failed: the features stay a plain list of buttons that do nothing harmful, and Play goes
      const b = sheet.querySelector('.tk-play');
      if (b) b.hidden = true;
      return;
    }

    const btn = sheet.querySelector('.tk-play');
    const ticks = [...sheet.querySelectorAll('.tk-tick')];
    const feats = [...sheet.querySelectorAll('.tk-feat[data-scene]')];
    let seen = false, held = false;

    const mark = i => {
      feats.forEach((f, k) => k === i ? f.setAttribute('aria-current', 'true') : f.removeAttribute('aria-current'));
      ticks.forEach((t, k) => { t.classList.toggle('on', k < i); t.classList.toggle('now', k === i); });
    };
    const stop = () => { if (m.playing) { m.pause(); m.show(m.index, true); } };  // pause on the scene's end picture, not halfway
    const face = () => { btn.textContent = m.playing ? 'Pause' : 'Play'; btn.toggleAttribute('data-on', m.playing); };  // the label says what a press does
    const run = () => {
      if (seen && !held && !document.hidden && !(video && !video.paused) && !reduce.matches) m.play(); else stop();
      face();
    };
    runs.push(run);

    stage.addEventListener('mock:scene', e => mark(e.detail.index));
    mark(m.index);
    btn.hidden = reduce.matches;
    btn.addEventListener('click', () => { held = m.playing; if (!held) { seen = true; if (video) video.pause(); } run(); });  // asking for the animation pauses the film
    feats.forEach(f => f.addEventListener('click', () => {
      held = true;
      stop();
      // on a phone the list sits under the stage: bring the stage back when less than half of it shows below the bar
      const r = stage.getBoundingClientRect(), top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      if (Math.min(r.bottom, innerHeight) - Math.max(r.top, top) < r.height / 2) stage.scrollIntoView({ block: 'nearest' });
      m.show(+f.dataset.scene, reduce.matches);  // plays that one scene once, then rests on its end picture
      face();
    }));
    if (video) ['play', 'pause', 'ended'].forEach(ev => video.addEventListener(ev, run));
    new IntersectionObserver(([en]) => { seen = en.intersectionRatio >= .5; run(); }, { threshold: [0, .5, 1] }).observe(stage);
  });

  document.addEventListener('visibilitychange', () => runs.forEach(r => r()));
})();
