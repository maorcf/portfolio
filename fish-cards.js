/* Work section: the hero fish keeps swimming with you. As you scroll through
   the Work cards it swims down the side margins and crosses through the gaps
   between card rows (desktop only, scroll-linked). */
(function(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var grid = document.querySelector('#work .project-grid'); if (!grid) return;
  var fish = document.createElement('img'); fish.src = 'fish-jump.svg'; fish.alt = ''; fish.className = 'fs-fish';
  fish.setAttribute('aria-hidden', 'true'); document.body.appendChild(fish);
  var FW = 74, path = [], lens = [], total = 0, on = false;
  var cur = null, ang = 0;

  function build(){
    path = []; lens = []; total = 0;
    var cards = [].slice.call(grid.querySelectorAll(':scope > .project'));
    var g = grid.getBoundingClientRect(), sy = window.scrollY;
    var margin = Math.min(g.left, window.innerWidth - g.right);
    on = window.innerWidth >= 1100 && margin >= FW + 40 && cards.length > 1;
    fish.style.display = on ? '' : 'none';
    if (!on) return;
    var xl = g.left - margin / 2, xr = g.right + margin / 2;
    // row tops / bottoms in page coordinates
    var rows = [];
    cards.forEach(function(c){
      var r = c.getBoundingClientRect(), t = Math.round(r.top + sy);
      var row = rows.filter(function(w){ return Math.abs(w.t - t) < 10; })[0];
      if (!row){ row = { t:t, b:r.bottom + sy }; rows.push(row); } else row.b = Math.max(row.b, r.bottom + sy);
    });
    rows.sort(function(a, b){ return a.t - b.t; });
    var side = 1; // start on the right
    path.push([xr, rows[0].t]);
    for (var i = 0; i < rows.length - 1; i++){
      var gy = (rows[i].b + rows[i + 1].t) / 2;
      path.push([side ? xr : xl, gy]);
      side = 1 - side;
      path.push([side ? xr : xl, gy]);
    }
    path.push([side ? xr : xl, rows[rows.length - 1].b]);
    for (var j = 1; j < path.length; j++){
      var dx = path[j][0] - path[j-1][0], dy = path[j][1] - path[j-1][1];
      lens.push(Math.hypot(dx, dy)); total += lens[j-1];
    }
  }
  function at(d){
    d = Math.max(0, Math.min(total, d));
    for (var i = 0; i < lens.length; i++){
      if (d <= lens[i] || i === lens.length - 1){
        var a = path[i], b = path[i+1], k = lens[i] ? d / lens[i] : 0;
        var an = Math.atan2(b[1]-a[1], b[0]-a[0]);
        if (Math.abs(b[0]-a[0]) < 1){
          // going down a margin: swim nose-first toward the next crossing, tilted down, never head-up
          var nx = path[i+2] ? path[i+2][0] - b[0] : (path[i-1] ? a[0] - path[i-1][0] : 1);
          an = nx >= 0 ? .45 : Math.PI - .45;
        }
        return [a[0] + (b[0]-a[0]) * k, a[1] + (b[1]-a[1]) * k, an];
      }
      d -= lens[i];
    }
  }
  function target(){
    // the fish sits at the viewport's middle height, so the path length is driven by scroll
    var mid = window.scrollY + window.innerHeight * .5;
    var top = path[0][1], bot = path[path.length-1][1];
    var p = (mid - top) / (bot - top);
    return { p:p, pt: at(p * total) };
  }
  function tick(){
    if (on && total){
      var t = target(), pt = t.pt;
      if (!cur) cur = [pt[0], pt[1]];
      cur[0] += (pt[0] - cur[0]) * .12; cur[1] += (pt[1] - cur[1]) * .12;
      var dAng = pt[2] - ang; while (dAng > Math.PI) dAng -= 2*Math.PI; while (dAng < -Math.PI) dAng += 2*Math.PI;
      ang += dAng * .1;
      var wig = Math.sin(performance.now() / 180) * 5;
      var flip = Math.cos(ang) < 0 ? -1 : 1;  // keep the fish upright when it swims left
      fish.style.opacity = (t.p > -.05 && t.p < 1.05) ? 1 : 0;
      fish.style.transform = 'translate(' + (cur[0] - FW/2) + 'px,' + (cur[1] - window.scrollY - FW*.24) + 'px) rotate(' + (ang*180/Math.PI + wig) + 'deg) scaleY(' + flip + ')';
    }
    requestAnimationFrame(tick);
  }
  fish.style.width = FW + 'px';
  window.addEventListener('load', build); window.addEventListener('resize', build);
  if (window.ResizeObserver) new ResizeObserver(build).observe(grid);
  build(); requestAnimationFrame(tick);
})();
