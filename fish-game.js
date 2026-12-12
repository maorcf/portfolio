/* Idle screen game: after a while without input, the screensaver becomes a tiny
   one-button game. Maor's ink fish swims along the water line; space / click /
   tap makes it leap (hold for a higher leap) over buoys, bottles, ducks and rocks
   floating by. Speed rises with the score; best score is kept in localStorage.
   Loaded on demand by the screensaver code in script.js: FishGame.start(el). */
(function(){
  var INK = '#141414', GRAY = '#9A9A9A';
  var cv, ctx, host, W, H, DPR, raf = 0, running = false;
  var fishImg = new Image(); fishImg.src = 'fish-jump.svg';
  var fishSrc = null, FW = 104, FH = FW * 276 / 580;
  var state, best = +(localStorage.getItem('fishGameBest') || 0);

  if (!document.querySelector('link[href*="family=Caveat"]')){
    var l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@600&display=swap';
    document.head.appendChild(l);
  }

  function rasterFish(){
    fishSrc = document.createElement('canvas');
    fishSrc.width = FW * DPR; fishSrc.height = FH * DPR;
    fishSrc.getContext('2d').drawImage(fishImg, 0, 0, fishSrc.width, fishSrc.height);
  }
  function size(){
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = host.clientWidth; H = host.clientHeight;
    cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    FW = Math.max(78, Math.min(120, W * .085)); FH = FW * 276 / 580;
    if (fishImg.complete) rasterFish();
  }
  function waterY(){ return Math.round(H * .64); }

  function reset(mode){
    state = {
      mode: mode,               // 'ready' | 'play' | 'over'
      t: 0, score: 0, speed: 380,
      fy: 0, vy: 0, inAir: false, holding: false, phase: 0, ang: 0,
      obs: [], nextObs: .9, drops: [], bubbles: [], birds: [], nextBird: 1,
      wave: 0, flash: 0
    };
  }

  /* ---------- obstacles (drawn in ink, like the fish) ---------- */
  var KINDS = [
    { k:'buoy',   w:34, h:30 },
    { k:'bottle', w:22, h:46 },
    { k:'duck',   w:46, h:38 },
    { k:'rock',   w:40, h:62 },
    { k:'pair',   w:86, h:30 }   // two buoys tied together: a longer jump
  ];
  function spawn(){
    var s = state, pool = s.score < 150 ? KINDS.slice(0, 3) : KINDS;
    var o = pool[Math.floor(Math.random() * pool.length)];
    s.obs.push({ k:o.k, w:o.w, h:o.h, x: W + 40, bob: Math.random() * 6 });
    var gap = (.75 + Math.random() * .9) * (520 / s.speed) + 0.35;
    s.nextObs = gap;
  }
  function line(pts){ ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i+1]); ctx.stroke(); }
  function drawObs(o, wy){
    var x = o.x, b = Math.sin(state.t * 2.4 + o.bob) * 2.5, y = wy + b;
    ctx.save(); ctx.strokeStyle = INK; ctx.fillStyle = '#fff'; ctx.lineWidth = 2.4; ctx.lineCap = ctx.lineJoin = 'round';
    if (o.k === 'buoy' || o.k === 'pair'){
      var n = o.k === 'pair' ? 2 : 1;
      for (var i = 0; i < n; i++){
        var cx = x + 17 + i * 52;
        ctx.beginPath(); ctx.arc(cx, y - 13, 14, 0, 7); ctx.fill(); ctx.stroke();       // ball float
        ctx.save(); ctx.beginPath(); ctx.arc(cx, y - 13, 14, 0, 7); ctx.clip();
        ctx.fillStyle = INK; ctx.fillRect(cx - 15, y - 17, 30, 8); ctx.restore();        // stripe
        line([cx, y - 27, cx, y - 34]);                                                   // little stick
        if (i) line([x + 32, y - 16, x + 52, y - 13]);
      }
    } else if (o.k === 'bottle'){
      ctx.save(); ctx.translate(x + 11, y); ctx.rotate(-.18);
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-10, -28); ctx.quadraticCurveTo(-10, -34, -4, -37); ctx.lineTo(-4, -44); ctx.lineTo(4, -44); ctx.lineTo(4, -37); ctx.quadraticCurveTo(10, -34, 10, -28); ctx.lineTo(10, 0); ctx.fill(); ctx.stroke();
      line([-6, -20, 6, -20]); line([-6, -12, 6, -12]);
      ctx.restore();
    } else if (o.k === 'duck'){
      ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.quadraticCurveTo(x + 4, y - 22, x + 26, y - 18); ctx.lineTo(x + 30, y - 26);
      ctx.arc(x + 36, y - 28, 9, Math.PI * .8, Math.PI * 2.3); ctx.lineTo(x + 46, y - 22); ctx.lineTo(x + 40, y - 18);
      ctx.quadraticCurveTo(x + 44, y - 4, x + 30, y - 2); ctx.lineTo(x + 4, y - 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 37, y - 31, 1.6, 0, 7); ctx.fillStyle = INK; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 10, y - 12); ctx.quadraticCurveTo(x + 18, y - 16, x + 24, y - 9); ctx.stroke();
    } else if (o.k === 'rock'){
      ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x + 6, y - 30); ctx.lineTo(x + 16, y - 44); ctx.lineTo(x + 22, y - 62); ctx.lineTo(x + 30, y - 40); ctx.lineTo(x + 40, y + 4); ctx.fill(); ctx.stroke();
      line([x + 14, y - 22, x + 20, y - 34]); line([x + 26, y - 14, x + 30, y - 24]);
    }
    ctx.restore();
  }

  /* ---------- fish ---------- */
  function fishBox(){ // a forgiving hit box around the body
    var s = state, fx = W * .2, fy = waterY() + s.fy;
    return { x0: fx - FW * .32, x1: fx + FW * .36, y0: fy - FH * .28, y1: fy + FH * .22 };
  }
  function drawFish(){
    if (!fishSrc) return;
    var s = state, fx = W * .2, fy = waterY() + s.fy + (s.bob || 0);
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(s.ang);
    var amp = s.inAir ? 1.2 : 4, step = 2;
    for (var sx = 0; sx < FW; sx += step){
      var u = 1 - sx / FW, off = amp * u * u * Math.sin(s.phase - u * 5.2);
      ctx.drawImage(fishSrc, sx * DPR, 0, (step + .5) * DPR, FH * DPR, -FW / 2 + sx, -FH / 2 + off, step + .4, FH);
    }
    ctx.restore();
  }
  function splash(n, up){
    var fx = W * .2, wy = waterY();
    for (var i = 0; i < n; i++){
      state.drops.push({ x: fx + (Math.random() - .5) * FW * .7, y: wy, vx: (Math.random() - .5) * 160 - 60,
        vy: -(120 + Math.random() * (up ? 260 : 180)), r: 1.5 + Math.random() * 2.5, life: 1 });
    }
  }

  /* ---------- input ---------- */
  function press(){
    var s = state;
    if (s.mode === 'ready'){ s.mode = 'play'; }
    if (s.mode === 'over'){ if (s.t - s.overAt < .5) return; reset('play'); return; }
    if (!s.inAir && s.fy > -4){ s.vy = -Math.min(760, 560 + s.speed * .25); s.inAir = true; splash(9, true); }
    s.holding = true;
  }
  function release(){ if (state) state.holding = false; }
  function onKey(e){
    if (!running) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === ' '){ e.preventDefault(); e.stopPropagation(); if (!e.repeat) press(); }
  }
  function onKeyUp(e){ if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === ' ') release(); }
  function onDown(e){ if (e.target.closest && e.target.closest('a, button')) return; e.preventDefault(); press(); }

  /* ---------- loop ---------- */
  function frame(now){
    if (!running) return;
    var s = state, dt = Math.min(.033, (now - (s.last || now)) / 1000); s.last = now; s.t += dt;
    var wy = waterY(), play = s.mode === 'play';
    var spd = play ? s.speed : (s.mode === 'ready' ? 160 : 0);

    if (play){
      s.score += dt * s.speed / 40;
      s.speed = Math.min(980, 380 + s.score * 1.1);
      s.nextObs -= dt; if (s.nextObs <= 0) spawn();
    }
    // fish physics: gravity, lighter while the button is held on the way up
    if (s.inAir || s.fy < 0){
      var g = (s.holding && s.vy < 0) ? 1500 : 2900;
      s.vy += g * dt; s.fy += s.vy * dt;
      if (s.fy >= 0){ s.fy = 0; s.vy = 0; if (s.inAir){ s.inAir = false; splash(12, false); s.flash = .25; } }
    }
    s.bob = s.inAir ? 0 : Math.sin(s.t * 2.2) * 2.5; // gentle bob at the surface, drawn only
    var targetAng = s.inAir ? Math.max(-.7, Math.min(.8, s.vy / 900)) : Math.sin(s.t * 3) * .05;
    s.ang += (targetAng - s.ang) * Math.min(1, dt * 12);
    s.phase += dt * (s.mode === 'over' ? 0 : 6 + spd / 60);
    s.wave += dt * spd;

    // obstacles + collision
    var fb = fishBox();
    for (var i = s.obs.length - 1; i >= 0; i--){
      var o = s.obs[i]; o.x -= spd * dt;
      if (o.x < -120){ s.obs.splice(i, 1); continue; }
      if (play){
        var ox0 = o.x + 6, ox1 = o.x + o.w - 6, oy0 = wy - o.h + 6;
        if (fb.x1 > ox0 && fb.x0 < ox1 && fb.y1 > oy0){
          s.mode = 'over'; s.overAt = s.t; splash(16, true);
          var sc = Math.floor(s.score); if (sc > best){ best = sc; try { localStorage.setItem('fishGameBest', best); } catch(e){} }
        }
      }
    }
    // bubbles trail under water
    if (!s.inAir && s.mode !== 'over' && Math.random() < dt * 6) s.bubbles.push({ x: W * .2 - FW * .45, y: wy + 6 + Math.random() * 10, r: 1.5 + Math.random() * 2.5, life: 1 });
    // seagulls (background decoration)
    s.nextBird -= dt;
    if (s.nextBird <= 0){ s.birds.push({ x: W + 30, y: H * (.12 + Math.random() * .3), s: .6 + Math.random() * .6, f: Math.random() * 6 }); s.nextBird = 3 + Math.random() * 5; }

    /* ---- draw ---- */
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.lineCap = ctx.lineJoin = 'round';

    // birds
    ctx.strokeStyle = GRAY; ctx.lineWidth = 1.8;
    for (var bI = s.birds.length - 1; bI >= 0; bI--){
      var bd = s.birds[bI]; bd.x -= (40 + spd * .08) * bd.s * dt;
      if (bd.x < -40){ s.birds.splice(bI, 1); continue; }
      var fl = Math.sin(s.t * 7 + bd.f) * 5 * bd.s, bw = 12 * bd.s;
      ctx.beginPath(); ctx.moveTo(bd.x - bw, bd.y - fl); ctx.quadraticCurveTo(bd.x - bw / 2, bd.y - 6 * bd.s, bd.x, bd.y);
      ctx.quadraticCurveTo(bd.x + bw / 2, bd.y - 6 * bd.s, bd.x + bw, bd.y - fl); ctx.stroke();
    }

    // obstacles sit on the water, in front of the water line
    s.obs.forEach(function(o){ drawObs(o, wy); });

    // the water line: a hand-drawn wave scrolling left
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.beginPath();
    for (var x = 0; x <= W; x += 8){
      var p = (x + s.wave) / 70, y = wy + 6 + Math.sin(p) * 2.5 + Math.sin(p * .37 + 1) * 1.5;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    // little wavelets under the surface (two or three bumps each), drifting slower than the surface
    ctx.strokeStyle = GRAY; ctx.lineWidth = 1.6;
    for (var r = 0; r < 10; r++){
      var span = W + 120, rx = ((r * 263 - s.wave * (.45 + (r % 3) * .1)) % span + span) % span - 60;
      var ry = wy + 40 + (r % 3) * 30 + (r % 2) * 8, n = 2 + (r % 2), bw = 14;
      ctx.beginPath(); ctx.moveTo(rx, ry);
      for (var k = 0; k < n; k++){ ctx.quadraticCurveTo(rx + bw * (k * 2 + 1) / 1, ry - 8, rx + bw * (k * 2 + 2), ry); }
      ctx.stroke();
    }

    // bubbles
    ctx.strokeStyle = GRAY; ctx.lineWidth = 1.2;
    for (var u = s.bubbles.length - 1; u >= 0; u--){
      var bb = s.bubbles[u]; bb.x -= spd * .5 * dt; bb.y += 10 * dt; bb.life -= dt * 1.2;
      if (bb.life <= 0){ s.bubbles.splice(u, 1); continue; }
      ctx.globalAlpha = bb.life; ctx.beginPath(); ctx.arc(bb.x, bb.y, bb.r, 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    drawFish();

    // splash drops
    ctx.fillStyle = INK;
    for (var d = s.drops.length - 1; d >= 0; d--){
      var dr = s.drops[d]; dr.vy += 1100 * dt; dr.x += dr.vx * dt; dr.y += dr.vy * dt;
      if (dr.y > wy + 8){ s.drops.splice(d, 1); continue; }
      ctx.beginPath(); ctx.arc(dr.x, dr.y, dr.r, 0, 7); ctx.fill();
    }

    // score
    ctx.fillStyle = INK; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.font = '600 16px Inter, sans-serif';
    var pad = function(n){ return ('00000' + Math.floor(n)).slice(-5); };
    if (s.mode !== 'ready'){
      ctx.fillStyle = GRAY; ctx.fillText('BEST ' + pad(best), W - 150, 32);
      ctx.fillStyle = INK; ctx.fillText(pad(s.score), W - 40, 32);
    }
    // messages
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var touch = matchMedia('(hover: none)').matches;
    if (s.mode === 'ready'){
      ctx.font = '600 ' + Math.round(Math.min(64, W * .07)) + 'px Caveat, cursive';
      ctx.fillText('Still here? Help the fish jump.', W / 2, H * .3);
      ctx.font = '500 15px Inter, sans-serif'; ctx.fillStyle = '#555';
      ctx.fillText(touch ? 'Tap to start · tap and hold to jump higher' : 'Press space or click to start · hold to jump higher', W / 2, H * .3 + 48);
    } else if (s.mode === 'over'){
      ctx.font = '600 ' + Math.round(Math.min(58, W * .065)) + 'px Caveat, cursive';
      ctx.fillText('Splash! ' + Math.floor(s.score) + ' points', W / 2, H * .3);
      ctx.font = '500 15px Inter, sans-serif'; ctx.fillStyle = '#555';
      ctx.fillText(touch ? 'Tap to swim again' : 'Space or click to swim again', W / 2, H * .3 + 46);
    }
    raf = requestAnimationFrame(frame);
  }

  window.FishGame = {
    start: function(el){
      host = el;
      if (!cv){
        cv = document.createElement('canvas'); cv.className = 'fish-game-canvas'; host.appendChild(cv); ctx = cv.getContext('2d');
        fishImg.onload = function(){ rasterFish(); };
        window.addEventListener('resize', function(){ if (running) size(); });
        document.addEventListener('keydown', onKey, true); document.addEventListener('keyup', onKeyUp, true);
        cv.addEventListener('pointerdown', onDown); window.addEventListener('pointerup', release);
      }
      size(); reset('ready');
      if (!running){ running = true; raf = requestAnimationFrame(frame); }
    },
    stop: function(){ running = false; cancelAnimationFrame(raf); },
    isPlaying: function(){ return running && state && state.mode !== 'ready'; }
  };
})();
