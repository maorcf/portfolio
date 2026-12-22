/* Mobile home hero: a stack of the four UX/UI project cards (instead of the TV).
   Idle: the top card slides to the back every few seconds, so all four show up.
   Scroll: the cards are dealt down and apart toward the Work section, inviting the next scroll. */
(function () {
  var st = document.querySelector('.hero-stack');
  if (!st || !window.matchMedia('(max-width:809px)').matches) return;
  var cards = Array.prototype.slice.call(st.querySelectorAll('.hs-card'));
  var order = cards.slice(); /* order[0] = top */
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var p = 0, timer = 0, ticking = false;
  var spread = [[-0.28, 1.0, -14], [0.26, 1.25, 11], [-0.18, 1.5, -8], [0.2, 1.75, 9]];

  function layout() {
    var h = st.offsetHeight, w = st.offsetWidth;
    order.forEach(function (c, i) {
      c.style.zIndex = 10 - i;
      var base = parseFloat(c.style.getPropertyValue('--r')) || 0;
      var sp = spread[i];
      /* resting stack: each lower card peeks a little more */
      var y0 = i * 9, s0 = 1 - i * 0.04;
      var x = sp[0] * w * p, y = y0 + p * h * sp[1], rot = base * (1 - p) + sp[2] * p, s = s0 + (1 - s0) * p;
      c.style.setProperty('--x', x.toFixed(1) + 'px');
      c.style.setProperty('--y', y.toFixed(1) + 'px');
      c.style.setProperty('--rr', rot.toFixed(2) + 'deg');
      c.style.setProperty('--s', s.toFixed(3));
      c.style.opacity = p > 0.55 ? Math.max(0, 1 - (p - 0.55) / 0.4).toFixed(3) : '';
    });
  }
  function shuffle() {
    if (p > 0.02 || document.hidden) return;
    var top = order.shift(); order.push(top);
    top.style.setProperty('--y', '-40px'); /* lifts off the top before tucking behind */
    setTimeout(layout, 30);
  }
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var hero = st.closest('.hero');
      var range = Math.max(200, hero.offsetHeight * 0.75);
      var np = Math.min(1, Math.max(0, window.scrollY / range));
      st.classList.toggle('is-scrolling', np > 0);
      p = np; layout();
    });
  }
  layout();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', layout);
  if (!reduce) timer = setInterval(shuffle, 2600);
})();
