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
  /* mobile hero gets the same soft background */
  var heroEl = document.querySelector('.hero.hero-ethan[data-pal]');
  if (heroEl && window.matchMedia('(max-width:809px)').matches) cards.unshift(heroEl);
  if (!cards.length) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision mediump float;',
    'uniform vec2 r;uniform float t;uniform vec2 m;uniform float side;uniform float wave;',
    'uniform vec3 c0;uniform vec3 c1;uniform vec3 c2;uniform vec3 c3;',
    'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}',
    'vec3 pal(float x){x=fract(x)*3.;',
    ' if(x<1.)return mix(c1,c2,smoothstep(0.,1.,x));',
    ' if(x<2.)return mix(c2,c3,smoothstep(1.,2.,x));',
    ' return mix(c3,c1,smoothstep(2.,3.,x));}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/r;float a=r.x/r.y;vec2 p=vec2(uv.x*a,uv.y);',
    ' float T=t*.06;',
    /* three soft moving blobs that merge like hills on a map */
    ' vec2 b1=vec2(a*(.62+.18*sin(T*1.3)),.5+.25*cos(T*1.1));',
    ' vec2 b2=vec2(a*(.85+.12*cos(T*.9)),.3+.2*sin(T*1.7));',
    ' vec2 b3=vec2(a*(.4+.2*sin(T*.7+2.)),.75+.15*cos(T*1.4));',
    ' vec2 mp=vec2(m.x*a,m.y);',
    ' float f=.6*exp(-dot(p-b1,p-b1)*2.2)+.45*exp(-dot(p-b2,p-b2)*3.5)+.4*exp(-dot(p-b3,p-b3)*4.)+.22*exp(-dot(p-mp,p-mp)*7.);',
    ' f+=.3*fbm(p*.9+vec2(T*.8,-T*.5));',
    /* wave mode (hero): soft diagonal flowing bands instead of rings */
    ' if(wave>.5){f=.35+.55*(uv.y*.7+uv.x*.25)+.55*fbm(p*.7+vec2(T*.6,-T*.4))-.25;}',
    /* thick, soft contour bands: each ring of the map gets its own color, edges melt into each other */
    ' float v=f*5.2;float k=floor(v);float fr=fract(v);',
    ' float e=smoothstep(.0,.3,fr)*(1.-smoothstep(.8,1.,fr));',
    ' vec3 ca=pal(k*.37+T*.12);vec3 cb=pal((k+1.)*.37+T*.12);',
    ' vec3 band=mix(ca,cb,smoothstep(.82,1.,fr));',
    ' float lift=smoothstep(.2,1.,f);',
    ' vec3 col=mix(c0,band,(.4+.6*lift)*(.55+.45*e));',
    ' col+=pal(f+.3)*pow(lift,2.)*.08;',
    /* keep the text side calmer */
    ' float calm=side>.5?smoothstep(.05,.55,uv.x):smoothstep(.95,.45,uv.y);',
    ' col=mix(c0+(col-c0)*.5,col,calm);',
    /* film grain */
    ' col+=(h(gl_FragCoord.xy)-.5)*.08;',
    ' gl_FragColor=vec4(col,1.);}'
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
      uW: gl.getUniformLocation(pr, 'wave'), isWave: card.hasAttribute('data-wave'),
      mx: .75, my: .5, tx: .75, ty: .5, seed: Math.random() * 100
    };
    card.insertBefore(cv, card.firstChild);
    card.classList.add('has-glow');
    card.addEventListener('pointermove', function (e) {
      var b = card.getBoundingClientRect();
      it.tx = (e.clientX - b.left) / b.width; it.ty = 1 - (e.clientY - b.top) / b.height;
    });
    card.addEventListener('pointerleave', function () { it.tx = .75; it.ty = .5; });
    items.push(it);
  });
  if (!items.length) return;

  function size(it) {
    var b = it.card.getBoundingClientRect();
    var s = Math.min(window.devicePixelRatio || 1, 2) * .5;
    var w = Math.max(2, Math.round(b.width * s)), h = Math.max(2, Math.round(b.height * s));
    if (it.cv.width !== w || it.cv.height !== h) { it.cv.width = w; it.cv.height = h; it.gl.viewport(0, 0, w, h); }
    it.gl.uniform2f(it.uR, w, h);
    it.gl.uniform1f(it.uS, window.innerWidth > 980 ? 1 : 0);
    it.gl.uniform1f(it.uW, it.isWave ? 1 : 0);
  }
  function draw(it, t) {
    it.mx += (it.tx - it.mx) * .05; it.my += (it.ty - it.my) * .05;
    it.gl.uniform1f(it.uT, t + it.seed);
    it.gl.uniform2f(it.uM, it.mx, it.my);
    it.gl.drawArrays(it.gl.TRIANGLES, 0, 3);
  }
  items.forEach(function (it) { size(it); draw(it, 0); });
  window.addEventListener('resize', function () { items.forEach(function (it) { size(it); draw(it, performance.now() / 1000); }); });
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
