/* Work cards: the hero fish keeps us company. Hovering a card's cover makes
   the same hand-drawn fish leap once through the picture (desktop only). */
(function(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var thumbs = document.querySelectorAll('.project-grid .project .thumb');
  [].forEach.call(thumbs, function(th){
    var busy = false, last = 0;
    th.classList.add('fc-water');
    th.addEventListener('mouseenter', function(){
      var now = performance.now();
      if (busy || now - last < 2500) return;
      busy = true; last = now;
      var W = th.clientWidth, H = th.clientHeight, fw = Math.round(W * .2);
      var fish = document.createElement('img'); fish.src = 'fish-jump.svg'; fish.alt = ''; fish.className = 'fc-fish';
      fish.style.width = fw + 'px'; th.appendChild(fish);
      var x0 = W * .22, x1 = W * .78, base = H + fw * .3, peak = H * .62, T = 1150, t0 = null, sIn = false, sOut = false;
      function splash(x){
        for (var i = 0; i < 6; i++){
          var d = document.createElement('span'); d.className = 'fj-drop fc-drop';
          var a = (-90 + (Math.random()*100 - 50)) * Math.PI/180, v = 24 + Math.random()*34;
          d.style.left = x + 'px'; d.style.top = (H - 2) + 'px';
          d.style.setProperty('--dx', Math.cos(a)*v + 'px'); d.style.setProperty('--dy', Math.sin(a)*v + 'px');
          d.style.setProperty('--s', (2.5 + Math.random()*3.5) + 'px');
          th.appendChild(d); setTimeout(function(n){ n.remove(); }, 700, d);
        }
      }
      requestAnimationFrame(function step(t){
        if (t0 === null) t0 = t;
        var p = Math.min(1, (t - t0) / T);
        var x = x0 + (x1 - x0) * p, y = base - peak * 4 * p * (1 - p);
        var ang = Math.atan2(-peak * 4 * (1 - 2*p), x1 - x0) * 180 / Math.PI;
        fish.style.transform = 'translate(' + (x - fw/2) + 'px,' + (y - fw*.24) + 'px) rotate(' + ang + 'deg)';
        if (!sIn && p > .08){ sIn = true; splash(x0 + (x1-x0)*.04); }
        if (!sOut && p > .93){ sOut = true; splash(x1 - (x1-x0)*.04); }
        if (p < 1) requestAnimationFrame(step); else { fish.remove(); busy = false; }
      });
    });
  });
})();
