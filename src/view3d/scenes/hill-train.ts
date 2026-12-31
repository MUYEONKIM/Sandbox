import { Group, Mesh, Vector2, Vector3 as V } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { clamp, ease, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const horses = [0, 1, 2, 3, 4, 5].map(i => 'horse' + i);
const art = pictures('hill', [...['far', 'night', 'window', 'curtain', 'lamp', 'stop', 'pole', 'salt', 'gas', 'cord', 'steam', 'signal',
  'panel', 'damask', 'table', 'velvet', 'ground', 'ceiling'].map(n => 'train-' + n), ...horses]);
export const load = art.load;

const loop = 90, low = -1.35;

/** 멈춘 기차의 창가 자리. 앉아 있는 동안 옛날처럼 달린다: 소금 평원, 하늘을 비추는 물, 간이역, 별밤 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'sunset', 120), { scene, camera } = kit, { u } = place, rand = seed(29);
  u.thick.value = .7;
  const day = u.haze.value.clone(), dusk = u.tone.value.clone();
  u.amb.value.set(.47, .42, .46);
  u.sun.value.set(.34, .27, .26);
  if (place.night) { u.amb.value.set(.33, .27, .4); u.sun.value.set(.16, .18, .34); }
  u.sunDir.value.set(.35, .5, .75).normalize();
  u.lampAt.value.set(-.6, 1.25, .5);
  u.fall.value = .7;
  const sky = place.dome('train-far', { arc: 2.15, other: 'train-night' });
  sky.stars.value = 0;
  const image = art.image('train-far'), wet = { value: 0 }, black = { value: 0 }, sway = { value: 0 };
  // 젖은 땅은 먼 겹의 하늘을 거꾸로 비춘다. 마른 땅에는 우리 기차의 그림자가 함께 달린다
  const land = place.ground('train-ground', 9, 34, 88, `
    vec3 e=normalize(w-cameraPosition);float a=atan(e.x,-e.z),h=-e.y/length(e.xz);
    h+=(noise(vec2(w.x+slide.x,w.z)*vec2(.8,2.6)+time*.5)-.5)*.05;
    vec2 q=vec2(.5+a*span.x,.5+h*span.y);
    vec3 m=mix(texture2D(mirror,q).rgb,texture2D(stars,q).rgb,black);
    float crust=smoothstep(.74,.9,dot(k,vec3(.33)));
    k=mix(k*mix(vec3(1.06,1.,1.02),vec3(.34,.33,.62),black),m*(.86+.14*noise(w.xz*3.)),wet*(1.-crust*.5));
    float z=-w.z,x=w.x,gap=mod(x+3.,13.);
    float body=step(5.6,z)*step(z,9.2)*step(.35,gap);
    float pane=step(6.7,z)*step(z,8.2)*step(mod(gap-.35,1.8),1.15);
    float puff=smoothstep(.42,.6,noise(vec2(x*.33+time*3.4,z*.6))*smoothstep(8.6,9.8,z)*smoothstep(13.6,11.,z)*1.2*smoothstep(26.,4.,x));
    k*=1.-max(body*(1.-pane*.75),puff*.8)*.4*(1.-black)*(1.-wet*.55);`,
    { wet, black, mirror: { value: place.texture('train-far') }, stars: { value: place.texture('train-night') }, span: { value: new Vector2(1 / 2.15, image.width / image.height / 2.15) }, sway });
  land.mesh.position.y = low;

  // 객차
  const car = new Group(), wood = new Solid(), wide = 1.42, sill = .78, head = 2.2, frame = new V(0, 0, 0);
  scene.add(car);
  const wall = (name: string, x0: number, x1: number, y0: number, y1: number, s: number, t: number, tint = 1, z = 0) =>
    wood.quad(name, [frame.clone().set(x0, y0, z), frame.clone().set(x1, y0, z), frame.clone().set(x1, y1, z), frame.clone().set(x0, y1, z)], [0, 0, s, t], tint, tint * .85);
  for (const s of [-1, 1]) {
    const edge = s * (wide + 1.24);
    wall('train-damask', s * wide, edge, sill, head + .1, 1.3, 1.5);
    wood.box('train-table', edge, 1.5, .03, .1, 1.7, .1, { scale: .8 });
    // 창 양끝에서 벽지를 좌석 뒤로 꺾어 천장과 바닥까지 잇는다.
    wood.quad('train-damask', [new V(edge, 0, 0), new V(edge, 0, 3.5), new V(edge, 3.5, 3.5), new V(edge, 3.5, 0)], [0, 0, 3.5, 3.5], .96, .7);
    wood.box('train-table', edge, 1.5, 1.85, .1, 3.1, .1, { scale: .8 });
  }
  for (let i = -3; i <= 3; i++) wall('train-panel', i * .92 - .46, i * .92 + .46, -.05, sill - .02, 1, 1, .95, .01);
  for (let i = -2; i <= 2; i++) wall('train-panel', i * 1.2 - .6, i * 1.2 + .6, head, head + .42, 1, .32, 1.1, .015);
  wood.box('train-table', 0, sill - .03, .1, 7, .09, .26, { scale: .6, turn: false, tint: 1.1, bevel: .03 });
  wood.box('train-table', 0, head + .44, .06, 7, .1, .16, { scale: .6, tint: 1.2 });
  // 둥근 천장과 바닥
  for (let i = 0; i < 6; i++) {
    const p = (k: number, x: number) => new V(x, head + .48 + Math.sin(k / 6 * Math.PI / 2) * .75, (1 - Math.cos(k / 6 * Math.PI / 2)) * 2.6);
    wood.quad('train-ceiling', [p(i, -3.6), p(i, 3.6), p(i + 1, 3.6), p(i + 1, -3.6)], [0, i * .3, 6, i * .3 + .3], .82 + i * .02);
  }
  wood.quad('train-table', [new V(-3.6, 0, 3.4), new V(3.6, 0, 3.4), new V(3.6, 0, 0), new V(-3.6, 0, 0)], [0, 0, 4, 2], .5);
  // 마주 보는 의자 둘
  for (const s of [-1, 1]) {
    wood.at.makeRotationZ(s * -.09).setPosition(s * 1.78, 0, .78);
    wood.box('train-velvet', 0, 1.18, 0, .2, 1.16, 1.32, { scale: 1.15, bevel: .07, tint: 1.2 });
    wood.box('train-table', s * .06, 1.2, 0, .16, 1.32, 1.46, { scale: .9, tint: 1.1 });
    wood.tube('train-table', Array.from({ length: 11 }, (_, i) => new V(-s * .02, 1.78 + Math.sin(i / 10 * Math.PI) * .13, .72 - i * .144)), .055, { sides: 6, tint: 1.55 });
    wood.box('train-velvet', -s * .46, .52, 0, .78, .2, 1.3, { scale: 1.1, bevel: .07, tint: 1.15 });
    wood.box('train-table', -s * .46, .25, 0, .72, .4, 1.24, { scale: .9 });
    wood.at.identity();
  }
  // 창가의 작은 탁자
  const table = new Solid();
  table.box('train-table', 0, 0, 0, .98, .055, .66, { scale: 1, tint: 1.25, bevel: .022, shift: 0 });
  table.box('train-table', 0, -.075, 0, .86, .1, .55, { scale: 1, tint: .95 });
  table.beam('train-table', new V(0, -.1, .1), new V(0, -.7, -.3), .07, .07);
  const plain = { outside: false }, desk = new Group();
  car.add(wood.group(place), desk);
  desk.add(table.group(place));
  const put = (name: string, h: number, x: number, y: number, z: number, into: Group = car, o = {}) => {
    const i = art.image(name), c = place.card(name, h * i.width / i.height, h, { ...plain, ...o });
    c.position.set(x, y, z);
    into.add(c);
    return c;
  };
  const lamp = put('train-lamp', .54, -.2, .025, -.06, desk, { ember: 1 });
  const shine = place.glow(0xffa94f, .95, new V(-.2, .43, 0), desk);
  put('train-gas', .5, -1.72, 1.35, .06, car, { ember: 1 });
  const gas = place.glow(0xffa94f, .7, new V(-1.66, 1.72, .12), car);
  const window = put('train-window', head - sill + .5, 0, sill - .24, .05);
  window.scale.x = wide * 2 + .5;
  const curtains = [1, -1].map(s => {
    const c = put('train-curtain', 1.78, -s * 1.13, .74, .2, car, { sway: -.004 });
    c.scale.x = s * .92;
    return c;
  });

  // 끌어내리는 창
  const sash = new Group(), pane = new Solid(), top = head - .16, tallPane = top - sill - .06, across = wide + .02;
  car.add(sash);
  pane.box('train-table', 0, 0, 0, across * 2, .11, .07, { scale: .8, tint: .95, bevel: .025 });
  pane.box('train-table', 0, -tallPane + .05, 0, across * 2, .1, .06, { scale: .8, tint: .88 });
  pane.box('train-table', 0, -tallPane / 2, 0, .045, tallPane, .045, { scale: .8, tint: .8 });
  for (const s of [-1, 1]) pane.box('train-table', s * (across - .03), -tallPane / 2, 0, .07, tallPane, .06, { scale: .8, tint: 1.1 });
  for (const s of [-1, 1]) pane.box('train-table', s * .3, -.005, .05, .17, .045, .05, { scale: 1.6, tint: 1.35 });
  sash.add(pane.group(place));
  const grip = place.handle(2.6, .42, .4);
  sash.add(grip);
  const bar = (sash.children[0] as Group).children as Mesh[];

  // 기적을 울리는 줄
  const rope = new Group(), cord = put('train-cord', .92, 0, -.92, 0, rope);
  car.add(rope);
  const tug = place.handle(.46, 1.05, .3);
  tug.position.y = -.55;
  rope.add(tug);

  // 창밖을 지나가는 것
  const passing: { c: Mesh; span: number }[] = [];
  const pass = (name: string, h: number, x: number, z: number, span: number) => { const c = place.stand(name, h, new V(x, low - .06, z)); passing.push({ c, span }); return c; };
  for (let i = 0; i < 5; i++) pass('train-pole', 7.2, i * 21 - 52, -15.5, 105);
  for (let i = 0; i < 7; i++) pass('train-salt', 1 + rand() * 1.2, i * 17 - 60 + rand() * 8, -13 - rand() * 16, 119);
  pass('train-signal', 5.2, 40, -7.4, 210);
  const track = new Solid();
  for (let i = 0; i < 54; i++) track.box('train-table', (i - 27) * .85, low + .04, -3.6, .3, .1, 2.3, { scale: .5, tint: .62, bevel: .02 });
  const ties = track.group(place, { 'train-table': { outside: true } });
  const rails = new Solid();
  for (const z of [-2.95, -4.25]) rails.box('train-table', 0, low + .16, z, 60, .11, .09, { scale: .4, tint: 1.5, bevel: .02 });
  scene.add(ties, rails.group(place, { 'train-table': { outside: true } }));
  const stop = place.stand('train-stop', 5.4, new V(70, low - .1, -7.6), { ember: 1 });
  const lit = place.glow(0xffa44b, 3.2, new V(0, 0, .3));
  const steam = Array.from({ length: 5 }, (_, i) => {
    const c = place.stand('train-steam', 1.7 + i * .35, new V(i * 9 - 18, 2.3 + (i % 3) * .5, -5.5 - i), { middle: true, blend: true });
    c.material.uniforms.alpha.value = .55;
    return c;
  });
  const streaks = place.motes(110, new V(26, 5, 12), { at: new V(0, .9, -8), color: 0xfff3f6, alpha: .7, size: .05, sway: .25 });

  // 기적을 들은 말 떼
  const herd = Array.from({ length: 7 }, (_, i) => {
    const h = 2.15 + rand() * .4, z = -9.5 - i * 1.25 - rand(), run = place.stand('horse0', h, new V(-60, low, z)), ghost = place.stand('horse0', h, new V(-60, low, z));
    ghost.scale.y *= -1;
    ghost.position.z += .05;
    const tint = [[1, 1, 1], [.72, .62, .66], [1.5, 1.42, 1.4], [.85, .8, .85]][i % 4];
    run.material.uniforms.tint.value.fromArray(tint);
    ghost.material.uniforms.tint.value.fromArray(tint.map(k => k * .8));
    run.visible = ghost.visible = false;
    return { run, ghost, x: -30 - rand() * 13, beat: rand() * 6, speed: 1 + rand() * .22 };
  });
  const spray = place.motes(80, new V(24, 1, 9), { at: new V(0, low + .4, -13), color: 0xffffff, alpha: 0, size: .09, sway: .5, speed: new V(-3, .7, 0) });

  let open = 0, goal = 0, pulled = 0, held = 0, run = 0, gallop = 0, time = 0, went = 0, click = 0, stopAt = 70, blow = 0;
  place.grab(grip, {
    down() { place.note(170, { to: 120, long: .08, gain: .06, wave: 'square' }); },
    move(_dx, dy) { goal = clamp(goal + dy * 2.1); },
    up(tapped) { if (tapped) goal = goal > .5 ? 0 : 1; else if (goal > .85) goal = 1; else if (goal < .15) goal = 0; },
  });
  const whistle = () => {
    kit.acted?.();
    if (blow > 0) return;
    blow = 2.4;
    for (const [f, d, l] of [[311, 0, .55], [311, .75, 1.5]]) for (const k of [1, 1.26, 1.5]) place.note(f * k, { to: f * k * .985, long: l, gain: .045, wave: 'sawtooth', delay: d, rise: .06 });
    if (gallop <= 0) { gallop = 16; run = 0; }
  };
  place.grab(tug, { down() { held = 1; whistle(); }, up() { held = 0; } });
  const rumble = place.noise('lowpass', 130, .8), air = place.noise('bandpass', 800, .5), hiss = place.noise('highpass', 1900), hoof = place.noise('bandpass', 210, 2);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { set(v: number, o = 0) { time = v * loop; goal = open = o; stopAt = v > .5 && v < .62 ? 0 : 70; }, whistle, gallop(v: number) { gallop = 16 - v; run = v; } } });
  // 뒷산에서 할 일은 창문을 여는 것이다. 조금만 내려도 끝까지 열리고 그대로 있다
  const edge = new V();
  let opened = false;
  if (!kit.acted) { grip.scale.y = tallPane * 1.1; grip.position.y = -tallPane * .45; }
  // 스스로 줄을 당긴다: 줄이 먼저 내려오고 기적이 운다
  let self = -1;
  const mark = new V();
  return {
    guide: {
      how: '줄을 아래로 당기세요',
      verb: '기적 줄 당기기',
      spot: () => held ? null : tug.getWorldPosition(mark),
      act() { place.touch(); held = 1; self = 0; },
    },
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value;
      time = (time + dt) % loop;
      if (self >= 0) {
        const before = self;
        self += dt;
        if (before < .4 && self >= .4) whistle();
        if (self > 1.2) { self = -1; held = 0; }
      }
      const p = time / loop;
      const water = smooth(.2, .28, p) * (1 - smooth(.92, .99, p)), dark = smooth(.62, .74, p) * (1 - smooth(.88, .99, p));
      const near = smooth(.47, .52, p) * (1 - smooth(.6, .66, p)), speed = (13 - 8.2 * near) * kit.motion;
      wet.value = water;
      black.value = dark;
      sky.mixed.value = sky.plain.value = dark;
      sky.turn.value += dt * .0016;
      u.haze.value.copy(day).lerp(frame.set(.17, .13, .38), dark);
      u.tone.value.copy(dusk).lerp(frame.set(.36, .36, .72), dark);
      if (!place.night) { u.sun.value.set(.34, .27, .26).multiplyScalar(1 - dark * .8); u.amb.value.set(.47, .42, .46).multiplyScalar(1 - dark * .42); }

      went += speed * dt;
      land.slide.x = went;
      ties.position.x = -(went % .85);
      for (const { c, span } of passing) { c.position.x -= speed * dt; if (c.position.x < -span / 2) c.position.x += span; }
      if (p > .49 && p < .5) stopAt = 32;
      stopAt -= speed * dt;
      stop.visible = lit.visible = stopAt > -40 && stopAt < 40;
      stop.position.x = stopAt;
      lit.position.set(stopAt - 2.1, low + 3.6, -7.3);
      lit.power.value = .5 + .3 * dark;
      blow = Math.max(0, blow - dt);
      for (const [i, c] of steam.entries()) {
        c.position.x -= speed * (.5 + i * .05) * dt;
        c.position.y += dt * .05;
        if (c.position.x < -24) { c.position.x = 22 + rand() * 9; c.position.y = 2.1 + rand() * 1.1; }
        c.material.uniforms.alpha.value = clamp((.4 + (blow > 0 ? .5 : 0)) * smooth(24, 14, Math.abs(c.position.x)));
      }
      streaks.speed.x = -speed * .8;

      // 창
      const was = open;
      if (!kit.acted && !opened && !place.holding && goal > .2) goal = 1;
      open = ease(open, goal, goal === 1 && !place.holding ? 4 : 9, dt);
      if (!kit.acted && open > .96 && !place.holding) { opened = true; grip.visible = false; }
      sash.position.set(0, top - open * (tallPane - .1), -.03);
      const idle = goal < .02 && !place.holding ? .2 + .2 * Math.sin(t * 2.4) : 0;
      for (const m of bar) (m.material as ReturnType<typeof place.skin>).uniforms.lit.value = 1 + idle;
      const breeze = open * (speed / 13);
      curtains.forEach((c, i) => { c.material.uniforms.sway.value = -(.006 + breeze * .085 * (i ? .85 : 1)); });
      const flick = 1 + breeze * .16 * Math.sin(t * 17) * Math.sin(t * 7.1);
      shine.power.value = .62 * flick;
      gas.power.value = .5 * flick;
      u.lamp.value.set(.82, .56, .34).multiplyScalar(flick * (1 + dark * .5));
      lamp.material.uniforms.lit.value = .95 + .1 * dark;

      // 줄
      pulled = ease(pulled, held, 12, dt);
      const tall = camera.aspect < .85;
      rope.position.set(tall ? .47 : .98, head + .5 - pulled * .16, tall ? .3 : .42);
      rope.rotation.z = Math.sin(t * 2.1) * (.035 + breeze * .05);
      cord.material.uniforms.rim.value = blow > 0 ? 0 : .25 + .3 * Math.sin(t * 2.4 + 1.5);
      desk.position.set(tall ? -.2 : -.62, .8, .5);
      u.lampAt.value.set(desk.position.x - .2, 1.2, .5);

      // 말 떼는 기차와 나란히 달리다 앞질러 간다
      gallop = Math.max(0, gallop - dt);
      if (gallop > 0) run += dt;
      const gone = smooth(0, 2, gallop) * smooth(0, 1.2, run);
      for (const o of herd) {
        const x = o.x + run * 4.1 * o.speed + Math.sin(run * .8 + o.beat) * 1.2, on = gallop > 0 && Math.abs(x) < 40;
        o.run.visible = on;
        o.ghost.visible = on && water > .3;
        o.beat += dt * 11 * o.speed;
        const map = place.texture(horses[Math.floor(o.beat) % 6]);
        o.run.material.uniforms.map.value = o.ghost.material.uniforms.map.value = map;
        const hop = Math.abs(Math.sin(o.beat * Math.PI / 6)) * .16;
        o.run.position.set(x, low + hop, o.run.position.z);
        o.ghost.position.set(x, low - hop + .04, o.ghost.position.z);
        o.ghost.material.uniforms.alpha.value = .55 * water;
      }
      spray.uniforms.alpha.value = gone * .75;

      const jolt = (Math.sin(went * 1.9) * .004 + Math.sin(went * 5.3) * .0016) * kit.motion;
      camera.position.set(tall ? .04 : .2, 1.46 + jolt, tall ? 1.72 : 1.72);
      car.rotation.z = Math.sin(t * .8) * .004 * kit.motion;
      place.look([-1.05, 1.05], [-.44, .44], 64, 48, kit.acted ? -.12 : tall ? 0 : .1, kit.acted ? .09 : -.05, jolt * .6);

      rumble(.1 + open * .1, 110 + speed * 5 + open * 60);
      air(open * .045 * (speed / 13), 620 + 160 * Math.sin(t * .9));
      hiss(blow > 0 ? .02 : clamp(Math.abs(open - was) * 1.2, 0, .02));
      hoof(gone * .05 * (.4 + .6 * Math.max(0, Math.sin(t * 19))), 190);
      click += speed * dt;
      if (click > 11) { click = 0; for (const d of [0, .13]) place.note(118, { to: 62, long: .07, gain: .05 + open * .06, wave: 'square', delay: d }); }
    },
    task: {
      how: '창틀을 아래로 끌어 창문을 여세요', verb: '창문 열기', kind: 'drag', to: [0, .26],
      spot: () => goal === 1 && !place.holding ? null : sash.localToWorld(edge.set(0, -tallPane * .32, 0)),
      act() { place.touch(); place.face(); goal = 1; place.note(170, { to: 120, long: .08, gain: .06, wave: 'square' }); },
      far: () => opened ? 1 : open * .95,
    } satisfies Task,
    dispose: place.dispose,
  };
}
