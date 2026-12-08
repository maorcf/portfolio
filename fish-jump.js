/* Home hero: Maor's hand-drawn fish leaps out of the bottom of the screen
   while the hero is in view, inviting a scroll. Click it to jump to Work. */
(function(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var hero = document.querySelector('.hero-frame-outer'); if (!hero) return;
  var layer = document.createElement('div'); layer.className = 'fj-layer'; layer.setAttribute('aria-hidden','true');
  var fish = document.createElement('img'); fish.src = 'fish-jump.svg'; fish.className = 'fj-fish'; fish.alt = '';
  layer.appendChild(fish); document.body.appendChild(layer);
  fish.addEventListener('click', function(){ var w = document.getElementById('work'); if (w) w.scrollIntoView({behavior:'smooth'}); });

  var running = false, timer = null;
  function inHero(){ return window.scrollY < window.innerHeight * 0.35; }

  function splash(x, y, up){
    for (var i = 0; i < 7; i++){
      var d = document.createElement('span'); d.className = 'fj-drop';
      var a = (-90 + (Math.random()*110 - 55)) * Math.PI/180, v = 40 + Math.random()*55;
      d.style.left = x + 'px'; d.style.top = y + 'px';
      d.style.setProperty('--dx', Math.cos(a)*v + 'px'); d.style.setProperty('--dy', Math.sin(a)*v*(up?1:.7) + 'px');
      d.style.setProperty('--s', (3 + Math.random()*5) + 'px');
      layer.appendChild(d); setTimeout(function(n){ n.remove(); }, 700, d);
    }
  }

  function jump(){
    if (running || !inHero() || document.hidden) return schedule(2500);
    running = true;
    var W = window.innerWidth, H = window.innerHeight, mob = W < 720;
    var fw = mob ? 96 : 150; fish.style.width = fw + 'px';
    var btn = document.querySelector('.hero-card .hbtn-primary'), r = btn && btn.getBoundingClientRect();
    var base = H + fw * .35, x0, x1, peak;
    if (r && r.width && r.top > H * .4 && r.bottom < H){
      // leap over the "View my work" button: out of the bottom edge left of it, back in on its right
      var cx = r.left + r.width / 2, half = Math.max(r.width / 2 + fw * .9, mob ? 110 : 170);
      x0 = cx - half; x1 = cx + half;
      peak = base - (r.top - (mob ? 70 : 110));
    } else {
      x0 = W * (mob ? .18 : .58); x1 = W * (mob ? .72 : .80); peak = H * (mob ? .32 : .45);
    }
    var T = mob ? 1300 : 1500, t0 = performance.now(), splashedIn = false, splashedOut = false;
    fish.style.opacity = 1;
    (function step(now){
      var p = Math.min(1, (now - t0) / T);
      var x = x0 + (x1 - x0) * p;
      var y = base - peak * 4 * p * (1 - p) - fw*.0;          // parabola
      var vx = (x1 - x0), vy = -peak * 4 * (1 - 2*p);         // derivative
      var ang = Math.atan2(vy, vx) * 180 / Math.PI;
      var wig = Math.sin(p * Math.PI * 6) * 6 * (1 - Math.abs(p - .5) * 2);  // tail flick near the top
      fish.style.transform = 'translate(' + (x - fw/2) + 'px,' + (y - fw*.24) + 'px) rotate(' + (ang + wig) + 'deg)';
      if (!splashedIn && p > .08){ splashedIn = true; splash(x0 + (x1-x0)*.04, H - 2, true); }
      if (!splashedOut && p > .93){ splashedOut = true; splash(x1 - (x1-x0)*.04, H - 2, true); }
      if (p < 1) requestAnimationFrame(step);
      else { fish.style.opacity = 0; running = false; schedule(6500); }
    })(t0);
  }
  function schedule(ms){ clearTimeout(timer); timer = setTimeout(jump, ms); }
  schedule(1600);
  window.addEventListener('scroll', function(){ layer.classList.toggle('fj-off', !inHero()); }, {passive:true});
})();
