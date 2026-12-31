/* PREVIEW: Work cards as soft liquid shapes instead of rectangles.
   Each card is clipped by a wobbling blob outline that breathes slowly;
   on hover it spreads out to the card edges and bulges toward the cursor. */
(function () {
  var cards = Array.prototype.slice.call(document.querySelectorAll('#work .wcard'));
  if (!cards.length || !CSS.supports('clip-path', 'path("M0 0")')) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var N = 96;
  var st = cards.map(function (el, i) {
    var s = { el: el, seed: i * 1.7 + .3, hov: 0, tgt: 0, mx: .5, my: .5, vis: true, w: 0, h: 0 };
    el.addEventListener('pointerenter', function () { s.tgt = 1; });
    el.addEventListener('pointerleave', function () { s.tgt = 0; });
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect(); s.mx = (e.clientX - r.left) / r.width; s.my = (e.clientY - r.top) / r.height;
    });
    return s;
  });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { st.forEach(function (s) { if (s.el === e.target) s.vis = e.isIntersecting; }); });
    }, { rootMargin: '100px' });
    st.forEach(function (s) { io.observe(s.el); });
  }
  function size() { st.forEach(function (s) { s.w = s.el.offsetWidth; s.h = s.el.offsetHeight; }); }
  size(); window.addEventListener('resize', size); window.addEventListener('load', size);

  /* point + outward normal on a rounded-rect perimeter, u in [0,1) */
  function perim(w, h, R, u) {
    var sl = [w - 2 * R, h - 2 * R], arc = Math.PI * R / 2, L = 2 * sl[0] + 2 * sl[1] + 4 * arc, d = u * L;
    var segs = [
      [sl[0], function (t) { return [R + t, 0, 0, -1]; }],
      [arc, function (t) { var a = -Math.PI / 2 + t / R; return [w - R + R * Math.cos(a), R + R * Math.sin(a), Math.cos(a), Math.sin(a)]; }],
      [sl[1], function (t) { return [w, R + t, 1, 0]; }],
      [arc, function (t) { var a = t / R; return [w - R + R * Math.cos(a), h - R + R * Math.sin(a), Math.cos(a), Math.sin(a)]; }],
      [sl[0], function (t) { return [w - R - t, h, 0, 1]; }],
      [arc, function (t) { var a = Math.PI / 2 + t / R; return [R + R * Math.cos(a), h - R + R * Math.sin(a), Math.cos(a), Math.sin(a)]; }],
      [sl[1], function (t) { return [0, h - R - t, -1, 0]; }],
      [arc, function (t) { var a = Math.PI + t / R; return [R + R * Math.cos(a), R + R * Math.sin(a), Math.cos(a), Math.sin(a)]; }]
    ];
    for (var i = 0; i < segs.length; i++) { if (d <= segs[i][0] || i === 7) return segs[i][1](Math.min(d, segs[i][0])); d -= segs[i][0]; }
  }
  function shape(s, t) {
    var w = s.w, h = s.h; if (!w || !h) return;
    var small = w < 720, R = Math.min(small ? 56 : 150, h / 2.2, w / 2.2);
    var h0 = s.hov, inset = (small ? 5 : 26) * (1 - h0) + 2, amp = (small ? 6 : 18) * (1 - .35 * h0);
    var bx = s.mx * w, by = s.my * h, pts = [];
    for (var i = 0; i < N; i++) {
      var u = i / N, p = perim(w, h, R, u), k = u * Math.PI * 2;
      var n = Math.sin(k * 3 + t * .55 + s.seed) * .5 + Math.sin(k * 5 - t * .4 + s.seed * 2) * .3 + Math.sin(k * 2 + t * .3 - s.seed) * .2;
      var dx = p[0] - bx, dy = p[1] - by, dist = Math.sqrt(dx * dx + dy * dy);
      var bulge = h0 * 22 * Math.exp(-dist * dist / (2 * Math.pow(Math.max(w, h) * .28, 2)));
      var off = -inset - amp * (.5 - .5 * n) + bulge;
      pts.push([p[0] + p[2] * off, p[1] + p[3] * off]);
    }
    var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (var j = 0; j < N; j++) {
      var p0 = pts[(j - 1 + N) % N], p1 = pts[j], p2 = pts[(j + 1) % N], p3 = pts[(j + 2) % N];
      d += 'C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' +
        (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' +
        p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    s.el.style.clipPath = 'path("' + d + 'Z")';
  }
  var last = 0;
  function frame(now) {
    var t = now / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
    st.forEach(function (s) {
      s.hov += (s.tgt - s.hov) * (1 - Math.exp(-dt * 5));
      if (s.vis) shape(s, reduce ? 0 : t);
    });
    requestAnimationFrame(frame);
  }
  document.documentElement.classList.add('liquid-cards');
  requestAnimationFrame(frame);
})();
