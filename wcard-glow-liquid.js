/* Work cards: glowing topographic contours with film grain behind each card,
   in the card's own palette (inspired by the 2026 year-in-music look).
   One small WebGL canvas per card, drawn at reduced resolution, only while visible. */
(function () {
  /* mobile: give every card's text block the same height so all cards match */
  function eqText() {
    var ts = document.querySelectorAll('#work .wcard-text');
    ts.forEach(function (t) { t.style.minHeight = ''; });
    if (window.innerWidth > 980) return;
    var m = 0; ts.forEach(function (t) { m = Math.max(m, t.offsetHeight); });
    ts.forEach(function (t) { t.style.minHeight = m + 'px'; });
  }
  eqText(); window.addEventListener('resize', eqText); window.addEventListener('load', eqText);
  if (document.fonts) document.fonts.ready.then(eqText);
  var cards = Array.prototype.slice.call(document.querySelectorAll('#work .wcard[data-pal]'));
  /* the home hero gets the same soft background (on desktop it is toned down in CSS so the cursor trail stays the star) */
  var heroEl = document.querySelector('.hero.hero-ethan[data-pal]');
  if (heroEl) cards.unshift(heroEl);
  /* other pages (About): a page-top band with the same flow */
  Array.prototype.forEach.call(document.querySelectorAll('.page-flow[data-pal]'), function (el) { cards.unshift(el); });
  /* case studies: the hero band behind the title and the big video */
  Array.prototype.forEach.call(document.querySelectorAll('.csh-bg[data-pal]'), function (el) { cards.unshift(el); });
  /* phones: the pinned header is see-through while it sits over that band */
  var pf = document.querySelector('.page-flow'), fnav = document.querySelector('.floating-nav');
  if (pf && fnav) {
    var pt = false, pupd = function () { pt = false; fnav.classList.toggle('nav-over-hero', window.scrollY < pf.offsetHeight * .35); };
    window.addEventListener('scroll', function () { if (!pt) { pt = true; requestAnimationFrame(pupd); } }, { passive: true }); pupd();
  }
  /* case studies: the side "On this page" list waits until the hero has scrolled away */
  var csh = document.querySelector('.csh');
  if (csh) {
    var ct = false, cupd = function () { ct = false; document.body.classList.toggle('csh-top', window.scrollY < csh.offsetHeight - 260); };
    window.addEventListener('scroll', function () { if (!ct) { ct = true; requestAnimationFrame(cupd); } }, { passive: true }); cupd();
  }
  if (!cards.length) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision mediump float;',
    'uniform vec2 r;uniform float t;uniform vec2 m;uniform float side;uniform float wave;uniform vec3 arr;uniform float spr;uniform float hv;uniform float px;',
    'uniform vec3 c0;uniform vec3 c1;uniform vec3 c2;uniform vec3 c3;',
    'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}',
    'float sg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));}',
    'vec3 pal(float x){x=fract(x)*3.;',
    ' if(x<1.)return mix(c1,c2,smoothstep(0.,1.,x));',
    ' if(x<2.)return mix(c2,c3,smoothstep(1.,2.,x));',
    ' return mix(c3,c1,smoothstep(2.,3.,x));}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/r;float a=r.x/r.y;vec2 p=vec2(uv.x*a,uv.y);',
    ' float T=t*.1;',
    /* like the Wrapped 2026 film: long liquid ribbons that keep sliding and warping
       (domain-warped noise, stretched on a diagonal), not rings */
    ' vec2 q=vec2(p.x*.5+p.y*.45,p.y*1.15-p.x*.25)*1.3;',
    ' vec2 w=vec2(fbm(q+vec2(T,-T*.4)),fbm(q+vec2(5.2,1.3)+vec2(-T*.6,T*.7)));',
    ' float f=fbm(q+1.7*w+vec2(T*.5,-T*.35));',
    ' vec2 mp=vec2(m.x*a,m.y);f+=.18*exp(-dot(p-mp,p-mp)*6.);',
    ' if(wave>.5){f=.55*f+.45*(uv.y*.7+uv.x*.3);}',
    /* mobile hero: a down arrow pressed into the flow field itself, so the ribbons bend along its shape and keep moving through it */
    ' if(arr.z>0.){vec2 ap=(uv-arr.xy)*vec2(a,1.)/arr.z;ap.y-=.03*sin(t*1.6);ap+=.07*(w-.5);',
    '  float d=min(sg(ap,vec2(0.,.42),vec2(0.,-.42)),min(sg(ap,vec2(0.,-.44),vec2(-.27,-.17)),sg(ap,vec2(0.,-.44),vec2(.27,-.17))));',
    '  f+=.08*(1.-smoothstep(.0,.19,d));}',
    /* thick soft ribbons that flow through the palette, each with a light glowing core */
    ' float v=f*7.-t*.06;',
    ' vec3 band=pal(v*.21);',
    ' float fr=fract(v);float core=pow(1.-abs(fr*2.-1.),1.6);',
    ' band=mix(band,vec3(1.),core*.38);',
    ' float lift=smoothstep(.25,.75,f);',
    ' vec3 col=mix(c0,band,.7+.3*lift);',
    /* keep the text side calmer */
    ' float calm=side>.5?smoothstep(.05,.55,uv.x):smoothstep(.95,.45,uv.y);',
    ' col=mix(c0+(col-c0)*.5,col,calm);',
    /* film grain */
    ' col+=(h(gl_FragCoord.xy)-.5)*.08;',
    /* liquid edge: the grainy colour itself spreads into the page, no outline */
    ' float al=1.;',
    ' if(spr>.5){vec2 fc=gl_FragCoord.xy/px;vec2 rr=r/px;float d=min(min(fc.x,rr.x-fc.x),min(fc.y,rr.y-fc.y));',
    '  vec2 ep=p*2.2;float wb=fbm(ep+vec2(T*1.4,-T))*.65+fbm(ep*2.3-vec2(T,T*1.7))*.35;',
    '  d+=(wb-.5)*(150.+60.*hv)+hv*36.;',
    '  float fa=smoothstep(10.,150.,d);',
    '  al=clamp(fa+(h(gl_FragCoord.xy+fract(t)*0.)-.5)*.55*(1.-fa)*1.6,0.,1.);al*=smoothstep(0.,22.,min(min(fc.x,rr.x-fc.x),min(fc.y,rr.y-fc.y)));}',
    ' gl_FragColor=vec4(col,al);}'
  ].join('\n');

  function hex(s) { s = s.trim().replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(s.substr(i, 2), 16) / 255; }); }

  var items = [];
  cards.forEach(function (card) {
    var cv = document.createElement('canvas');
    cv.className = 'wcard-bg';
    cv.setAttribute('aria-hidden', 'true');
    var gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) return;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var pal = card.getAttribute('data-pal').split(',').map(hex);
    ['c0', 'c1', 'c2', 'c3'].forEach(function (k, i) { gl.uniform3fv(gl.getUniformLocation(pr, k), pal[i]); });
    var it = {
      card: card, cv: cv, gl: gl, on: false,
      uR: gl.getUniformLocation(pr, 'r'), uT: gl.getUniformLocation(pr, 't'),
      uM: gl.getUniformLocation(pr, 'm'), uS: gl.getUniformLocation(pr, 'side'),
      uW: gl.getUniformLocation(pr, 'wave'), isWave: card.hasAttribute('data-wave'), calmTop: card.hasAttribute('data-calm-top'),
      uA: gl.getUniformLocation(pr, 'arr'), uSp: gl.getUniformLocation(pr, 'spr'), uHv: gl.getUniformLocation(pr, 'hv'), uPx: gl.getUniformLocation(pr, 'px'), spread: card.hasAttribute('data-spread'), hov: 0, htg: 0, arrow: card.querySelector(':scope > .hero-arrow'),
      mx: .75, my: .5, tx: .75, ty: .5, seed: Math.random() * 100
    };
    card.insertBefore(cv, card.firstChild);
    card.classList.add('has-glow');
    card.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return; /* a finger scrolling the page must not drag the flow */
      var b = card.getBoundingClientRect();
      it.tx = (e.clientX - b.left) / b.width; it.ty = 1 - (e.clientY - b.top) / b.height;
    });
    card.addEventListener('pointerenter', function () { it.htg = 1; });
    card.addEventListener('pointerleave', function () { it.tx = .75; it.ty = .5; it.htg = 0; });
    items.push(it);
  });
  if (!items.length) return;

  function size(it) {
    var b = it.cv.getBoundingClientRect();
    var s = Math.min(window.devicePixelRatio || 1, 2) * .5;
    var w = Math.max(2, Math.round(b.width * s)), h = Math.max(2, Math.round(b.height * s));
    if (it.cv.width !== w || it.cv.height !== h) { it.cv.width = w; it.cv.height = h; it.gl.viewport(0, 0, w, h); }
    it.gl.uniform2f(it.uR, w, h); it.gl.uniform1f(it.uSp, it.spread ? 1 : 0); it.gl.uniform1f(it.uPx, w / b.width);
    it.gl.uniform1f(it.uS, !it.isWave && !it.calmTop && window.innerWidth > 980 ? 1 : 0);
    it.gl.uniform1f(it.uW, it.isWave ? 1 : 0);
    var ab = it.arrow && it.arrow.getBoundingClientRect();
    if (ab && ab.height) it.gl.uniform3f(it.uA, (ab.left + ab.width / 2 - b.left) / b.width, 1 - (ab.top + ab.height / 2 - b.top) / b.height, ab.height / b.height);
    else it.gl.uniform3f(it.uA, 0, 0, 0);
  }
  function draw(it, t) {
    it.mx += (it.tx - it.mx) * .05; it.my += (it.ty - it.my) * .05;
    it.hov += (it.htg - it.hov) * .08; it.gl.uniform1f(it.uHv, it.hov);
    it.gl.uniform1f(it.uT, t + it.seed);
    it.gl.uniform2f(it.uM, it.mx, it.my);
    it.gl.drawArrays(it.gl.TRIANGLES, 0, 3);
  }
  items.forEach(function (it) { size(it); draw(it, 0); });
  /* phones: the browser bars grow/shrink while scrolling and fire resize; only a width change re-measures, so the arrow never jumps */
  var lastW = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === lastW && window.innerWidth <= 980) return;
    lastW = window.innerWidth;
    items.forEach(function (it) { size(it); draw(it, performance.now() / 1000); });
  });
  if (reduce) return;

  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { items.forEach(function (it) { if (it.card === e.target) it.on = e.isIntersecting; }); });
  }, { rootMargin: '100px' });
  items.forEach(function (it) { io.observe(it.card); });

  var last = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden || now - last < 33) return;
    last = now;
    var t = now / 1000;
    items.forEach(function (it) { if (it.on) draw(it, t); });
  }
  requestAnimationFrame(loop);
})();
