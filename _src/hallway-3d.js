
/* Realistic 3D hallway for playground-hallway.html (Three.js). SOURCE file: the site loads the bundled
   hallway-3d.js. Rebuild after editing (needs `npm i three@0.170.0 esbuild` somewhere outside the repo, node_modules symlinked in):
   npx esbuild _src/hallway-3d.js --bundle --minify --format=esm --outfile=hallway-3d.js
   Works are read from the page's hidden .playground-strip-track links (href, data-cat, label; data-full = uncropped image,
   data-live = show the page itself live in a screen, data-video = looping video). Walls/floor: Poly Haven CC0 scans. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* the page's inline check sets html.hall3d only when WebGL works (and not with ?css); otherwise the CSS corridor runs */
if(!document.documentElement.classList.contains('hall3d')) await new Promise(()=>{});
try{await Promise.all([document.fonts.load('800 150px Inter'),document.fonts.load('700 46px Inter')]);}catch(e){}
const sec=document.getElementById('playground-teaser');
const WORKS=[...sec.querySelectorAll('.playground-strip-track > a:not([aria-hidden])')].map(a=>{
  const img=a.querySelector('img');const lab=a.querySelector('.playground-strip-label');
  const src=a.dataset.live!=null?'live:'+a.getAttribute('href')+'?embed':a.dataset.video?'video:'+a.dataset.video:(a.dataset.full||img.getAttribute('src'));
  return [a.dataset.cat||'Work',src,(lab?lab.textContent:img.alt).trim(),a.getAttribute('href'),img.getAttribute('src')];});
const SMALL = matchMedia('(max-width:809px),(pointer:coarse)').matches;

/* ---------- renderer ---------- */
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, SMALL?1.25:1.5));
renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=THREE.NeutralToneMapping; renderer.toneMappingExposure=1.12;
renderer.shadowMap.enabled=false; renderer.shadowMap.type=THREE.VSMShadowMap;
renderer.domElement.className='h3d-canvas';document.body.appendChild(renderer.domElement);
/* live pages (iframes) are placed in the same 3D space by a CSS3D layer drawn over the WebGL canvas */
const cssR=new CSS3DRenderer();cssR.setSize(innerWidth,innerHeight);
cssR.domElement.className='h3d-css';
document.body.appendChild(cssR.domElement);
const lives=[];let videoArt=null;
const scene=new THREE.Scene(); scene.background=new THREE.Color(0xeae7e0);
const pm=new THREE.PMREMGenerator(renderer);
scene.environment=pm.fromScene(new RoomEnvironment(),0.04).texture; scene.environmentIntensity=.34;
scene.fog=new THREE.Fog(0xe6e2da, 22, 60);

const camera=new THREE.PerspectiveCamera(SMALL?62:50,innerWidth/innerHeight,.05,80);

/* ---------- corridor ---------- */
const W=3.4, H=3.3, GAP=3.4, TRK=.95;  /* corridor width/height, depth per slot, ceiling track offset */
const slots=[];let last=null;
WORKS.forEach(w=>{if(w[0]!==last){slots.push({cat:w[0]});last=w[0];}slots.push({w});});
const LEN=(slots.length+6)*GAP;
const Z0=-2;
/* the corridor also runs ~10m behind the start point, so the first view is framed by walls edge to edge */
const LEN2=LEN+10, ZC=Z0+GAP+10-LEN2/2;

function ltex(src,rx,ry,srgb){const t=new THREE.TextureLoader().load(src);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t;}
/* scanned textures from Poly Haven (CC0): smooth_concrete_floor, white_plaster_02 */
const FT=3.6;
const floorMat=new THREE.MeshStandardMaterial({map:ltex('hallway-floor.jpg',W/FT,LEN2/FT,true),roughnessMap:ltex('hallway-floor-rough.jpg',W/FT,LEN2/FT),
  normalMap:ltex('hallway-floor-normal.jpg',W/FT,LEN2/FT),normalScale:new THREE.Vector2(.45,.45),roughness:.9,color:0xf6f3ee,metalness:0,envMapIntensity:.9,emissive:0x2c2a27});
const WT=2.0;
const wallMat=new THREE.MeshStandardMaterial({map:ltex('hallway-wall.jpg',LEN2/WT,H/WT,true),normalMap:ltex('hallway-wall-normal.jpg',LEN2/WT,H/WT),
  normalScale:new THREE.Vector2(.35,.35),roughness:.93});
const ceilMat=new THREE.MeshStandardMaterial({color:0xf2f1ee,roughness:.95,emissive:0xffffff,emissiveIntensity:.28});
/* walls carry the same soft flowing pastel ribbons + static grain as the homepage Work cards (Wrapped 2026 look):
   domain-warped noise in wall space, painted into the plaster's colour so the scan's relief and the lights still read */
const wallT={value:0};
function ribbonWalls(m,ceil){m.onBeforeCompile=sh=>{sh.uniforms.uWT=wallT;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vWP;uniform float uWT;
float rh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+vec2(1,1)),f.x),f.y);}
float rf(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*rn(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
vec3 rpal(float x){vec3 c1=vec3(.76,.71,1.),c2=vec3(1.,.70,.80),c3=vec3(.66,.87,.97),c4=vec3(1.,.88,.62);x=fract(x)*4.;
 if(x<1.)return mix(c1,c2,smoothstep(0.,1.,x));if(x<2.)return mix(c2,c3,smoothstep(1.,2.,x));if(x<3.)return mix(c3,c4,smoothstep(2.,3.,x));return mix(c4,c1,smoothstep(3.,4.,x));}`)
  .replace('#include <map_fragment>',`#include <map_fragment>
{ float T=uWT*.1; vec2 p=vec2(vWP.z+vWP.x*.7,vWP.y)*.55;${ceil?'p=vec2(vWP.z,vWP.x+7.)*.55;':''}
  vec2 q=vec2(p.x*.5+p.y*.45,p.y*1.15-p.x*.25)*1.3;
  vec2 w=vec2(rf(q+vec2(T,-T*.4)),rf(q+vec2(5.2,1.3)+vec2(-T*.6,T*.7)));
  float f=rf(q+1.7*w+vec2(T*.5,-T*.35));
  float v=f*7.-uWT*.06; vec3 band=rpal(v*.21);
  float fr=fract(v); band=mix(band,vec3(1.),pow(1.-abs(fr*2.-1.),1.6)*.38);
  float tone=dot(diffuseColor.rgb,vec3(.333));
  diffuseColor.rgb=band*(.9+.25*tone)+(rh(floor((vWP.yz+vWP.xx)*420.))-.5)*.06;${ceil?'totalEmissiveRadiance*=diffuseColor.rgb;':'totalEmissiveRadiance+=diffuseColor.rgb*.42;'} }`);};}
ribbonWalls(wallMat);ribbonWalls(ceilMat,true);

function plane(w,h,mat){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h,1,1),mat);m.receiveShadow=true;scene.add(m);return m;}
const fl=plane(W,LEN2,floorMat);fl.rotation.x=-Math.PI/2;fl.position.set(0,0,ZC);
const ce=plane(W,LEN2,ceilMat);ce.rotation.x=Math.PI/2;ce.position.set(0,H,ZC);
const wl=plane(LEN2,H,wallMat);wl.rotation.y=Math.PI/2;wl.position.set(-W/2,H/2,ZC);
const wr=plane(LEN2,H,wallMat);wr.rotation.y=-Math.PI/2;wr.position.set(W/2,H/2,ZC);
const endMat=wallMat.clone();endMat.map=wallMat.map.clone();endMat.map.repeat.set(W/2,H/2);endMat.normalMap=wallMat.normalMap.clone();endMat.normalMap.repeat.set(W/2,H/2);
ribbonWalls(endMat);const endW=plane(W,H,endMat);
// shadow gap baseboard + ceiling reveal
const gapMat=new THREE.MeshStandardMaterial({color:0x5c5a56,roughness:.8});
[-1,1].forEach(s=>{const b=new THREE.Mesh(new THREE.BoxGeometry(.012,.02,LEN2),gapMat);b.position.set(s*(W/2-.004),.07,ZC);scene.add(b);
  const r=new THREE.Mesh(new THREE.BoxGeometry(.03,.025,LEN2),gapMat);r.position.set(s*(W/2-.01),H-.012,ZC);scene.add(r);});

// ceiling: recessed linear light + track with spots
const stripMat=new THREE.MeshBasicMaterial({color:new THREE.Color(1.0,0.98,0.94).multiplyScalar(1.6)});
const strip=new THREE.Mesh(new THREE.BoxGeometry(.16,.02,LEN2-1),stripMat);strip.position.set(0,H-.005,ZC);scene.add(strip);
const trackMat=new THREE.MeshStandardMaterial({color:0x1a1a1a,roughness:.45,metalness:.6});
[-1,1].forEach(s=>{const t=new THREE.Mesh(new THREE.BoxGeometry(.035,.03,LEN2-1),trackMat);t.position.set(s*TRK,H-.015,ZC);scene.add(t);});

// fill light from the strip (cheap): a few rect-ish point lights spaced along, plus hemi
scene.add(new THREE.HemisphereLight(0xffffff,0xd8d2c8,.7));

/* ---------- artworks ---------- */
const loader=new THREE.TextureLoader();
const shadowTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  g.filter='blur(14px)';g.fillStyle='rgba(0,0,0,.55)';g.fillRect(30,34,68,68);const t=new THREE.CanvasTexture(c);return t;})();
const shadowMat=new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,color:0x000000,opacity:.9});
shadowMat.alphaMap=shadowTex;
const canvasEdge=new THREE.MeshStandardMaterial({color:0xf4f2ee,roughness:.85});
const arts=[];let side=1;
const spotFixGeo=new THREE.CylinderGeometry(.045,.055,.16,20);
let zc=Z0;
slots.forEach((s,i)=>{
  zc-=GAP*(s.cat&&i>0?1.25:1);const z=zc;
  if(s.cat){
    // category sign: vinyl lettering on the wall, both sides -> put on the wall the next work is NOT on
    /* hanging sign across the corridor: everything after it, until the next sign, belongs to this category */
    const c=document.createElement('canvas');c.width=2048;c.height=360;const g=c.getContext('2d');
    g.fillStyle='#fbfaf7';g.fillRect(0,0,2048,360);
    g.fillStyle='#111';g.textAlign='center';g.textBaseline='middle';g.font='800 150px Inter, Helvetica, Arial, sans-serif';g.fillText(s.cat,1024,186);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
    const face=new THREE.MeshStandardMaterial({map:t,roughness:.7,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.35});
    const sg=new THREE.Group();
    const plate=new THREE.Mesh(new THREE.BoxGeometry(2.6,.46,.03),[canvasEdge,canvasEdge,canvasEdge,canvasEdge,face,canvasEdge]);plate.castShadow=true;sg.add(plate);
    [-1,1].forEach(k=>{const r=new THREE.Mesh(new THREE.CylinderGeometry(.004,.004,.55,6),trackMat);r.position.set(k*1.1,.5,0);sg.add(r);});
    sg.position.set(0,H-.78,z+GAP*.35);scene.add(sg);
    s.z=z+GAP*.35;s.sign=true;arts.push(s);return;
  }
  const [cat,src,title,href,stillSrc]=s.w;s.href=href;
  const grp=new THREE.Group();
  const mat=new THREE.MeshStandardMaterial({roughness:.6,color:0xffffff,emissive:0xffffff,emissiveIntensity:.12});
  const box=new THREE.Mesh(new RoundedBoxGeometry(1,1,1,2,.004),[canvasEdge,canvasEdge,canvasEdge,canvasEdge,mat,canvasEdge]);
  grp.add(box);const sh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),shadowMat);sh.position.set(0,-.05,-.03);grp.add(sh);box.userData.sh=sh;box.userData.s=s;
  /* full, uncropped work at its own proportions, fitted into a max 1.9m x 1.35m area */
  const fit=a=>{let w=1.9,h=w/a;if(h>1.35){h=1.35;w=h*a;}box.scale.set(w,h,.035);sh.scale.set(w*1.5,h*1.5,1);s.w2=w;s.h2=h;
    if(s.plaque){s.plaque.position.z=s.z+(s.side>0?w/2+.32:-(w/2+.32));}};
  if(src.startsWith('live:')){
    /* a live screen: dark bezel in WebGL + the real page in an iframe on top */
    const a=16/10;fit(a);const w=s.w2,h=w/a;
    box.scale.set(w+.05,h+.05,.045);mat.roughness=.35;mat.emissiveIntensity=.55;
    const scr=new THREE.MeshStandardMaterial({color:0x0c0c0c,roughness:.35});box.material=[scr,scr,scr,scr,scr,scr];
    const still=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);still.position.z=.0235;grp.add(still);
    loader.load(stillSrc,t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;mat.map=t;mat.emissiveMap=t;mat.needsUpdate=true;});
    const el=document.createElement('div');el.style.cssText='width:1280px;height:800px;background:#111;overflow:hidden';
    const o=new CSS3DObject(el);o.scale.setScalar(w/1280);o.position.set(0,0,.024);grp.add(o);
    lives.push({el,o,url:src.slice(5),s,loaded:false});
  } else if(src.startsWith('video:')){videoArt=s;
    const v=document.createElement('video');v.src=src.slice(6);v.muted=true;v.loop=true;v.playsInline=true;v.autoplay=true;v.crossOrigin='anonymous';
    v.addEventListener('loadedmetadata',()=>fit(v.videoWidth/v.videoHeight));v.play().catch(()=>{});
    const t=new THREE.VideoTexture(v);t.colorSpace=THREE.SRGBColorSpace;mat.map=t;mat.emissiveMap=t;mat.needsUpdate=true;
  } else loader.load(src,t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;mat.map=t;mat.emissiveMap=t;mat.needsUpdate=true;
    fit(t.image.width/t.image.height);});
  if(!s.w2)box.scale.set(1.4,1,.035);
  grp.position.set(side*(W/2-.02),1.6,z);grp.rotation.y=-side*Math.PI/2;scene.add(grp);
  // track spot fixture aiming at the work
  const fx=new THREE.Mesh(spotFixGeo,trackMat);fx.position.set(side*TRK,H-.12,z+.9);fx.lookAt(side*(W/2),1.6,z);fx.rotateX(Math.PI/2);scene.add(fx);
  {const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');
   g.fillStyle='#fdfcf9';g.fillRect(0,0,512,256);g.fillStyle='#111';g.font='700 46px Inter, Helvetica, Arial, sans-serif';
   const words=title.split(' ');let line='',y=70;for(const wd of words){const tt=line?line+' '+wd:wd;if(g.measureText(tt).width>450){g.fillText(line,32,y);y+=54;line=wd;}else line=tt;}g.fillText(line,32,y);
   g.fillStyle='#8a8a8a';g.font='600 30px Inter, Helvetica, Arial, sans-serif';g.fillText(cat.toUpperCase(),32,212);
   const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
   const pl=new THREE.Mesh(new THREE.BoxGeometry(.3,.15,.006),[canvasEdge,canvasEdge,canvasEdge,canvasEdge,new THREE.MeshStandardMaterial({map:t,roughness:.6}),canvasEdge]);
   pl.position.set(side*(W/2-.005),1.25,z);pl.rotation.y=-side*Math.PI/2;s.plaque=pl;scene.add(pl);}
  s.side=side;s.z=z;s.title=title;s.cat=cat;s.grp=grp;arts.push(s);side=-side;
});

/* pool of real spot lights moved to the works nearest the camera (keeps the light count fixed) */
const NSPOT=SMALL?2:3, spots=[];
for(let i=0;i<NSPOT;i++){const L=new THREE.SpotLight(0xffe9cc,26,9,Math.PI/10,.6,1.6);L.castShadow=i<2&&!SMALL;
  L.shadow.mapSize.set(1024,1024);L.shadow.bias=-.0004;L.shadow.radius=6;L.shadow.blurSamples=12;scene.add(L,L.target);spots.push(L);}
// soft fill along the corridor, also pooled
const NFILL=2,fills=[];for(let i=0;i<NFILL;i++){const p=new THREE.PointLight(0xfff4e6,2.2,7,1.8);scene.add(p);fills.push(p);}


/* ---------- scroll walk ---------- */
const ui=document.createElement('div');ui.className='h3d-ui';
ui.innerHTML='<div class="h3d-hud">Scroll to walk · Click a work to see it up close</div><div class="h3d-label"></div>'+
 '<div class="h3d-focus"><div class="fc-cat"></div><div class="fc-title"></div><a class="fc-open">Open project ↗</a><button class="fc-back" type="button">← Back to the hallway</button></div>'+
 '<div class="h3d-end"><a class="h3d-end-grid" href="playground.html">View as grid</a><button class="h3d-end-top" type="button">Walk again ↑</button></div>';
document.body.appendChild(ui);
const labelEl=ui.querySelector('.h3d-label');
ui.querySelector('.h3d-end-top').onclick=()=>scrollTo({top:0,behavior:'smooth'});
let target=0,cur=0;
function onScroll(){const m=document.documentElement.scrollHeight-innerHeight;target=m>0?Math.min(1,scrollY/m):0;document.body.classList.toggle('h3d-walking',scrollY>40);}
addEventListener('scroll',onScroll,{passive:true});onScroll();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);cssR.setSize(innerWidth,innerHeight);});

const startZ=Z0+6.5,endZ=zc-1.2;
endW.position.set(0,H/2,zc-6);
/* closing words on the end wall, like vinyl lettering in a gallery */
{const c=document.createElement('canvas');c.width=2048;c.height=1024;const g=c.getContext('2d');
 g.fillStyle='#161616';g.textAlign='center';g.textBaseline='middle';
 g.font='800 150px Inter, Helvetica, Arial, sans-serif';g.fillText('Hope you enjoyed',1024,380);g.fillText('the walk.',1024,550);
 g.fillStyle='#555';g.font='600 58px Inter, Helvetica, Arial, sans-serif';g.fillText('Thanks for visiting, Maor',1024,740);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
 const m=new THREE.Mesh(new THREE.PlaneGeometry(2.6,1.3),new THREE.MeshStandardMaterial({map:t,transparent:true,roughness:.6}));
 m.position.set(0,1.75,zc-6+.003);scene.add(m);
 const sl=new THREE.SpotLight(0xffe9cc,10,8,Math.PI/6,.7,1.6);sl.position.set(0,H-.1,zc-4.5);sl.target.position.set(0,1.7,zc-6);scene.add(sl,sl.target);}  /* end wall a few metres past the last work, so the walk stops with the corridor still in view */
/* click a work: the camera glides to stand straight in front of it; scroll, Esc or Back returns to the walk */
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
const boxes=arts.filter(a=>a.grp).map(a=>a.grp.children[0]);
let focus=null,fk=1;const fromPos=new THREE.Vector3();let fromYaw=0;
const fEl=ui.querySelector('.h3d-focus');
function pick(e){ndc.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);ray.setFromCamera(ndc,camera);const h=ray.intersectObjects(boxes,false)[0];return h&&h.distance<18?h.object.userData.s:null;}
/* hovering a work leans the camera slightly toward it, a hint that it can be clicked */
let hoverArt=null,lean=0;
renderer.domElement.addEventListener('pointermove',e=>{hoverArt=pick(e);renderer.domElement.classList.toggle('hover',!!hoverArt);});
renderer.domElement.addEventListener('pointerleave',()=>{hoverArt=null;});
renderer.domElement.addEventListener('click',e=>{const a=pick(e);if(a)setFocus(a);});
function setFocus(a){focus=a;fk=0;fromPos.copy(camera.position);fromYaw=camera.rotation.y;document.body.classList.add('h3d-focused');
  fEl.querySelector('.fc-cat').textContent=a.cat;fEl.querySelector('.fc-title').textContent=a.title;
  fEl.querySelector('.fc-open').href=a.href;fEl.classList.add('on');
  focusScroll=scrollY;}
let focusScroll=0;
function clearFocus(){if(!focus)return;focus=null;fk=0;fromPos.copy(camera.position);fromYaw=camera.rotation.y;document.body.classList.remove('h3d-focused');fEl.classList.remove('on');}
fEl.querySelector('.fc-back').onclick=clearFocus;
addEventListener('keydown',e=>{if(e.key==='Escape')clearFocus();});
addEventListener('scroll',()=>{if(focus&&Math.abs(scrollY-focusScroll)>60)clearFocus();},{passive:true});
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
let lastZ=1e9,lastYaw=1e9,frames=0;
function frame(){
  requestAnimationFrame(frame);
  cur+=(target-cur)*.09;
  const z=startZ+(endZ-startZ)*cur;
  let yaw=0,best=null,bd=1e9;
  for(const a of arts){const d=a.z-(z-2.2);if(Math.abs(d)<bd){bd=Math.abs(d);best=a;}}
  /* the walk looks straight ahead (turning toward each work made long scrolls dizzying); click a work to face it */
  /* walking pose */
  let leanT=0;
  if(hoverArt&&!focus){const dx=hoverArt.side*(W/2)-0,dz=hoverArt.z-z;leanT=Math.max(-.11,Math.min(.11,Math.atan2(-dx,-dz)*.22));}
  lean+=(leanT-lean)*.08;if(Math.abs(lean-leanT)<1e-4)lean=leanT;
  const wp=new THREE.Vector3(0,1.62,z),wy=lean;
  let P=wp,Y=wy,pitch=0;
  if(focus){ /* stand back far enough that the whole work fits the screen, eye level with its centre */
    const hf=Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect);const vf=camera.fov*Math.PI/360;
    const need=Math.max((focus.w2/2+.25)/Math.tan(hf),(focus.h2/2+.22)/Math.tan(vf));const dist=Math.min(need,W-.5);
    P=new THREE.Vector3(focus.side*(W/2-.02-dist),1.6,focus.z);Y=-focus.side*Math.PI/2;pitch=0;}
  const now=performance.now();const dt=Math.min(.1,(now-(window.__lt||now))/1000);window.__lt=now;
  fk=Math.min(1,fk+dt/1.1);const k=ease(fk);
  if(fk<1){camera.position.lerpVectors(fromPos,P,k);camera.rotation.set(pitch*k,fromYaw+(Y-fromYaw)*k,0,'YXZ');}
  else{camera.position.copy(P);camera.rotation.set(pitch,Y,0,'YXZ');}
  const atEnd=!focus&&target>.97;document.body.classList.toggle('h3d-end-on',atEnd);
  labelEl.textContent=best&&best.title?best.cat+'  ·  '+best.title:'';labelEl.style.opacity=best&&best.title&&bd<1.2?1:0;
  const cz=camera.position.z;
  const near=arts.filter(a=>a.grp&&a.z<cz+1.5).sort((a,b)=>b.z-a.z).slice(0,NSPOT);
  spots.forEach((L,i)=>{const a=near[i];if(!a){L.intensity=0;return;}L.intensity=18;
    L.position.set(a.side*TRK,H-.18,a.z+.9);L.target.position.set(a.side*(W/2),1.55,a.z);});
  fills.forEach((p,i)=>p.position.set(0,H-.35,Math.round(cz/GAP)*GAP-(i)*GAP*1.5));
  /* live pages run only when close (or focused), so at most one iframe works at a time */
  let liveOn=false;
  for(const L of lives){const d=cz-L.s.z;const on=focus?focus===L.s:(d>-1&&d<7);
    if(on&&!L.loaded){L.el.innerHTML='<iframe src="'+L.url+'" allow="camera; microphone" style="width:1280px;height:800px;border:0;display:block"></iframe>';L.loaded=true;}
    if(!on&&L.loaded){L.el.innerHTML='';L.loaded=false;}
    L.o.visible=on;liveOn=liveOn||on;
    /* the page only takes the mouse once you clicked into it (until then a click focuses the screen) */
    L.el.style.pointerEvents=focus===L.s&&fk>=1?'auto':'none';}
  /* skip rendering when nothing moved (saves battery); the video work keeps it running while in view */
  const moved=Math.abs(cz-lastZ)>1e-4||Math.abs(camera.rotation.y-lastYaw)>1e-5||fk<1;
  const vidNear=videoArt&&Math.abs(cz-videoArt.z)<14;
  /* the walls flow slowly, so redraw ~24fps even when standing still (but not while the tab is hidden) */
  wallT.value=now/1000;const wallTick=now-(window.__wr||0)>(SMALL?50:40);
  if(moved||vidNear||frames<90||wallTick){renderer.render(scene,camera);window.__wr=now;}
  if(moved||liveOn)cssR.render(scene,camera);
  lastZ=cz;lastYaw=camera.rotation.y;frames++;
}
frame();
document.documentElement.classList.add('hall3d-ready');
