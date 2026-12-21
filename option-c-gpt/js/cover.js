/* Central Florida, on the degree scale of an astrolabe. Only the pinpoints
   move. The engraving, terrain and projected road layers are drawn once. */
(() => {
  const root = document.documentElement;
  const sky = document.getElementById('sky');
  const chart = document.getElementById('chart');
  const pulse = document.getElementById('pulse');
  const [prev, next, pause] = document.querySelectorAll('.cv-controls button');
  const caption = document.querySelector('.cv-controls p');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const degrees = Math.PI / 180;
  const views = [
    ['Regional network', 'Central Florida’s CFRPM v7 road network, centered on Orlando with north at the top.'],
    ['Interstate 4', 'Interstate 4 in Orange County, from the Osceola line north to the Seminole line.'],
    ['Road capacity', 'County road segments with volume-to-capacity data. The warmest lines exceed capacity.']
  ];
  let view = 0, light, brass, white, seed, particles;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const jitter = () => rand() + rand() + rand() - 1.5;
  const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  const g = chart.getContext('2d'), p = pulse.getContext('2d');
  const city = [-81.379, 28.541];
  const interstate = OC_SEGMENTS.features.filter(f => f.properties.name === 'Interstate 4')
    .flatMap(f => f.geometry.coordinates);
  const decode = (line, scale) => {
    const pts = [];
    let x = 0, y = 0;
    for (let i = 0; i < line.length; i += 2) pts.push([(x += line[i]) / scale, (y += line[i + 1]) / scale]);
    return pts;
  };
  const network = COVER.roads.map(r => ({ ...r, lines: r.lines.map(l => decode(l, 1e4)) })).reverse();
  const ratios = [[], [], [], []];
  COVER.walls.forEach(w => ratios[w.vc < .5 ? 0 : w.vc < .85 ? 1 : w.vc <= 1 ? 2 : 3].push(decode(w.line, 1e5)));
  console.assert(ratios[3].length === COVER.meta.over && interstate.length, 'Check capacity classes and I-4 geometry');

  function line(c, pts, color, width = 1) {
    c.beginPath();
    pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function dot(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  }
  function glow(c, x, y, r, color) {
    const grad = c.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = grad;
    c.fillRect(x - r, y - r, 2*r, 2*r);
  }
  function star(c, x, y, length, color) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const [dx, dy] = polar(length * (i % 2 ? .1 : 1), i * tau / 8);
      c.lineTo(x + dx, y + dy);
    }
    c.fill();
  }
  function ring(x, y, r, color, width = 1, from = 0, to = tau) {
    g.beginPath();
    g.arc(x, y, r, from, to);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }

  // A stippled horizon, separate from the measured chart.
  function landscape() {
    const w = sky.clientWidth, h = sky.clientHeight, d = Math.min(2, devicePixelRatio);
    sky.width = Math.round(w * d);
    sky.height = Math.round(h * d);
    const c = sky.getContext('2d');
    c.scale(d, d);
    const phone = w <= 740;
    const cx = chart.parentNode.offsetLeft + (phone ? chart.parentNode.offsetWidth / 2 : 0);
    const cy = chart.parentNode.offsetTop + (phone ? chart.parentNode.offsetHeight / 2 : 0);
    const r = chart.parentNode.offsetWidth;
    glow(c, cx, cy, r, light ? '#ebcf94a0' : '#23416dcc');
    glow(c, 0, .9*h, .59*h, light ? '#ce87462b' : '#8e492124');
    const n = w*h / 420;
    for (let i = 0; i < n; i++) {
      const x = rand()*w, y = rand()*h, size = rand() ** 5;
      c.globalAlpha = (.12 + rand()*.62) * (x < .44*w && !phone ? .5 : 1);
      dot(c, x, y, .22 + size*.73, i % 3 ? white : brass);
      if (size > .925) star(c, x, y, 2 + rand()*3, brass);
    }
    c.globalAlpha = 1;
    const base = h - parseFloat(getComputedStyle(document.querySelector('.cv-foot')).height);
    const height = phone ? 90 : h * .17;
    const sand = light ? '#9d5b24' : '#da9551';
    for (let k = 0; k < 3; k++) {
      const ridge = (t, j) => base - height * (.62 - k*.17 + Math.sin(t*8 + k*1.5 + j*.12)*.23 +
        .18*Math.cos(13*t - k*1.9 + j*.7) + .06*Math.sin(t*25+j)) + height*j*.8;
      for (let i = 0; i < 57; i++) {
        const points = [];
        for (let x = 0; x <= w + 4; x += 4) points.push([x, ridge(x/w, i/56)]);
        line(c, points, sand + (i === 0 ? '68' : '26'), i === 0 ? .65 : .45);
      }
      for (let i = 0; i < w*12; i++) {
        const t = rand(), x = w*t, y = ridge(t,0)+jitter()*height*.48*rand()**2;
        c.fillStyle = sand + (i%7 ? '46' : 'aa');
        c.fillRect(x, y, .3+rand(), .3+rand());
      }
    }
    const fade = c.createLinearGradient(0, base-height, 0, base+15);
    const bg = light ? '#f5ecd9' : '#080f1e';
    fade.addColorStop(0, bg+'00');
    fade.addColorStop(1, bg);
    c.fillStyle = fade;
    c.fillRect(0, base-height, w, h);
    // Fine grain keeps the open sky and the sand on the same surface.
    const grain = document.createElement('canvas');
    grain.width = grain.height = 150;
    const tile = grain.getContext('2d');
    for (let i = 0; i < 11000; i++) {
      tile.fillStyle = rand() < .5 ? '#ffe6b60a' : '#080d1b18';
      tile.fillRect(Math.floor(rand()*150), Math.floor(rand()*150), 1, 1);
    }
    c.fillStyle = c.createPattern(grain, 'repeat');
    c.fillRect(0,0,w,h);
  }

  function label(text, x, y, size, color = white) {
    g.font = size+'px "JetBrains Mono", monospace';
    g.letterSpacing = size*.16+'px';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillStyle = color;
    g.fillText(text,x,y);
  }

  function dial() {
    const gold = brass + 'ce';
    ring(0,0,391,brass+'50',.85);
    ring(0,0,385,gold,1.3);
    ring(0,0,363,gold,.8);
    ring(0,0,358,brass+'80',.8);
    ring(0,0,332,brass+'54',.9);
    for (let i = 0; i < 360; i++) {
      const a = (i-90)*degrees;
      const len = i%10===0 ? 21 : i%5===0 ? 13 : 6;
      line(g,[polar(385-len,a),polar(385,a)],i%5 ? brass+'8c' : gold,i%5 ? .8 : 1.3);
      if (!(i%30)) {
        const [x,y] = polar(346,a);
        g.save();
        g.translate(x,y);
        g.rotate(i*degrees);
        if (i%90) label(String(i).padStart(3,'0')+'°',0,0,11,brass);
        else star(g,0,0,8,brass);
        g.restore();
      }
      if (!(i%15)) dot(g,...polar(391,a),1.8,brass);
    }
    for (const [i,dir] of ['N','E','S','W'].entries()) {
      const a = (i-1)*Math.PI/2;
      line(g,[polar(377,a),polar(407,a)],gold,1);
      star(g,...polar(391,a),9,brass);
      label(dir,...polar(421,a),16,brass);
    }
    for (let i=0;i<4;i++) ring(0,0,396,gold,2,(i*90+32)*degrees,(i*90+58)*degrees);
  }

  // The light on each body faces the center of the dial.
  function moon(x, y, r) {
    g.save();
    g.translate(x,y);
    g.rotate(Math.atan2(y,x));
    const grad = g.createRadialGradient(-r*.72,0,0,0,0,r*1.02);
    // A crescent in shadow and a burnished face on the sunward side.
    const shade = g.createLinearGradient(-r,0,r,0);
    shade.addColorStop(0,'#fff3bc');
    shade.addColorStop(.27,'#dfa04b');
    shade.addColorStop(.66,'#954b21');
    shade.addColorStop(1,'#562811');
    dot(g,0,0,r,shade);
    g.clip();
    grad.addColorStop(0,'#ffeab582');
    grad.addColorStop(1,'#a6591100');
    dot(g,0,0,r,grad);
    for (let i=0;i<r*r*4;i++) {
      const dx = (rand()*2-1)*r, dy = jitter()*r;
      g.fillStyle = rand() > .5 ? '#fff2b557' : '#5d28094f';
      g.fillRect(dx,dy,.3+rand()*1.2,.4+rand()*.7);
    }
    dot(g,r*.75,0,r*.87,'#070e20b5');
    g.restore();
    ring(x,y,r,brass+'d0',.9);
  }

  function orbits() {
    g.save();
    g.rotate(-31*degrees);
    for (const [a,b,opacity] of [[565,177,'c0'],[558,171,'42'],[494,267,'72']]) {
      g.strokeStyle = brass+opacity;
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(0,0,a,b,0,0,tau);
      g.stroke();
    }
    for (const t of [.46, 2.72, 3.59, 5.43]) {
      const x = 565*Math.cos(t), y = 177*Math.sin(t);
      glow(g,x,y,18,brass+'60');
      dot(g,x,y,3,white);
    }
    g.restore();
    const [x,y] = polar(385,-45*degrees);
    glow(g,x,y,111,'#ed8e333d');
    ring(x,y,60,brass+'95',.8);
    ring(x,y,65,brass+'60',.7);
    moon(x,y,47);
    const [dx,dy] = polar(389,145*degrees);
    ring(dx,dy,29,brass+'a5');
    moon(dx,dy,19);
    for (const [angle,size] of [[209,12],[-14,10],[63,17],[-115,6]]) {
      const [px,py] = polar(385,angle*degrees);
      glow(g,px,py,size*3,brass+'75');
      star(g,px,py,size,white);
    }
  }
  function map() {
    const zoom = view === 1;
    const [lon,lat] = zoom ? [-81.422,28.494] : city;
    const scale = zoom ? 1800 : 445;
    const point = ([x,y]) => [(x-lon)*Math.cos(lat*degrees)*scale,(lat-y)*scale];
    const small = chart.clientWidth < 680;
    const width = small ? 1.38 : 1;
    const path = lines => {
      const trace = new Path2D();
      for (const coords of lines) {
        const pts = coords.map(point);
        trace.moveTo(...pts[0]);
        for (let i=1; i<pts.length; i++) trace.lineTo(...pts[i]);
      }
      return trace;
    };
    function stroke(trace, color, w) {
      g.lineWidth = w*width;
      g.strokeStyle = color;
      g.stroke(trace);
    }

    g.save();
    dot(g,0,0,332,light ? '#f6e8c675' : '#081022b5');
    g.clip();
    g.lineCap = g.lineJoin = 'round';
    g.setLineDash([2,6]);
    for (const r of [108,216,287]) ring(0,0,r,brass+'63');
    for (let i = 0; i < 6; i++) {
      const angle = i*tau/12;
      line(g,[polar(-332,angle),polar(332,angle)],brass+'60',.85);
    }
    g.setLineDash([]);
    const layers = network.map(r => ({...r, trace: path(r.lines)}));
    const weights = {local:.45, collector:.65, arterial:.87, freeway:1.18};
    const colors = light ? {local:'#4c628b',collector:'#444f73',arterial:'#3e404a',freeway:'#863b11'} :
      {local:'#83abc7',collector:'#b5cae5',arterial:'#ffc580',freeway:'#ffbb53'};
    const capacity = view === 2;
    particles = [];
    if (!light) g.globalCompositeOperation = 'lighter';
    // Constellations grow out of real road junctions, denser where links meet.
    for (const {cls,lines} of layers) {
      for (const road of lines) {
        const [x,y] = point(road[0]);
        if (x*x+y*y > 345**2) continue;
        if (!capacity) {
          const hot = cls === 'freeway' || cls === 'arterial';
          if (rand() < .25) glow(g,x,y,rand()*27+7,colors[cls]+(light?'0b':'08'));
          for (let i = 0; i < (zoom ? 16 : 8); i++) {
            const scatter = (rand()**2)*42;
            g.fillStyle = colors[cls]+(i%3 ? '66' : 'b0');
            const size = rand()*(hot ? 1.8 : 1.3);
            g.fillRect(x+jitter()*scatter,y+jitter()*scatter,size,size);
          }
          if (rand()<.06) star(g,x,y,rand()*4+1,colors[cls]+'ab');
        }
        if (cls !== 'local' && rand() < .074 && Math.hypot(x,y) < 308) {
          particles.push({x,y,phase:rand()*tau,r:1+rand()*3});
        }
      }
    }
    g.globalCompositeOperation = 'source-over';
    for (const {cls,lanes,trace} of layers) {
      const color = colors[cls], w = weights[cls]*(.68 + lanes*.17)*(zoom ? 1.35 : 1);
      if (!capacity) stroke(trace,color+'22',w*3.6);
      stroke(trace, color + (capacity ? '49' : zoom ? '90' : 'cc'), w);
    }
    if (capacity) {
      const palette = light ? ['#526990','#006559','#a85d00','#951831'] : ['#8da9cb','#82dfd3','#ffce79','#ff714c'];
      ratios.forEach((lines,i) => stroke(path(lines),palette[i],1+i*.53));
      const labels = ['<0.5','0.5–<0.85','0.85–1','>1'];
      const offset = small ? 112 : 98;
      g.fillStyle = light ? '#f5ecd9f7' : '#080f1eef';
      g.fillRect(-offset*2,170,offset*4,small?79:62);
      label('VOLUME / CAPACITY',0,small?190:186,small?20:13);
      labels.forEach((t,i) => {
        const x = offset*(i-1.5);
        line(g,[[x-30,small?210:201],[x+30,small?210:201]],palette[i],4);
        label(t,x,small?232:216,small?18:13);
      });
    } else {
      const i4 = path(interstate);
      stroke(i4,brass+'40',12);
      stroke(i4,light ? '#a14208' : '#ff8a24',5);
      stroke(i4,light ? '#e6923a' : '#fffacf',2);
    }
    g.restore();

    function pin(geo, name, tx, ty) {
      const [x,y] = point(geo), sign = Math.sign(tx - x);
      const size = small ? 20 : 13;
      const len = name.length * size * .8;
      const start = tx-sign*(len/2+9);
      line(g,[[x,y],[start-sign*22,ty],[start,ty]],white,.95*width);
      glow(g,x,y,34,brass+'ac');
      ring(x,y,7,white,1.4);
      star(g,x,y,17,white);
      dot(g,x,y,3,white);
      g.fillStyle=light?'#f5ecd9f5':'#081022eb';
      g.fillRect(tx-len/2-7,ty-size, len+14, size*2);
      label(name,tx+1,ty+1,size);
    }
    pin(city,'ORLANDO',zoom?204:155,zoom?-113:28);
    if (view===0) {
      pin([-81.315,29.055],'DELAND',-100,-254);
      pin([-81.5365,28.6687],'APOPKA',-198,-88);
    }
    if (zoom) pin(interstate[0][0],'I-4',-38,202);
  }

  let running = !still.matches, visible = false, frame, last = 0, time = 0;
  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (now - last < 33) return;
    time += Math.min(now - last,60) / 1000;
    last = now;
    p.clearRect(-600,-600,1200,1200);
    for (const {x,y,phase,r} of particles) {
      const a = (.5+.5*Math.sin(time*.87+phase))**5;
      if (a<.04) continue;
      p.globalAlpha = a;
      star(p,x,y,r*1.55,white);
      dot(p,x,y,1.3,white);
    }
    p.globalAlpha = 1;
    const t = time*.065 + .38;
    p.save();
    p.rotate(-31*degrees);
    const x = 565*Math.cos(t), y = 177*Math.sin(t);
    glow(p,x,y,20,brass+'9d');
    star(p,x,y,10,white);
    dot(p,x,y,2.5,white);
    p.restore();
  }
  function play() {
    cancelAnimationFrame(frame);
    if (running && visible && !document.hidden) frame = requestAnimationFrame(animate);
    pause.hidden = still.matches;
    pause.setAttribute('aria-label', running ? 'Pause animation' : 'Play animation');
    pause.querySelector('path').setAttribute('d',running?'M5 2v12m6-12v12':'M4 2l9 6-9 6z');
  }
  function engrave() {
    seed = 2026;
    light = root.dataset.mode === 'figure';
    brass = light ? '#8c521a' : '#efba72';
    white = light ? '#14233a' : '#fff0ce';
    landscape();
    const resolution = Math.min(2200, Math.round(chart.clientWidth * Math.max(1.5,devicePixelRatio)));
    for (const c of [g,p]) {
      c.canvas.width = c.canvas.height = resolution;
      c.scale(resolution/1200,resolution/1200);
      c.translate(600,600);
    }
    map();
    dial();
    orbits();
    chart.parentNode.setAttribute('aria-label',views[view][1]);
  }
  function change(step) {
    view = (view+step+views.length)%views.length;
    caption.innerHTML = '<span class="micro">Fig. 0'+(view+1)+'</span> '+views[view][0];
    engrave();
    if (!still.matches) chart.animate([{opacity:.45},{opacity:1}], {duration:620,easing:'ease-out'});
  }
  prev.addEventListener('click',()=>change(-1));
  next.addEventListener('click',()=>change(1));
  pause.addEventListener('click',()=>{running=!running;play();});
  still.addEventListener('change',()=>{ running=!still.matches; play(); });
  new MutationObserver(engrave).observe(root,{attributes:true,attributeFilter:['data-mode']});
  new ResizeObserver(engrave).observe(sky);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;play();}).observe(chart);
  document.addEventListener('visibilitychange',play);
})();
