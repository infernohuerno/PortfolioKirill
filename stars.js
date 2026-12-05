(() => {
  'use strict';
  const outline = window.mascotOutline;
  const {rotation,create}=window.InfernoMascot;
  const field = document.querySelector('.star-world'), print = field.querySelector('img');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const stars = [], visible = new Set();
  let width=1,height=1,dpr=1,frame=0,last=0,clock=0,playing=!reduce.matches;
  let renderer, ready=false, heroVisible=true, held=null, gesture=null;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

  function init() {
    renderer=create(field.querySelector('canvas'),print);
    if (!renderer) return;
    ready=true;size();sync();
  }
  // Anchors keep the main composition readable. A kick detaches a star from its orbit.
  const formation=[
    [.75,.25,.16], [.23,.73,.098], [.30,.22,.079], [.79,.75,.064],
    [.38,.89,.047], [.53,.12,.044], [.10,.58,.049], [.92,.47,.048],
    [.13,.26,.037], [.63,.90,.039], [.09,.12,.034], [.56,.66,.025],
    [.91,.87,.044], [.055,.84,.026], [.44,.30,.028], [.87,.14,.03],
    [.57,.78,.028], [.95,.29,.024]
  ];
  function size() {
    const w=field.clientWidth,h=field.clientHeight;
    if(!w||!h) return;
    const sx=w/width,sy=h/height,compact=w<761, count=compact?10:formation.length;
    width=w;height=h;dpr=Math.min(devicePixelRatio||1,1.6);
    renderer?.resize(w,h,dpr);
    for(let i=0;i<count;i++) {
      const [atX,atY,k]=formation[i],r=clamp(k*Math.min(w,h)*(.98+(i===0?.12:0)),9,i===0?178:82);
      const b=stars[i]||{x:atX*w/sx,y:atY*h/sy,vx:0,vy:0,rx:Math.sin(i)*.56-.24,
        ry:i===0?-.44:Math.sin(i*1.7)*1.12,rz:Math.cos(i*2.7)*.34,pitch:0,yaw:0,roll:0,free:0,phase:i*2.4};
      b.x*=sx;b.y*=sy;b.r=r;b.ax=atX*w;b.ay=atY*h;b.depth=k*4+.02;b.matrix=rotation(b.rx,b.ry,b.rz);
      stars[i]=b;
    }
    stars.length=count;
    if(renderer)draw();
  }
  function draw() {renderer.draw([...stars].sort((a,b)=>a.depth-b.depth));}
  function step(dt) {
    clock+=dt;
    for (const b of stars) {
      if(b!==held) {
        const drift=b.r*.20+15,atX=b.ax+drift*Math.sin(clock*.55+b.phase),atY=b.ay+drift*Math.cos(clock*.67+b.phase);
        b.free=Math.max(0,b.free-dt);
        const pull=b.free>0?.06:.83, drag=Math.exp(-(b.free>0?.42:1.04)*dt);
        b.vx=(b.vx+(atX-b.x)*pull*dt)*drag;b.vy=(b.vy+(atY-b.y)*pull*dt)*drag;
        b.x+=b.vx*dt;b.y+=b.vy*dt;
      }
      const boundary=b.r*.78;
      if(b.x<boundary||b.x>width-boundary){b.x=clamp(b.x,boundary,width-boundary);b.vx*=-.79;}
      if(b.y<boundary||b.y>height-boundary){b.y=clamp(b.y,boundary,height-boundary);b.vy*=-.79;}
      const decay=Math.exp(-1.1*dt);
      b.pitch*=decay;b.yaw*=decay;b.roll*=decay;
      b.rx+=(.14*Math.cos(clock*.40+b.phase)+b.pitch)*dt;
      b.ry+=(.28*Math.cos(clock*.32+b.phase)+b.yaw)*dt;
      b.rz+=(.13*Math.sin(clock*.44+b.phase)+b.roll)*dt;
      if (b===stars[0] && b!==held && !b.free) {
        const settle=1-Math.exp(-1.3*dt);
        b.rx+=Math.sin(-.13+.20*Math.sin(clock*.44)-b.rx)*settle;
        b.ry+=Math.sin(-.23+.40*Math.sin(clock*.37)-b.ry)*settle;
        b.rz+=Math.sin(.12+.14*Math.sin(clock*.48)-b.rz)*settle;
      }
      b.matrix=rotation(b.rx,b.ry,b.rz);
    }
    for(let i=0;i<stars.length;i++)for(let j=i+1;j<stars.length;j++){
      const a=stars[i],b=stars[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
      const overlap=(a.r+b.r)*.68-d;
      if(overlap<=0)continue;
      const nx=dx/d,ny=dy/d,weight=b.r*b.r/(a.r*a.r+b.r*b.r);
      const impulse=Math.max(0,-((b.vx-a.vx)*nx+(b.vy-a.vy)*ny))*1.6;
      if(a!==held){a.x-=nx*overlap*weight;a.y-=ny*overlap*weight;a.vx-=nx*impulse*weight;a.vy-=ny*impulse*weight;}
      if(b!==held){b.x+=nx*overlap*(1-weight);b.y+=ny*overlap*(1-weight);b.vx+=nx*impulse*(1-weight);b.vy+=ny*impulse*(1-weight);}
    }
  }
  function tick(now) {
    step(last?Math.min(.04,(now-last)/1000):0);last=now;draw();frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);frame=0;last=0;
    root.dataset.motion=playing?'on':'off';
    root.classList.toggle('past-intro',!heroVisible);
    field.classList.toggle('distant',!heroVisible);
    if(ready&&visible.size&&!document.hidden&&!document.body.matches('.arcade-playing')&&playing) frame=requestAnimationFrame(tick);
    if(!frame) endGrab();
  }
  // Match the contour in screen space, including its thin edge during a turn.
  function faceDistanceSquared(b,x,y,z) {
    const m=b.matrix,r=b.r,baseX=b.x+r*m[6]*z,baseY=b.y-r*m[7]*z;
    const previous=outline.at(-1);
    let ax=baseX+r*(m[0]*previous[0]+m[3]*previous[1]);
    let ay=baseY-r*(m[1]*previous[0]+m[4]*previous[1]);
    let nearest=Infinity,inside=false;
    for(const [px,py] of outline) {
      const bx=baseX+r*(m[0]*px+m[3]*py),by=baseY-r*(m[1]*px+m[4]*py);
      if ((ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax) inside=!inside;
      const dx=bx-ax,dy=by-ay,lengthSq=dx*dx+dy*dy;
      const t=lengthSq ? clamp(((x-ax)*dx+(y-ay)*dy)/lengthSq,0,1) : 0;
      nearest=Math.min(nearest,(x-ax-t*dx)**2+(y-ay-t*dy)**2);
      ax=bx;ay=by;
    }
    return inside ? 0 : nearest;
  }
  function hit(x,y,kind) {
    let best=null,bestDistance=Infinity;
    for(const b of stars) {
      const slop=kind==='touch'?clamp(b.r*.22,18,28):clamp(b.r*.14,10,20);
      if((x-b.x)**2+(y-b.y)**2>(b.r*1.06+slop)**2) continue;
      const distance=Math.min(faceDistanceSquared(b,x,y,.15),faceDistanceSquared(b,x,y,-.15));
      if(distance>slop*slop) continue;
      if(distance<bestDistance || (distance===bestDistance && b.depth>best.depth)) {
        best=b;bestDistance=distance;
      }
    }
    return best;
  }
  function kick(b,dx,dy) {
    const angle=Math.atan2(dy,dx),force=Math.max(250,Math.min(width,height)*.72);
    b.vx=Math.cos(angle)*force;b.vy=Math.sin(angle)*force;b.yaw=4.5;b.roll=Math.cos(angle)*3.3;b.free=2.7;
    window.dispatchEvent(new CustomEvent('star-kick',{detail:{x:b.x,y:b.y}}));
  }
  function interactive(target) {
    return target.closest?.('#top,#work,.impact,#experience') && !target.closest('a,button,summary,nav,.deck-stage,.case-panel');
  }
  function starUnderPointer(e) {
    return frame && interactive(e.target) ? hit(e.clientX,e.clientY,e.pointerType) : null;
  }
  function endGrab() {
    const pointer=gesture;
    gesture=null;held=null;
    root.classList.remove('star-hover','star-grabbing');
    if(pointer?.target.hasPointerCapture(pointer.id)) pointer.target.releasePointerCapture(pointer.id);
  }
  document.addEventListener('pointerdown',e=>{
    if(held||!e.isPrimary||e.button!==0)return;
    const b=starUnderPointer(e);
    if(!b)return;
    e.preventDefault();
    held=b;
    b.vx=0;b.vy=0;b.pitch=0;b.yaw=0;b.roll=0;
    gesture={id:e.pointerId,target:e.target,startX:e.clientX,startY:e.clientY,
      offsetX:b.x-e.clientX,offsetY:b.y-e.clientY,x:e.clientX,y:e.clientY,t:performance.now(),drag:false};
    e.target.setPointerCapture(e.pointerId);
    root.classList.add('star-grabbing');
  });
  document.addEventListener('pointermove',e=>{
    if(!held) {
      if(e.pointerType!=='touch') root.classList.toggle('star-hover',!!starUnderPointer(e));
      return;
    }
    const p=gesture;
    if(e.pointerId!==p.id)return;
    if(!p.drag && Math.hypot(e.clientX-p.startX,e.clientY-p.startY)<3)return;
    const now=performance.now(),dt=Math.max(.012,(now-p.t)/1000);
    if(e.clientX!==p.x||e.clientY!==p.y){
      held.vx=.34*held.vx+.66*clamp((e.clientX-p.x)/dt,-1450,1450);
      held.vy=.34*held.vy+.66*clamp((e.clientY-p.y)/dt,-1450,1450);
      p.x=e.clientX;p.y=e.clientY;p.t=now;
    }
    p.drag=true;
    held.x=e.clientX+p.offsetX;held.y=e.clientY+p.offsetY;
  },{passive:true});
  window.addEventListener('pointerup',e=>{
    if(e.pointerId!==gesture?.id)return;
    if(!gesture.drag) kick(held,held.x-e.clientX+3,held.y-e.clientY-4);
    else {
      const decay=Math.exp(-Math.max(0,performance.now()-gesture.t-45)/125);
      held.vx*=decay;held.vy*=decay;
      held.free=3.1;held.roll=held.vx*.008;held.yaw=held.vy*.005;
      window.dispatchEvent(new CustomEvent('star-kick',{detail:{x:held.x,y:held.y}}));
    }
    endGrab();
  },{passive:true});
  const cancelPointer=e=>{if(e.pointerId===gesture?.id)endGrab();};
  window.addEventListener('blur',endGrab);
  document.addEventListener('pointercancel',cancelPointer);
  document.addEventListener('lostpointercapture',cancelPointer);
  root.addEventListener('pointerleave',()=>root.classList.remove('star-hover'));
  reduce.addEventListener('change',()=>{playing=!reduce.matches;sync();});
  const observer=new IntersectionObserver(entries=>{
    for(const e of entries){if(e.isIntersecting)visible.add(e.target);else visible.delete(e.target);if(e.target.id==='top')heroVisible=e.isIntersecting;}
    sync();
  });
  document.querySelectorAll('#top,#work,.impact,#experience').forEach(el=>observer.observe(el));
  new ResizeObserver(size).observe(field);
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',sync);
  if(print.complete&&print.naturalWidth)init();else print.addEventListener('load',init,{once:true});
})();
