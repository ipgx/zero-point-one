/* Shared runtime for the interface animations of the Tools section.
   js/mock-<tool>.js defines a mimic with MockKit.define(); js/tools.js drives it through el.mock.

   MockKit.define(name, build)
     Finds [data-mock="<name>"]. build(el) is called once, when the stage comes within a screen of the view (or on the first
     show or play); it fills el with the mimic and returns its scenes:
       [{ length: ms, enter(t) }, ...]
     enter(t) puts the mimic at the START of that scene and schedules what happens in it:
       t.at(ms, fn)                      run fn at ms
       t.step(ms, name)                  add the class "step-<name>" to el at ms (all step- classes are cleared when a scene starts)
       t.type(ms, node, text, cps)       type text into node from ms on; returns the time the typing ends
       t.count(ms, node, from, to, dur, fmt)   count a number up or down; returns the end time
     In still mode (reduced motion, or the resting picture) every scheduled thing runs at once, in order,
     so the same code draws the END state of the scene.

   el.mock = { scenes, index, playing, show(i, still), play(), pause() }
   el fires "mock:scene" (detail.index, bubbles) each time a scene starts. */
'use strict';
window.MockKit = (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  document.head.insertAdjacentHTML('beforeend', '<style>[data-mock].is-still *{transition:none!important;animation:none!important}</style>');

  function define(name, build) {
    const el = document.querySelector(`[data-mock="${name}"]`);
    if (!el) return;
    let scenes = null, index = 0, timers = [], playing = false;
    const clear = () => { timers.forEach(clearTimeout); timers = []; };

    function show(i, still = reduce.matches) {
      if (!scenes) {   // built on first use: the stages sit far down the page, and their DOM should not hold up its start
        scenes = [];   // a build that throws is not tried again
        scenes = build(el) || [];
        console.assert(scenes.length && scenes.every(s => s.length > 0 && typeof s.enter === 'function'), `mock ${name}: scenes need { length, enter }`);
      }
      if (!scenes.length) return;
      clear();
      index = ((i % scenes.length) + scenes.length) % scenes.length;
      [...el.classList].filter(c => c.startsWith('step-')).forEach(c => el.classList.remove(c));
      el.dataset.scene = index;
      el.classList.toggle('is-still', still);
      const at = (ms, fn) => { if (still) fn(); else timers.push(setTimeout(fn, ms)); };
      scenes[index].enter({
        still, at,
        step: (ms, step) => at(ms, () => el.classList.add('step-' + step)),
        type(ms, node, text, cps = 38) {
          const gap = 1000 / cps;
          if (still) node.textContent = text;
          else { at(ms, () => { node.textContent = ''; }); [...text].forEach((_, k) => at(ms + (k + 1) * gap, () => { node.textContent = text.slice(0, k + 1); })); }
          return ms + text.length * gap;
        },
        count(ms, node, from, to, dur = 900, fmt = v => Math.round(v).toLocaleString('en-US')) {
          const frames = still ? 1 : Math.max(1, Math.round(dur / 40));
          for (let k = 1; k <= frames; k++) at(ms + dur * k / frames, () => { node.textContent = fmt(from + (to - from) * k / frames); });
          return ms + dur;
        },
      });
      el.dispatchEvent(new CustomEvent('mock:scene', { detail: { index }, bubbles: true }));
      if (playing && !still) timers.push(setTimeout(() => show(index + 1), scenes[index].length));
    }

    el.mock = {
      get scenes() { return scenes ? scenes.length : 0; },
      get index() { return index; },
      get playing() { return playing; },
      show,
      play() { if (playing || reduce.matches) return; playing = true; el.classList.add('is-playing'); show(index, false); },
      pause() { if (!playing) return; playing = false; el.classList.remove('is-playing'); clear(); },
    };
    // resting picture: the end of the first scene, drawn when the stage comes within a screen of the view, until tools.js calls play()
    new IntersectionObserver(([en], io) => { if (en.isIntersecting) { io.disconnect(); if (!scenes) show(0, true); } }, { rootMargin: '100% 0px' }).observe(el);
  }

  return { define, reduce };
})();
