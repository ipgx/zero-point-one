/* ImpactLens mimic: the one-page executive report assembled from its three inputs.
   ImpactLens is a concept (deck mock-up only), so every study name and value here is made up and marked illustrative.
   Look and scene script: _work/results/briefs/impactlens.md sections 3 to 5. */
'use strict';
MockKit.define('impactlens', el => {
  const tone = { A: 'lo', B: 'lo', C: 'lo', D: 'mid', E: 'hi', F: 'hi' };
  // [study, trips added per segment, [LOS, delay s, v/c] per intersection]
  const studies = [
    ['Sample Study A (illustrative)', [120, 85, 60, 35], [['B', 14, '0.52'], ['C', 24, '0.68'], ['C', 29, '0.74'], ['D', 43, '0.86'], ['E', 62, '0.98']]],
    ['Sample Study B (illustrative)', [90, 60, 30, 20], [['C', 22, '0.61'], ['B', 12, '0.44'], ['D', 38, '0.83'], ['C', 27, '0.70'], ['C', 31, '0.77']]],
    ['Sample Study C (illustrative)', [70, 55, 25, 15], [['B', 16, '0.49'], ['B', 18, '0.55'], ['C', 25, '0.66'], ['D', 47, '0.89'], ['D', 51, '0.92']]],
  ];
  const cursor = '<svg class="il-cursor" viewBox="0 0 16 22"><path d="M1 1v17l4.5-4 3 7 3-1.4-3-6.8H15z" fill="#18202B" stroke="#FDFCFA" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  const card = (cls, [study, trips, ints]) => `
    <div class="il-card ${cls}">
      <div class="il-head"><b>Executive summary</b><span>ImpactLens</span></div>
      <p class="il-study">${study}</p>
      <p class="il-label">Segments · trips added</p>
      <div class="il-bars">${trips.map((v, k) => `
        <div class="il-bar" style="--w:${v / trips[0] * 100}%;--k:${k}"><span>Segment ${k + 1}</span><i>${k ? '' : '<em>Prop share: $X (illustrative)</em>'}</i><b>${v}</b></div>`).join('')}
      </div>
      <p class="il-label">Intersections · LOS</p>
      <div class="il-tiles">${ints.map(([los, d, vc], k) => `
        <div class="il-tile il-${tone[los]}" style="--k:${k}"><b>${los}</b><small>Int. ${k + 1}</small><small class="il-d">${d} s · ${vc}</small></div>`).join('')}
      </div>
      <div class="il-foot"><span class="il-btn">Download report${cls.includes('front') ? cursor : ''}</span><span class="il-note">One page · report layout is illustrative</span></div>
      <span class="il-pdf">PDF</span>
    </div>`;
  const [A] = studies;
  const row = cells => `<div class="il-row">${cells.map(c => `<span>${c}</span>`).join('')}</div>`;

  el.innerHTML = `
    <div class="il" aria-hidden="true">
      <div class="il-top"><span class="il-pill">ImpactLens · concept</span><span class="il-tag">Illustrative data</span></div>
      <div class="il-side">
        <p class="il-kicker">Three inputs, one report</p>
        <ol class="il-inputs">
          <li class="il-in"><span class="il-n">1</span><div><b>Segments</b><span class="il-desc">Prop share and trips added</span>
            <div class="il-more"><div>${A[1].map((v, k) => row([`Segment ${k + 1}`, `${v} trips`, '$X'])).join('')}</div></div></div></li>
          <li class="il-in"><span class="il-n">2</span><div><b>Intersections</b><span class="il-desc">Synchro LOS, delay and v/c</span>
            <div class="il-more"><div>${A[2].map(([los, d, vc], k) => row([`Int. ${k + 1}`, los, `${d} s`, vc])).join('')}</div></div></div></li>
          <li class="il-in"><span class="il-n">3</span><div><b>Report</b><span class="il-desc">One click, one page</span>
            <div class="il-more"><div>${row(['Download report', 'one-page summary'])}</div></div></div></li>
        </ol>
        <div class="il-readers">
          <p class="il-kicker">Read in five minutes</p>
          <div class="il-chips"><span>County engineer</span><span>Commissioner</span><span>Developer</span></div>
          <p class="il-cap"></p>
        </div>
      </div>
      <div class="il-desk">${card('il-back il-b2', studies[2])}${card('il-back il-b1', studies[1])}${card('il-front', A)}</div>
      <p class="il-same">Same format, every study</p>
      <p class="il-fn">Report layout is illustrative</p>
    </div>`;

  const q = s => [...el.querySelectorAll(s)];
  const rows = q('.il-in'), vals = q('.il-front .il-bar b'), [cap] = q('.il-cap');
  // Each scene starts from the picture the earlier scenes built (has-*), then plays its own steps.
  function reset(i, built) {
    ['bars', 'tiles', 'sheet'].forEach((c, k) => el.classList.toggle('has-' + c, k < built));
    rows.forEach((r, k) => { r.classList.toggle('is-on', k === i); r.classList.toggle('is-done', k < i); });
    vals.forEach((v, k) => { v.textContent = A[1][k]; });
    cap.textContent = '';
  }
  const plan = [
    [6500, 0, t => {   // 1 Segment impact at a glance
      t.step(300, 'in'); t.step(1500, 'bars');
      vals.forEach((v, k) => { v.textContent = '0'; t.count(1500 + k * 120, v, 0, A[1][k], 900); });
      t.step(3300, 'share');
    }],
    [6500, 1, t => { t.step(300, 'in'); t.step(1500, 'tiles'); t.step(2700, 'delay'); t.step(3900, 'pulse'); }],   // 2 Intersections
    [6000, 2, t => { t.step(300, 'in'); t.step(900, 'cursor'); t.step(2200, 'click'); t.step(2700, 'sheet'); }],    // 3 One-click report
    [6500, 3, t => { t.step(400, 'readers'); t.type(1700, cap, 'Approve, condition or mitigate'); }],                // 4 Read in five minutes
    [7000, 3, t => { t.step(500, 'stack'); t.step(1300, 'same'); }],                                                   // 5 Same format every study
  ];
  return plan.map(([length, built, play], i) => ({ length, enter(t) { reset(i, built); play(t); } }));
});
