/* Work section: the hero fish lives among the Work cards. It wanders freely, and
   whenever it crosses a card image it swims INSIDE it, between the picture and its
   cut-out screens (work-*-fg.webp). It bends its body as it swims (the drawing is
   redrawn in thin slices on a canvas, offset by a travelling wave that grows toward
   the tail), glides and bursts like a real fish, and darts away from the cursor.
   Paused while the grid is off screen. */
(function(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var grid = document.querySelector('#work .project-grid'); if (!grid) return;
  var img = new Image(); img.src = 'fish-jump.svg';
  var cv = document.createElement('canvas'); cv.className = 'fs-fish'; cv.setAttribute('aria-hidden', 'true');
  grid.insertBefore(cv, grid.firstChild);
  var ctx = cv.getContext('2d');
  var FW = 150, FH = FW * 276 / 580, PAD = 14, DPR = Math.min(2, window.devicePixelRatio || 1);
  var CW = FW + PAD * 2, CH = FH + PAD * 2;
  cv.width = CW * DPR; cv.height = CH * DPR; cv.style.width = CW + 'px'; cv.style.height = CH + 'px';

  var x = -200, y = 0, hd = 0, sp = 60, phase = 0, tx = 0, ty = 0, burst = 0, nextBurst = 0;
  var mx = -1e4, my = -1e4, visible = false, last = 0, running = false, placed = false;

  function bounds(){
    // the whole screen width, so it roams the side margins and slips behind the cards
    var g = grid.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    var top = Math.max(0, -g.top) + 40, bot = Math.min(g.height, window.innerHeight - g.top) - 40;
    return { x0: -g.left + FW * .6, x1: vw - g.left - FW * .6, y0: top, y1: Math.max(top + 1, bot), w: g.width, h: g.height };
  }
  /* "Visits": now and then the fish swims INTO a card's image, between its
     background and the screens (a cut-out of the screens, data-fg, is layered on top). While visiting, a second canvas inside
     that .thumb (clipped by its rounded overflow) draws the fish on top of the
     picture, so the part inside the frame shows and the rest stays behind. */
  var visit = null, lastVisit = 0; var reTarget = 0;
  function thumbRect(el){
    var g = grid.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - g.left, y: r.top - g.top, w: r.width, h: r.height };
  }
  function visibleThumbs(){
    return [].slice.call(grid.querySelectorAll('.project-cover .thumb')).filter(function(t){
      var r = t.getBoundingClientRect(), vis = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0); return vis > r.height * .55;
    });
  }
  function layer(el){ // canvas for the fish inside this card image + the cut-out screens above it
    var oc = el.querySelector('.fs-fish-in');
    if (!oc){
      oc = document.createElement('canvas'); oc.className = 'fs-fish-in'; oc.setAttribute('aria-hidden', 'true'); el.appendChild(oc);
      var cover = el.querySelector('[data-fg]');
      if (cover && cover.tagName === 'VIDEO'){
        // video cover: the cut-out is redrawn from the playing video each frame (screens move), masked by data-fg
        var fgc = document.createElement('canvas'); fgc.className = 'project-cover-img fs-fg'; fgc.setAttribute('aria-hidden', 'true');
        fgc._mask = new Image(); fgc._mask.src = cover.getAttribute('data-fg'); fgc._video = cover; fgc.style.visibility = 'hidden';
        el.appendChild(fgc); el._fgc = fgc;
      } else if (cover){ var fgi = document.createElement('img'); fgi.src = cover.getAttribute('data-fg'); fgi.alt = ''; fgi.setAttribute('aria-hidden', 'true');
        fgi.className = 'project-cover-img fs-fg'; el.appendChild(fgi); }
    }
    return oc;
  }
  var thumbs = [].slice.call(grid.querySelectorAll('.project-cover .thumb')), drawn = [];
  function targetInVisit(){
    var r = thumbRect(visit.el), m = FW * .45;
    tx = r.x + m + Math.random() * Math.max(1, r.w - 2 * m);
    ty = r.y + r.h * .2 + Math.random() * r.h * .6;
  }
  function pickTarget(){
    var now = performance.now();
    if (visit && !visit.leaving){
      if (now < visit.until){ targetInVisit(); return; }
      visit.leaving = true; lastVisit = now;
    }
    if (!visit && now - lastVisit > 2500 && Math.random() < .75){
      var ts = visibleThumbs();
      if (ts.length){
        var el = ts[Math.floor(Math.random() * ts.length)];
        visit = { el: el, until: now + 6000 + Math.random() * 3000 };
        targetInVisit(); return;
      }
    }
    reTarget = now + 3500; // don't chase one far point forever: rethink (maybe visit a card) every few seconds
    var b = bounds();
    // prefer long horizontal runs so it crosses behind a card or two
    var W = b.x1 - b.x0, mid = b.x0 + W / 2;
    tx = x < mid ? mid + Math.random() * W / 2 : b.x0 + Math.random() * W / 2;
    ty = b.y0 + Math.random() * (b.y1 - b.y0);
  }
  function enter(){
    visit = null;
    var b = bounds(), left = Math.random() < .5;
    x = left ? b.x0 - FW : b.x1 + FW; y = b.y0 + Math.random() * (b.y1 - b.y0);
    hd = left ? 0 : Math.PI; placed = true; pickTarget();
  }
  var src = null;
  function prep(){ // rasterise the SVG once at display size, then slice that
    src = document.createElement('canvas'); src.width = FW * DPR; src.height = FH * DPR;
    src.getContext('2d').drawImage(img, 0, 0, src.width, src.height);
  }
  function draw(){
    if (!src) prep();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, CW, CH);
    var amp = 3 + Math.min(1, sp / 160) * 5, step = 2;
    for (var sx = 0; sx < FW; sx += step){
      // head is on the right of the drawing; the wave grows toward the tail (left)
      var u = 1 - sx / FW, off = amp * u * u * Math.sin(phase - u * 5.2);
      ctx.drawImage(src, sx * DPR, 0, (step + .5) * DPR, FH * DPR, PAD + sx, PAD + off, step + .4, FH);
    }
  }
  function videoFg(c, on){
    var v = c._video, m = c._mask;
    if (!on || !v.videoWidth || !m.complete || !m.naturalWidth){ c.style.visibility = 'hidden'; return; }
    if (c.width !== v.videoWidth || c.height !== v.videoHeight){ c.width = v.videoWidth; c.height = v.videoHeight; }
    var g = c.getContext('2d');
    g.globalCompositeOperation = 'copy'; g.drawImage(v, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0, c.width, c.height);
    c.style.visibility = '';
  }
  function tick(now){
    if (!visible){ running = false; return; }
    var dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (!placed || !img.complete) { if (img.complete) enter(); requestAnimationFrame(tick); return; }
    var b = bounds();
    // keep the fish near what's on screen: if it fell far out of view, re-enter from a side
    if (y < b.y0 - 260 || y > b.y1 + 260) enter();
    if (Math.hypot(tx - x, ty - y) < 50 || (!visit && now > reTarget) || ty < b.y0 - 40 || ty > b.y1 + 40) pickTarget();

    // flee the cursor
    var g = grid.getBoundingClientRect(), dxm = x - (mx - g.left), dym = y - (my - g.top), dm = Math.hypot(dxm, dym);
    var want = Math.atan2(ty - y, tx - x);
    if (dm < 190){ want = Math.atan2(dym, dxm); burst = Math.max(burst, 1); }
    // fish don't swim straight up/down: clamp pitch to ±32°
    var c = Math.cos(want) >= 0, lim = .56;
    if (c) want = Math.max(-lim, Math.min(lim, want));
    else { var a2 = Math.atan2(Math.sin(want), -Math.cos(want)); a2 = Math.max(-lim, Math.min(lim, a2)); want = Math.PI - a2; }
    var d = want - hd; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    var turn = (burst > .2 ? 3.2 : 1.3) * dt;
    hd += Math.max(-turn, Math.min(turn, d));

    // glide-and-burst speed
    if (now > nextBurst){ burst = 1; nextBurst = now + 1800 + Math.random() * 2600; }
    burst = Math.max(0, burst - dt * 1.4);
    var target = 55 + burst * 150; sp += (target - sp) * Math.min(1, dt * 3);
    x += Math.cos(hd) * sp * dt; y += Math.sin(hd) * sp * dt;
    phase += dt * (4 + sp / 14);

    draw();
    var flip = Math.cos(hd) < 0 ? -1 : 1;
    cv.style.transform = 'translate(' + (x - CW / 2) + 'px,' + (y - CH / 2) + 'px) rotate(' + (hd * 180 / Math.PI) + 'deg) scaleY(' + flip + ')';
    // whenever the fish overlaps a card image it is drawn INSIDE it (between the picture and its
    // cut-out screens), never hidden behind the card
    var R = Math.max(CW, CH) * .6;
    thumbs.forEach(function(el, i){
      var tr = thumbRect(el), hit = x > tr.x - R && x < tr.x + tr.w + R && y > tr.y - R && y < tr.y + tr.h + R;
      if (!hit && !drawn[i]) return;
      var oc = layer(el), ow = Math.round(tr.w * DPR), oh = Math.round(tr.h * DPR);
      if (oc.width !== ow || oc.height !== oh){ oc.width = ow; oc.height = oh; }
      var o = oc.getContext('2d');
      o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, ow, oh); drawn[i] = hit;
      if (el._fgc) videoFg(el._fgc, hit);
      if (!hit) return;
      o.setTransform(DPR, 0, 0, DPR, 0, 0); o.translate(x - tr.x, y - tr.y); o.rotate(hd); o.scale(1, flip);
      o.drawImage(cv, -CW / 2, -CH / 2, CW, CH);
    });
    if (visit && visit.leaving){ var vr = thumbRect(visit.el); if (x < vr.x - CW || x > vr.x + vr.w + CW || y < vr.y - CH || y > vr.y + vr.h + CH) visit = null; }
    requestAnimationFrame(tick);
  }
  function start(){ if (!running && visible){ running = true; last = performance.now(); requestAnimationFrame(tick); } }
  document.addEventListener('mousemove', function(e){ mx = e.clientX; my = e.clientY; }, { passive: true });
  new IntersectionObserver(function(es){ visible = es[0].isIntersecting; start(); }, { rootMargin: '100px' }).observe(grid);
})();
