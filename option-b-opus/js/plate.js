/* Draws the plates (data/plate-*.js) and the half-mile study discs as inline SVG.
   Shared by index.html and map.html. Line weights and colours live in the stylesheet. */
(function () {
  const MILE = 1609.344;
  let uid = 0;

  // A plate: layers in drawing order, clipped to its frame. Labels and the scale bar are HTML,
  // so their type keeps its size while the drawing scales.
  function drawPlate(el, plate, opts = {}) {
    const { w, h } = plate;
    const id = 'plate-clip-' + ++uid;
    const frame = plate.circle ? `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2}"` : `<rect width="${w}" height="${h}"`;
    const body = plate.layers.map(l => l.kind === 'ring'
      ? l.rings.map(r => `<circle class="pl pl-ring pl-${l.id}" cx="${r.cx}" cy="${r.cy}" r="${r.r}"/>`).join('')
      : `<path class="pl pl-${l.kind} pl-${l.id}" d="${l.d}"/>`).join('');
    // a label near the right edge reads leftward; only the end labels stay on phones (site.css)
    const labels = opts.labels === false ? '' : (plate.labels || []).map((t, i, all) =>
      `<span class="plate-label"${t.x / w > 0.85 ? ' data-side="left"' : ''}${i === 0 || i === all.length - 1 ? ' data-end' : ''} ` +
      `style="left:${(t.x / w * 100).toFixed(2)}%;top:${(t.y / h * 100).toFixed(2)}%">${t.text}</span>`).join('');
    const scale = opts.miles
      ? `<span class="plate-scale" style="width:${(opts.miles * MILE / (w * plate.mPerUnit) * 100).toFixed(2)}%"><i class="scalebar"></i>${opts.miles} mi</span>` : '';
    el.innerHTML = `<svg class="plate-svg" viewBox="0 0 ${w} ${h}" aria-hidden="true"><clipPath id="${id}">${frame}/></clipPath>` +
      `<g clip-path="url(#${id})">${body}</g>${plate.circle ? frame + ' class="plate-edge"/>' : ''}</svg>${labels}${scale}`;
  }

  // A study disc: 800 units across is one mile, so the edge is the half-mile and the dashed ring the quarter-mile.
  // paths = [buildings, county road segments]; the holder clips it round. A disc with neither says so.
  function drawDisc(el, paths) {
    if (!paths || (!paths[0] && !paths[1])) {
      el.insertAdjacentHTML('beforeend', '<span class="disc-note">No buildings or segments mapped</span>');
      return;
    }
    el.insertAdjacentHTML('afterbegin',
      `<svg class="plate-svg" viewBox="0 0 800 800" aria-hidden="true"><path class="pl pl-line pl-segments" d="${paths[1]}"/>` +
      `<path class="pl pl-fill" d="${paths[0]}"/><circle class="pl pl-ring" cx="400" cy="400" r="200"/></svg>`);
  }

  window.drawPlate = drawPlate;
  window.drawDisc = drawDisc;
})();
