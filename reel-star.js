(() => {
  'use strict';
  const stage = document.querySelector('.motion-stage');
  if (!stage || !window.InfernoMascot) return;

  const mascot = stage.querySelector('.reel-mascot');
  const poster = mascot.querySelector('img');
  const canvas = mascot.querySelector('canvas');
  const { create, rotation } = window.InfernoMascot;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  function smooth(min, max, value) {
    const amount = clamp((value - min) / (max - min), 0, 1);
    return amount * amount * (3 - 2 * amount);
  }

  const texture = document.createElement('canvas');
  texture.width = texture.height = 256;
  const ink = texture.getContext('2d');
  if (!ink) return;
  const faceShape=new Path2D('M110 554 Q314 476 401 459 Q454 448 477 402 L595 222 L624 399 Q634 434 676 449 L877 516 L643 552 Q622 557 635 580 Q683 691 750 785 Q659 766 570 720 Q521 692 493 695 Q435 701 260 786 L353 628 Q368 604 346 597 Z');
  const main={x:0,y:0,r:1,depth:.85,texture,textureDirty:true};
  const fragments=Array.from({length:23},(_,i)=>({
    azimuth:i*2.399963,
    range:.32+.17*((i*17%29)/28),
    scale:.016+.036*((i*13%29)/28),
    turn:i*1.87,
    lane:i%3-1,
    x:0,y:0,r:1,depth:0
  }));
  let renderer;
  let width = 1;
  let height = 1;
  let edge = 1;
  let frame = 0;
  let last = 0;
  let clock = 0;
  let spread = 0;
  let nextBurst = 0;
  let cheerEnd = 0;
  let expanded = false;
  let visible = false;
  let lastPaint = '';
  const pointer = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };

  function line(path,color='#15120c',width=10) {
    ink.strokeStyle=color;
    ink.lineWidth=width;
    ink.stroke(new Path2D(path));
  }
  function oval(x,y,rx,ry,color) {
    ink.beginPath();
    ink.ellipse(x,y,rx,ry,0,0,tau);
    ink.fillStyle=color;
    ink.fill();
  }
  function paintFace(mood,blink,nextX,nextY) {
    const x=Math.round(nextX*12),y=Math.round(nextY*10),closure=Math.round(blink*10)/10;
    const key=[mood,closure,x,y].join('/');
    if (key===lastPaint) return;
    lastPaint=key;
    const ratio=texture.width/1000;
    ink.setTransform(ratio,0,0,ratio,0,0);
    ink.lineCap=ink.lineJoin='round';
    ink.fillStyle='#fff6df';
    ink.fillRect(0,0,1000,1000);
    const pearl=ink.createLinearGradient(320,250,678,805);
    pearl.addColorStop(0,'#fffbd1');
    pearl.addColorStop(.52,'#ffef7d');
    pearl.addColorStop(1,'#f8bc49');
    ink.fillStyle=pearl;
    ink.fill(faceShape);
    ink.strokeStyle='#21190e';
    ink.lineWidth=10;
    ink.stroke(faceShape);

    ink.save();
    ink.translate(x,y);
    oval(415,574,24,10,'#eda05a55');
    oval(600,569,25,10,'#eda05a55');
    if (mood==='surprise') {
      for(const left of [449,571]) {
        oval(left,528,20,31,'#fffbe5');
        oval(left+4,531,13,23,'#1a140d');
        oval(left,519,4,6,'#fffbe5');
        line(`M${left-18} 492 Q${left} 479 ${left+16} 490`,'#21160e',8);
      }
      oval(512,613,43,39,'#20150f');
      oval(513,626,26,16,'#f399ad');
    } else {
      for (const [index,cx] of [448,568].entries()) {
        const shut=mood==='wink' && index===0 ? 1 : closure;
        const direction=index===0 ? 12 : -8;
        if (shut>.7) line(`M${cx-17} 535 Q${cx} 520 ${cx+18} 533`,'#17120b',10);
        else line(`M${cx+direction} ${527-29*(1-shut)} Q${cx} 522 ${cx} ${527+26*(1-shut)}`,'#17120b',10);
      }
      const tongue=new Path2D('M478 632 Q506 640 525 631 L520 687 Q518 722 498 725 Q470 729 471 686 Z');
      const pink=ink.createLinearGradient(469,635,526,722);
      pink.addColorStop(0,'#f8a1b9');
      pink.addColorStop(1,'#ffd0dc');
      ink.fillStyle=pink;
      ink.fill(tongue);
      line('M497 658 Q491 680 495 701','#e6759c',8);
      line('M422 613 Q487 669 588 622');
      line('M436 592 Q419 612 400 625 M580 607 Q588 627 604 637');
    }
    ink.restore();
    main.textureDirty=true;
  }

  function draw() {
    if (!renderer) return;
    const time = reduced.matches ? 0 : clock;
    const awaiting = wantsToScatter() && clock < nextBurst;
    const justGathered = !awaiting && spread < .4 && clock < cheerEnd;
    const mood = awaiting ? 'surprise' : justGathered || time % 8.7 > 8.25 ? 'wink' : 'smile';
    const blink = 1 - smooth(.025, .14, Math.abs(time % 4.3 - 1.9));
    const models = [];
    const fraction = 1 - smooth(.04, .72, spread);
    main.x = width * .5 + look.x * edge * .035;
    main.y = height * .52 + (Math.sin(time * 2) * .035 + look.y * .03) * edge;
    main.r = edge * .335 * fraction * (awaiting ? 1.10 : 1);
    main.matrix = rotation(
      -.12 + .14 * Math.sin(time * 1.5) + look.y * .2,
      -.29 + Math.sin(time * 1.03) * .28 + look.x * .27 + spread * 1.6,
      -.10 + Math.cos(time * 1.37) * .11 + spread * .52
    );
    if (main.r > .8) {
      paintFace(mood, blink, look.x, look.y);
      models.push(main);
    }

    if (spread > .035) {
      const travel = smooth(.05, 1, spread);
      for (const star of fragments) {
        const angle = star.azimuth + time * (.48 + star.lane * .09);
        const distance = edge * star.range * (.20 + .80 * travel);
        const wobble = Math.sin(time * 2.5 + star.turn);
        star.x = main.x + Math.cos(angle) * distance * (width / edge);
        star.y = main.y + Math.sin(angle) * distance * .87 + wobble * edge * .02 * travel;
        star.depth = .38 + Math.sin(angle + star.turn) * .22 + star.lane * .06;
        star.r = edge * star.scale * smooth(.035, .48, spread) * (1 + wobble * .13);
        star.matrix = rotation(time * .74 + star.turn, time * .92 + star.azimuth, angle);
        if (star.r > .7) models.push(star);
      }
    }
    renderer.draw(models.sort((a, b) => a.depth - b.depth));

    const phase = awaiting ? 'anticipate' : wantsToScatter() && spread > .89 ? 'scattered'
      : wantsToScatter() ? 'scatter' : spread > .09 ? 'gather' : 'idle';
    if (mascot.dataset.phase !== phase) mascot.dataset.phase = phase;
  }

  function wantsToScatter() {
    return expanded;
  }

  function tick(now) {
    frame = 0;
    const elapsed = last ? Math.min(.04, (now - last) / 1000) : 0;
    last = now;
    clock += elapsed;
    const scattering = wantsToScatter() && clock >= nextBurst;
    if (scattering) cheerEnd = clock + 1.1;
    spread += (Number(scattering) - spread) * (1 - Math.exp(-elapsed * (scattering ? 7 : 8)));
    const response = 1 - Math.exp(-elapsed * 13);
    look.x += (pointer.x - look.x) * response;
    look.y += (pointer.y - look.y) * response;
    draw();
    schedule();
  }

  function schedule() {
    if (renderer && visible && !reduced.matches && !document.hidden &&
        !document.body.classList.contains('arcade-playing') && !frame) frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = last = 0;
    if (reduced.matches || !visible) {
      spread = Number(expanded);
      nextBurst = 0;
      pointer.x = pointer.y = look.x = look.y = 0;
      draw();
    }
    schedule();
  }

  function point(event) {
    if (event.pointerType === 'touch') return;
    const rect = stage.getBoundingClientRect();
    pointer.x = clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1);
    pointer.y = clamp((event.clientY - rect.top) / rect.height * 2 - 1, -1, 1);
  }

  function resize() {
    width = mascot.clientWidth;
    height = mascot.clientHeight;
    edge = Math.min(width, height);
    if (!edge) return;
    renderer.resize(width, height, Math.min(devicePixelRatio || 1, 1.8));
    draw();
  }

  function updateStage() {
    const next = stage.classList.contains('has-clip');
    if (next === expanded) return;
    expanded = next;
    if (expanded) nextBurst = clock + .11;
    if (reduced.matches) sync();
    else schedule();
  }

  function start() {
    renderer = create(canvas, poster);
    if (!renderer) return;
    updateStage();
    resize();
    mascot.classList.add('is-ready');

    stage.addEventListener('pointermove', point, { passive: true });
    stage.addEventListener('pointerleave', () => {
      pointer.x = pointer.y = 0;
    });
    new MutationObserver(updateStage).observe(stage, { attributes: true, attributeFilter: ['class'] });
    new ResizeObserver(resize).observe(mascot);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(mascot);
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);
  }

  if (poster.complete && poster.naturalWidth) start();
  else poster.addEventListener('load', start, { once: true });
})();
