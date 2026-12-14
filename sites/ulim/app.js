(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile=()=>innerWidth<=1100;
const lerp=(a,b,t)=>a+(b-a)*t, clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

if(document.getElementById('intro')){
/* ------------------------------------------------------------------
   1. INTRO — 마우스를 따라 움직이는 3D 아이폰 + 반응하는 배경
------------------------------------------------------------------ */
const intro=$('#intro'), stage=$('#stage'), phone=$('#phone');
const slicesEl=$('#slices');
const rows=$$('.brew-row');

/* 두께를 만드는 슬라이스 (둥근 모서리 프로파일) */
(function buildSlices(){
  const N=34, bev=.30; // 가장자리 30% 구간을 둥글게
  const frag=document.createDocumentFragment();
  for(let k=0;k<N;k++){
    const t=(k/(N-1))*2-1;                 // -1..1
    const a=Math.abs(t);
    const r=a>1-bev? (a-(1-bev))/bev : 0;  // 0..1
    const inset=1-Math.sqrt(Math.max(0,1-r*r)); // 0..1 (둥근 단면)
    const i=document.createElement('i');
    i.style.setProperty('--z',t);
    i.dataset.inset=inset.toFixed(4);
    // 앞/뒤쪽일수록 약간 어둡게 → 단면 입체감
    i.style.filter='';
    i.style.setProperty('--sh',(a*.18).toFixed(3));
    frag.appendChild(i);
  }
  slicesEl.appendChild(frag);
})();
function layoutSlices(ph){
  const D=ph*.036, W=ph*.4816, bevPx=D*.30*.62;
  $$('i',slicesEl).forEach(i=>{
    const t=parseFloat(i.style.getPropertyValue('--z'));
    const inset=parseFloat(i.dataset.inset)*bevPx;
    const sx=1-2*inset/W, sy=1-2*inset/ph;
    i.style.transform=`translateZ(${(t*D/2).toFixed(2)}px) scale(${sx.toFixed(4)},${sy.toFixed(4)})`;
    const sh=parseFloat(i.style.getPropertyValue('--sh'));
    i.style.boxShadow=`inset 0 0 0 999px rgba(30,32,36,${sh})`;
  });
}

/* 크기: 시안에서 폰 높이 ≈ 930u (프레임 2269 기준) */
function sizePhone(){
  const r=intro.getBoundingClientRect();
  let ph;
  if(isMobile()){ ph=Math.min(r.height*.58, innerWidth*.9*2.0); }
  else{ const u=Math.max(innerWidth/2269,.5); ph=Math.min(981*u, r.height*.84); }
  stage.style.setProperty('--ph',ph.toFixed(1)+'px');
  layoutSlices(ph);
}
sizePhone(); addEventListener('resize',sizePhone);

/* 기본 자세(시안의 목업 각도) + 마우스 반응 */
const BASE={rx:19.4, ry:-33.6, rz:17.7};   // deg  (시안 목업 각도를 역산한 값)
const RANGE={ry:26, rx:18, rz:5};
const pose={rx:BASE.rx, ry:BASE.ry, rz:BASE.rz, x:0, y:0};
const tgt ={mx:0,my:0};
const mouse={x:.5,y:.5,sx:.5,sy:.5,active:false};
let t0=performance.now();

function onMove(e){
  const r=intro.getBoundingClientRect();
  mouse.x=clamp((e.clientX-r.left)/r.width,0,1);
  mouse.y=clamp((e.clientY-r.top)/r.height,0,1);
  mouse.active=true;
}
intro.addEventListener('pointermove',onMove,{passive:true});
intro.addEventListener('pointerleave',()=>{mouse.active=false;mouse.x=.5;mouse.y=.5;});
/* 터치 기기: 기울기 센서가 있으면 사용 */
addEventListener('deviceorientation',e=>{
  if(e.gamma==null||!isMobile()) return;
  mouse.x=clamp(.5+e.gamma/60,0,1); mouse.y=clamp(.5+(e.beta-45)/60,0,1);
},{passive:true});

/* --- 오프닝: 같은 탭에서는 처음 한 번만 (로고를 누르면 다시 재생) --- */
let introStart=-1e9;
function playIntro(){
  if(reduce) return;
  const root=document.documentElement;
  root.classList.remove('intro-run'); void root.offsetWidth; root.classList.add('intro-run');
  introStart=performance.now();
}
let seen=false;
try{ seen=sessionStorage.getItem('ulim-intro')==='1'; sessionStorage.setItem('ulim-intro','1'); }catch(_){}
if(!seen) playIntro();
const logo=$('.hdr-logo');
if(logo) logo.addEventListener('click',e=>{ e.preventDefault(); scrollTo(0,0); playIntro(); });

/* --- 오늘의 기분: 누르면 배경 · BREWING · 빛의 색이 번지며 바뀜 --- */
const moodBtns=$$('.mood');
const mix=(hex,w)=>{ const n=parseInt(hex.slice(1),16), c=[n>>16&255,n>>8&255,n&255].map(v=>Math.round(v*(1-w)+255*w)); return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join(''); };
const DEFAULT_RAW='#e4ed86';
function setMood(btn,origin){
  const on=btn && btn.getAttribute('aria-pressed')!=='true';
  moodBtns.forEach(b=>b.setAttribute('aria-pressed',b===btn&&on?'true':'false'));
  const raw=on?mix(btn.dataset.c,.58):DEFAULT_RAW;
  // 번지는 물결
  const r=intro.getBoundingClientRect(), br=(origin||btn||moodBtns[0]).getBoundingClientRect();
  const x=br.left+br.width/2-r.left, y=br.top+br.height/2-r.top;
  const R=Math.hypot(Math.max(x,r.width-x),Math.max(y,r.height-y))*2;
  if(!reduce){
    const rip=document.createElement('div'); rip.className='mood-ripple';
    rip.style.cssText=`left:${x-R/2}px;top:${y-R/2}px;width:${R}px;height:${R}px;background:radial-gradient(circle,${raw} 0%,${raw} 55%,transparent 72%)`;
    intro.insertBefore(rip,intro.firstChild.nextSibling);
    rip.animate([{transform:'scale(.02)',opacity:.55},{transform:'scale(1)',opacity:0}],{duration:1500,easing:'cubic-bezier(.2,.7,.2,1)'}).onfinish=()=>rip.remove();
  }
  intro.style.setProperty('--raw',raw);
  intro.classList.toggle('has-mood',!!on);
}
moodBtns.forEach(b=>{
  b.style.setProperty('--c',b.dataset.c);
  b.addEventListener('click',()=>setMood(b));
});

let introVisible=true;
new IntersectionObserver(es=>{introVisible=es[0].isIntersecting;},{threshold:0}).observe(intro);

function frame(now){
  requestAnimationFrame(frame);
  if(!introVisible) return;
  const t=(now-t0)/1000;
  // 마우스 위치 부드럽게 따라가기
  const k=reduce?1:.075;
  mouse.sx=lerp(mouse.sx,mouse.x,k); mouse.sy=lerp(mouse.sy,mouse.y,k);
  const mx=(mouse.sx-.5)*2, my=(mouse.sy-.5)*2;           // -1..1
  // 가만히 있어도 살짝 숨쉬듯 흔들림
  const idle=reduce?0:1;
  const bx=Math.sin(t*.7)*1.6*idle, by=Math.cos(t*.55)*2.2*idle;
  // 오프닝: 정면에서 기본 각도로 돌아 들어옴
  const ip=clamp((now-introStart-300)/1700,0,1), ie=1-Math.pow(1-ip,3);
  const grow=clamp((now-introStart-400)/2400,0,1);
  const ry=lerp(BASE.ry+72,BASE.ry + mx*RANGE.ry + by,ie);
  const rx=lerp(0,BASE.rx - my*RANGE.rx + bx,ie);
  const rz=lerp(0,BASE.rz + mx*RANGE.rz*-1,ie);
  pose.ry=lerp(pose.ry,ry,.2); pose.rx=lerp(pose.rx,rx,.2); pose.rz=lerp(pose.rz,rz,.2);
  const bob=reduce?0:Math.sin(t*.9)*6;
  phone.style.transform=`translate3d(0,${bob.toFixed(2)}px,0) rotateZ(${pose.rz.toFixed(3)}deg) rotateX(${pose.rx.toFixed(3)}deg) rotateY(${pose.ry.toFixed(3)}deg)`;
  phone.style.setProperty('--glx',(50 - (pose.ry-BASE.ry)*1.9 + (pose.rx-BASE.rx)*.8).toFixed(1)+'%');

  // 배경 그라데이션: 마우스를 따라 빛이 번지고, 아래에서 천천히 차오름
  const gx=(.5+(mouse.sx-.5)*.9)*100, gy=(.55+(mouse.sy-.5)*.6)*100 + (reduce?0:Math.sin(t*.4)*3);
  const rise=(7 + mouse.sy*24 + (reduce?0:Math.sin(t*.5)*3) + (mouse.active?3:0))*(.15+.85*grow);
  intro.style.setProperty('--gx',gx.toFixed(1)+'%');
  intro.style.setProperty('--gy',gy.toFixed(1)+'%');
  intro.style.setProperty('--rise',rise.toFixed(1));
  // BREWING 줄은 서로 반대 방향으로 미세하게 밀려남
  const u=Math.max(innerWidth/2269,.5);
  rows.forEach((r,i)=>{
    const dir=i%2?1:-1, amt=(10+i*4)*u;
    r.style.transform=`translate3d(${(mx*amt*dir*-1).toFixed(2)}px,0,0)`;
  });
}
requestAnimationFrame(frame);

}

if(document.getElementById('rail')){
/* ------------------------------------------------------------------
   2. TEA — 흐르는 데일리 티 카드 + 뒤집기
------------------------------------------------------------------ */
const rail=$('#rail'), track=$('#track');
const COUNT=41;
const pad=n=>String(n).padStart(3,'0').slice(-2).padStart(2,'0');
function makeCard(n,copy){
  const b=document.createElement('button');
  b.type='button'; b.className='card'; b.dataset.n=n;
  b.setAttribute('aria-label',`데일리 티 카드 ${String(n).padStart(3,'0')} 크게 보기`);
  if(copy) b.setAttribute('aria-hidden','true'), b.tabIndex=-1;
  const nn=String(n).padStart(2,'0');
  b.innerHTML=`<div class="card-in"><div class="card-f"><img src="img/card-${nn}f.webp" alt="" draggable="false" decoding="async"></div><div class="card-b"><img data-src="img/card-${nn}b.webp" alt="" draggable="false" decoding="async"></div></div>`;
  return b;
}
for(let n=1;n<=COUNT;n++) track.appendChild(makeCard(n,false));
for(let n=1;n<=COUNT;n++) track.appendChild(makeCard(n,true));
/* 앞면은 먼저, 뒷면은 한가할 때 미리 불러와 뒤집는 순간 바로 보이게 */
function loadBacks(){
  const imgs=$$('.card-b img[data-src]');
  let i=0;
  (function step(){
    for(let k=0;k<4&&i<imgs.length;k++,i++){ imgs[i].src=imgs[i].dataset.src; imgs[i].removeAttribute('data-src'); }
    if(i<imgs.length) (window.requestIdleCallback?cb=>window.requestIdleCallback(cb):cb=>setTimeout(cb,60))(step);
  })();
}
addEventListener('load',()=>setTimeout(loadBacks,300));

let setW=0, unit=1, offset=0, vel=0, flipped=null, hovering=false, dragging=false, dragMoved=false, lastX=0, lastT=0, dragV=0;
let autoScale=1;
function measure(){
  unit=getComputedStyle(track).getPropertyValue('--u')||'';
  const first=track.children[0], second=track.children[COUNT];
  setW=second.offsetLeft-first.offsetLeft;
  autoSpeed=42*(rail.clientWidth/2240>0?Math.max(rail.clientWidth/2240,.5):1); // 시안 기준 42u/s
}
let autoSpeed=42;
addEventListener('resize',measure); addEventListener('load',measure); measure();

let railVisible=true;
new IntersectionObserver(es=>{railVisible=es[0].isIntersecting;},{threshold:0}).observe(rail);
let tl=performance.now();
function tick(now){
  requestAnimationFrame(tick);
  const dt=Math.min(.05,(now-tl)/1000); tl=now;
  if(!railVisible) return;
  // 자동 흐름: 카드가 뒤집혀 있거나 카드 위에 있으면 부드럽게 멈춤
  const target=(reduce||flipped||zoomOpen)?0:(hovering?.18:1);
  autoScale=lerp(autoScale,target,dragging?0:.05);
  if(!dragging){
    offset+=autoSpeed*autoScale*dt + vel*dt;
    vel*=Math.pow(.04,dt);           // 손으로 민 힘은 서서히 사라짐
    if(Math.abs(vel)<.5) vel=0;
  }
  if(setW){ offset=((offset%setW)+setW)%setW; }
  track.style.transform=`translate3d(${(-offset).toFixed(2)}px,0,0)`;
}
requestAnimationFrame(tick);

/* 드래그 / 터치 스와이프 (4px 이상 움직여야 드래그로 인식 → 그 전에는 클릭으로 카드가 뒤집힘) */
let startX=0, pid=null;
rail.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0) return;
  dragging=true; dragMoved=false; startX=lastX=e.clientX; lastT=performance.now(); dragV=0; vel=0; pid=e.pointerId;
});
rail.addEventListener('pointermove',e=>{
  if(!dragging) return;
  if(!dragMoved){
    if(Math.abs(e.clientX-startX)<=4) return;
    dragMoved=true; rail.classList.add('drag');
    try{rail.setPointerCapture(pid);}catch(_){}
    lastX=e.clientX; lastT=performance.now(); return;
  }
  const dx=e.clientX-lastX, now=performance.now();
  offset-=dx;
  const dtm=Math.max(1,now-lastT); dragV=lerp(dragV,-dx/dtm*1000,.4);
  lastX=e.clientX; lastT=now;
});
function endDrag(e){
  if(!dragging) return;
  dragging=false; rail.classList.remove('drag');
  vel=dragMoved?clamp(dragV,-3500,3500):0;
  try{rail.releasePointerCapture(e.pointerId);}catch(_){}
  // 드래그 직후 발생하는 click은 무시
  if(dragMoved) setTimeout(()=>{dragMoved=false;},0);
}
rail.addEventListener('pointerup',endDrag); rail.addEventListener('pointercancel',endDrag);

/* 트랙패드 가로 스크롤 / Shift+휠 → 카드 이동 (세로 스크롤은 페이지로 그대로 전달) */
rail.addEventListener('wheel',e=>{
  const horiz=Math.abs(e.deltaX)>Math.abs(e.deltaY)||e.shiftKey;
  if(!horiz) return;
  e.preventDefault();
  const d=(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY);
  vel+=d*6; vel=clamp(vel,-3500,3500);
},{passive:false});
rail.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight') vel+=900; else if(e.key==='ArrowLeft') vel-=900;
});

/* 카드: 마우스를 올리면 뒤집히고, 클릭하면 화면에 확대 */
function ensureBack(card){ const im=card.querySelector('.card-b img[data-src]'); if(im){ im.src=im.dataset.src; im.removeAttribute('data-src'); } }
function setFlip(card,on){
  if(on) ensureBack(card);
  $$('.card[data-n="'+card.dataset.n+'"]',track).forEach(c=>c.classList.toggle('flip',on));
}
let zoomOpen=false, hoverT=0;
function unflipAll(){ clearTimeout(hoverT); if(flipped){ setFlip(flipped,false); flipped=null; } }
function hoverFlip(card){
  clearTimeout(hoverT);
  if(card===flipped||zoomOpen) return;
  hoverT=setTimeout(()=>{ if(zoomOpen||dragging) return; unflipAll(); flipped=card; setFlip(card,true); },70);
}
track.addEventListener('pointerover',e=>{
  if(e.pointerType==='touch') return;
  const card=e.target.closest('.card'); if(!card){ return; }
  hovering=true; hoverFlip(card);
});
function leave(){ hovering=false; if(!zoomOpen) unflipAll(); }
track.addEventListener('pointerleave',leave); rail.addEventListener('pointerleave',leave);
track.addEventListener('pointerout',e=>{ if(e.pointerType!=='touch'&&!e.relatedTarget?.closest?.('.card')){ clearTimeout(hoverT); if(!zoomOpen) unflipAll(); } });
rail.addEventListener('pointerdown',()=>{ clearTimeout(hoverT); });

/* 확대 보기 */
const zoom=document.createElement('div');
zoom.className='zoom'; zoom.hidden=true;
zoom.innerHTML='<div class="zoom-bg"></div><button type="button" class="zoom-x" aria-label="닫기"></button><div class="zoom-card" role="button" tabindex="0" aria-label="카드 뒤집기"><div class="zoom-in"><div class="zoom-f"><img alt="" draggable="false"></div><div class="zoom-b"><img alt="" draggable="false"></div></div></div>';
document.body.appendChild(zoom);
const zCard=$('.zoom-card',zoom), zIn=$('.zoom-in',zoom), zF=$('.zoom-f img',zoom), zB=$('.zoom-b img',zoom);
let zFrom=null, zFlip=false, zLast=null;
function openZoom(card){
  ensureBack(card);
  zLast=card;
  const f=card.querySelector('.card-f img'), bk=card.querySelector('.card-b img');
  zF.src=f.src; zB.src=bk.src||bk.dataset.src;
  zFlip=card.classList.contains('flip');
  zIn.style.transition='none'; zIn.style.transform=zFlip?'rotateY(180deg)':'none';
  zoom.hidden=false; zoomOpen=true; document.documentElement.classList.add('zoom-on');
  const r=card.getBoundingClientRect(), z=zCard.getBoundingClientRect();
  zFrom={dx:r.left+r.width/2-(z.left+z.width/2), dy:r.top+r.height/2-(z.top+z.height/2), s:r.width/z.width};
  zCard.style.transition='none';
  zCard.style.transform=`translate(${zFrom.dx}px,${zFrom.dy}px) scale(${zFrom.s})`;
  zoom.classList.remove('show'); void zoom.offsetWidth;
  requestAnimationFrame(()=>{ zCard.style.transition=''; zIn.style.transition=''; zCard.style.transform=''; zoom.classList.add('show'); zCard.focus({preventScroll:true}); });
}
function closeZoom(){
  if(!zoomOpen) return;
  zoomOpen=false; zoom.classList.remove('show');
  zCard.style.transform=zFrom?`translate(${zFrom.dx}px,${zFrom.dy}px) scale(${zFrom.s})`:'scale(.9)';
  document.documentElement.classList.remove('zoom-on');
  setTimeout(()=>{ if(!zoomOpen) zoom.hidden=true; },520);
  unflipAll(); if(zLast&&zLast.isConnected&&!zLast.hasAttribute('aria-hidden')) try{zLast.focus({preventScroll:true});}catch(_){}
}
function zToggle(){ zFlip=!zFlip; zIn.style.transform=zFlip?'rotateY(180deg)':'none'; }
zCard.addEventListener('click',e=>{ e.stopPropagation(); zToggle(); });
zCard.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); zToggle(); } });
$('.zoom-bg',zoom).addEventListener('click',closeZoom);
$('.zoom-x',zoom).addEventListener('click',closeZoom);
zoom.addEventListener('click',e=>{ if(e.target===zoom) closeZoom(); });
addEventListener('keydown',e=>{ if(e.key==='Escape') closeZoom(); });
track.addEventListener('click',e=>{
  const card=e.target.closest('.card'); if(!card||dragMoved) return;
  clearTimeout(hoverT); openZoom(card);
});
}
})();

/* About: 섹션별 디졸브 등장 */
(function(){
  var els=[].slice.call(document.querySelectorAll('[data-sec]'));
  if(!els.length||!('IntersectionObserver' in window))return;
  document.documentElement.classList.add('rv-on');
  var stag={};
  els.forEach(function(el){var s=el.getAttribute('data-sec');stag[s]=(stag[s]||0);
    var cls=el.className;var i=/a-col|a-key/.test(cls)?(stag[s]++)%3:(/a-deco/.test(cls)?2:0);
    el.style.setProperty('--rd',(i*0.18+(/a-deco/.test(cls)?0.1:0)).toFixed(2)+'s');});
  var io=new IntersectionObserver(function(es){es.forEach(function(e){
    if(!e.isIntersecting)return;var el=e.target;io.unobserve(el);
    el.classList.add('in');setTimeout(function(){el.classList.add('done')},2400);});},
    {rootMargin:'0px 0px -12% 0px',threshold:0.08});
  els.forEach(function(el){io.observe(el)});
})();

/* Intro: 찻물이 위에서 우러나 천천히 가라앉는 배경 (섞이지 않고 침잠) */
(function(){
  const cv=document.getElementById('ink'),intro=document.getElementById('intro');
  if(!cv||!intro||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const ctx=cv.getContext('2d');let W=0,H=0,S=.22;
  const size=()=>{const r=intro.getBoundingClientRect();S=innerWidth<=1100?.18:.22;W=cv.width=Math.max(60,r.width*S|0);H=cv.height=Math.max(60,r.height*S|0)};
  size();addEventListener('resize',size);
  const P=[];let last=0,acc=0,rgb=[228,237,134],tc=0;
  const SRC=()=>{const n=innerWidth<=1100?2:4;return Array.from({length:n},(_,i)=>(i+.5)/n)};
  let srcs=SRC();addEventListener('resize',()=>{srcs=SRC()});
  const spawn=()=>{
    const s=srcs[Math.random()*srcs.length|0],x=(s+(Math.random()-.5)*.14)*W;
    P.push({x,y:-H*.03,r:W*(.014+Math.random()*.02),g:W*(.006+Math.random()*.01),vy:H*(.03+Math.random()*.03),
      ph:Math.random()*6.28,sw:.6+Math.random()*1.2,age:0,life:11+Math.random()*9,a:.2+Math.random()*.2});
  };
  function loop(t){
    requestAnimationFrame(loop);
    if(document.hidden)return;
    const dt=Math.min((t-last)/1000||0,.05);last=t;
    if((tc+=dt)>.15){tc=0;const m=getComputedStyle(intro).getPropertyValue('--raw').match(/[\d.]+/g);if(m&&m.length>=3)rgb=[m[0]|0,m[1]|0,m[2]|0]}
    acc+=dt;const rate=innerWidth<=1100?.7:.42;
    while(acc>rate&&P.length<120){acc-=rate;spawn()}
    if(acc>rate)acc=0;
    ctx.clearRect(0,0,W,H);ctx.globalCompositeOperation='source-over';
    for(let i=P.length-1;i>=0;i--){
      const p=P[i];p.age+=dt;const k=p.age/p.life;
      if(k>=1||p.y>H*1.1){P.splice(i,1);continue}
      p.y+=p.vy*dt*(1-k*.45);                 // 점점 느려지며 가라앉음
      p.x+=Math.sin(p.age*.5*p.sw+p.ph)*W*.0018*dt*60*.1;
      p.r+=p.g*dt;                            // 번지듯 퍼짐
      const fade=Math.min(1,p.age/2.5)*(1-k*k);
      const al=p.a*fade,r=p.r;
      const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
      g.addColorStop(0,`rgba(${rgb},${al})`);g.addColorStop(.55,`rgba(${rgb},${al*.55})`);g.addColorStop(1,`rgba(${rgb},0)`);
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,r,0,6.2832);ctx.fill();
      // 아래로 늘어지는 꼬리(찻물이 흘러내리는 결)
      const tl=r*5.5,g2=ctx.createLinearGradient(0,p.y-tl,0,p.y);
      g2.addColorStop(0,`rgba(${rgb},0)`);g2.addColorStop(1,`rgba(${rgb},${al*.5})`);
      ctx.fillStyle=g2;ctx.fillRect(p.x-r*.22,p.y-tl,r*.44,tl);
    }
  }
  // 시작 시 이미 우러난 상태에서 보이도록 미리 진행
  for(let i=0;i<22;i++){spawn();const p=P[P.length-1];p.age=Math.random()*7;p.y=H*(.05+Math.random()*.7);p.r+=p.g*p.age}
  requestAnimationFrame(loop);
})();
