import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, PlaneGeometry, Points, ShaderMaterial, Vector3 as V, type IUniform } from 'three';
import { tall } from '../kit/clear';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { around, clamp, ease, glsl, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'frame', 'rock', 'tree', 'rust', 'lava', 'stone', 'base'].map(n => 'volcano-' + n), 'cape-brass', 'ice-lantern', 'cliff-rope', 'wind-beam']);
export const load = art.load;

const front = -2, sill = .66, head = 3.02, half = 1.3, slats = 5, crater = .17;

/** 화산 전망대. 손잡이를 밀면 쇠 덧문이 한꺼번에 돌아 열리고 용암이 흐르는 골짜기가 드러난다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'sunset', 130), { scene, camera } = kit, { u } = place, rand = seed(41);
  const day = place.phase === 'evening' ? 0 : 1;
  u.sun.value.set(.1, .07, .08);
  u.sunDir.value.set(0, .8, .6).normalize();
  u.lampAt.value.set(0, 2, front - .5);
  u.fall.value = .1;
  u.thick.value = .5;
  u.haze.value.set(.46, .2, .24).multiplyScalar(day ? 1 : .6);
  if (!day) u.tone.value.set(.62, .56, .74);
  const sky = place.dome('volcano-far', { arc: 1.9 });
  sky.turn.value = crater - .386;

  // 골짜기: 바위산과 붉은 나무, 용암 폭포와 강
  const flow = (w: number, h: number, at: V, speed: number, river = false, turn = 0) => {
    const m = new Mesh(new PlaneGeometry(w, h, 1, river ? 1 : 4), new ShaderMaterial({
      uniforms: { ...u, map: { value: place.texture('volcano-lava') }, speed: { value: speed }, size: { value: new V(w, h, turn * 9) } }, side: DoubleSide,
      defines: river ? { RIVER: 1 } : {},
      vertexShader: 'varying vec2 v;varying float d;void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}',
      fragmentShader: `${glsl}uniform sampler2D map;uniform vec3 size,haze;uniform float speed;varying vec2 v;varying float d;
        void main(){
          vec2 q=v*size.xy;float run=time*speed;
          #ifdef RIVER
            float bend=(noise(vec2(q.y*.16,size.z))-.5)*size.x*.55,x=q.x-size.x*.5-bend,wide=size.x*(.17+.1*noise(vec2(q.y*.5,3.)));
            if(abs(x)>wide+noise(q*2.2)*.35)discard;
            vec3 k=texture2D(map,vec2(x*.3+.5,(q.y+run)*.13)).rgb*1.05;
            float crust=smoothstep(.5,.62,noise(vec2(x*.8,(q.y+run)*.55))*.7+noise(vec2(x*2.4,(q.y+run)*1.7))*.3);
            k=mix(k,vec3(.2,.1,.13),crust*.85);
            k=mix(k,vec3(.24,.1,.12),smoothstep(-.1,.3,abs(x)-wide));
          #else
            float e=min(v.x,1.-v.x)*size.x;if(e<noise(vec2(q.y*2.2+run*2.4,step(.5,v.x)*9.))*.36*(1.-.6*v.y))discard;
            if((1.-v.y)*size.y<pow(abs(v.x-.5)*2.,2.)*.8+noise(vec2(q.x*3.,run*.6))*.35)discard;
            vec3 k=texture2D(map,vec2(q.x*.42+size.z,(q.y+run)*.17)).rgb;
            k*=.92+.35*noise(vec2(q.x*1.6,(q.y+run)*.8));k+=vec3(.5,.24,.05)*smoothstep(.16,0.,v.y);
          #endif
          k=mix(k,haze,.28*(1.-exp(-d/80.)));gl_FragColor=vec4(k,1.);}`,
    }));
    m.position.copy(at);
    if (river) m.rotation.set(-Math.PI / 2, 0, turn);
    scene.add(m);
    return m;
  };
  const base = -5.4;
  const land = place.ground('volcano-stone', 15, 26, 62, 'k=mix(k*.62,vec3(.62,.2,.09),.5*smoothstep(.58,.8,noise(w.xz*.32)*.6+noise(w.xz*1.3)*.4));');
  land.mesh.position.y = base - .02;
  flow(9, 34, new V(1.5, base + .02, -22), 1.1, true, .06);
  flow(8, 26, new V(-9, base + .01, -30), .9, true, .55);
  // 바위 앞면의 갈라진 틈에서 시작해 비탈을 따라 흐르도록 윗줄부터 자리를 잡는다.
  const falls = ([[6.1, -20.46, .92, 8.9, -3.6], [-1.3, -21.64, .8, 7.3, 3], [-10.86, -26.56, .86, 8.1, 3.4]] as const).map(([x, z, w, h, drift], i) => {
    const m = flow(w, h, new V(x, base + h / 2, z), 3 + i * .3);
    const points = m.geometry.getAttribute('position');
    for (const [row, offset] of [0, .08, .4, .65, 1].entries()) {
      const width = row === 0 ? .18 : w * .5;
      points.setX(row * 2, drift * offset - width);
      points.setX(row * 2 + 1, drift * offset + width);
    }
    const heat = [place.glow(0xff6a1e, 5.2, new V(x + drift, base + .7, z + .5), scene, .5), place.glow(0xff7a28, 3.6, new V(x + drift * .4, base + h * .55, z + .4), scene, 1.7)];
    heat[0].power.value = .8; heat[1].power.value = .34;
    return { m, heat, x, z, h };
  });
  for (const [x, z, h, flip] of [[5.6, -20.6, 11.4, 0], [-.9, -21.8, 9.4, 1], [-10.4, -26.7, 10.4, 1], [-4.4, -27.5, 8.4, 0], [14.8, -28.6, 12.4, 0], [8.4, -29.4, 11, 1], [-17, -20, 10, 0], [21, -21, 11, 1], [-5.8, -11.5, 4.4, 1], [6.9, -11, 5, 0]] as const)
    place.stand('volcano-rock', h, new V(x, base - .3, z)).scale.x *= flip ? -1 : 1;
  for (const [x, z, h, flip] of [[-3.6, -8.6, 5.3, 1], [4.1, -8, 4.9, 0], [-9.6, -14, 6, 0], [11, -15, 6, 1]] as const)
    place.stand('volcano-tree', h, new V(x, base - .2, z), { sway: .05 }).scale.x *= flip ? -1 : 1;
  const ember = place.motes(150, new V(24, 13, 20), { at: new V(0, .5, -13), color: 0xffa24a, alpha: .95, size: .085, sway: .7, speed: new V(.35, 1.1, 0), add: true });
  const steam = place.motes(26, new V(22, 5, 14), { at: new V(1, base + 2, -20), color: 0xc98a94, alpha: .1, size: 2.4, sway: .6, speed: new V(.2, .35, 0) });

  // 먼 분화구의 불기둥
  const N = 170, birth: number[] = [], shot: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = rand() * Math.PI * 2, s = rand();
    birth.push(rand() * 3.4, 0, 0);
    shot.push(Math.cos(a) * s * 2.5, 6.2 + rand() * 4.4, rand());
  }
  const spray = new BufferGeometry();
  spray.setAttribute('position', new Float32BufferAttribute(birth, 3));
  spray.setAttribute('shot', new Float32BufferAttribute(shot, 3));
  const burst: Record<string, IUniform> = { age: { value: 99 }, tall };
  const fountain = new Points(spray, new ShaderMaterial({
    uniforms: burst, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute vec3 shot;uniform float age,tall;varying float k;
      void main(){float t=age-position.x;k=t<0.||t>3.?0.:1.-t/3.;vec4 q=modelViewMatrix*vec4(shot.x*t,shot.y*t-2.5*t*t,0.,1.);
        gl_Position=projectionMatrix*q;gl_PointSize=k<=0.?0.:clamp((.42+.5*shot.z)*projectionMatrix[1][1]*tall*.5/-q.z,1.5,tall*.05);}`,
    fragmentShader: 'varying float k;void main(){if(k<=0.)discard;float r=smoothstep(1.,.55,length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(mix(vec3(1.,.2,.04),vec3(1.,.82,.4),k)*min(1.,k*2.)*r,1.);}',
  }));
  fountain.position.copy(around(crater, 100, 1.65 + 8.2));
  fountain.frustumCulled = false;
  scene.add(fountain);
  const flash = place.glow(0xff7a2a, 17, fountain.position);

  // 바깥은 창틀과 덧문을 그린 뒤에 그려 가린 자리를 셈하지 않는다
  scene.traverse(m => { if (m instanceof Mesh && !m.renderOrder) m.renderOrder = 2; });

  // 전망대: 검은 돌방과 창틀
  const pitch = (head - sill) / slats, room = new Solid(), z0 = front - .04;
  const wall = (x0: number, y0: number, x1: number, y1: number) => room.quad('volcano-stone', [new V(x0, y0, z0), new V(x1, y0, z0), new V(x1, y1, z0), new V(x0, y1, z0)], [x0 * .48, y0 * .48, x1 * .48, y1 * .48], 1.15);
  wall(-4, -.1, -half, 4.6); wall(half, -.1, 4, 4.6); wall(-half, -.1, half, sill); wall(-half, head, half, 4.6);
  for (const s of [-1, 1]) {
    room.quad('volcano-stone', [new V(s * 4, -.1, z0), new V(s * 4, -.1, 3.4), new V(s * 4, 4.6, 3.4), new V(s * 4, 4.6, z0)], [0, 0, 2.6, 2.2]);
    room.box('volcano-rust', s * (half + .03), (sill + head) / 2, front - .24, .12, head - sill, .42, { scale: .8 });
    for (const [z, r] of [[-1.62, .2], [1.2, .24]]) { room.at.makeTranslation(s * 3.1, 0, z); room.lathe('volcano-stone', [[r + .12, 0], [r + .12, .34], [r, .46], [r, 3.7], [r + .1, 3.85], [r + .16, 4.5]], { seg: 8, around: 1, up: .5, tint: 1.25 }); }
    room.at.identity();
  }
  room.box('volcano-rust', 0, sill - .04, front - .24, half * 2.1, .1, .42, { scale: .8 });
  room.box('volcano-rust', 0, head + .04, front - .24, half * 2.1, .1, .42, { scale: .8 });
  room.quad('volcano-stone', [new V(-4, 0, 3.4), new V(4, 0, 3.4), new V(4, 0, z0), new V(-4, 0, z0)], [0, 0, 3.4, 2.4], 1.1);
  room.quad('volcano-stone', [new V(-4, 4.5, z0), new V(4, 4.5, z0), new V(4, 4.5, 3.4), new V(-4, 4.5, 3.4)], [0, 0, 3.4, 2.4], .7);
  for (let i = 0; i < 4; i++) room.box('wind-beam', 0, 4.4, front + .5 + i * 1.3, 8, .26, .24, { turn: true, tint: .62 });
  for (const s of [-1, 1]) { room.box('volcano-rust', s * 2.42, 2.72, front + .26, .06, .06, .6, { scale: .9 }); room.tube('cliff-rope', [new V(s * 2.42, 2.7, front + .5), new V(s * 2.42, 2.53, front + .5)], .016, { sides: 5 }); }
  // 손잡이를 얹은 돌대
  const px = innerWidth < innerHeight * .85 ? .5 : .82, pz = -1.22, py = .84;
  room.box('volcano-stone', px, .1, pz, .86, .2, .56, { scale: .9, tint: 1.5, bevel: .03 });
  room.box('volcano-stone', px, .46, pz, .66, .56, .4, { scale: .9, tint: 1.35 });
  room.box('volcano-stone', px, py - .07, pz, .82, .14, .52, { scale: .9, tint: 1.6, bevel: .03 });
  const stones = room.group(place);
  stones.traverse(m => { m.renderOrder = 1; }); // 창틀이 가린 돌벽도 셈하지 않는다
  scene.add(stones);
  const frame = place.card('volcano-frame', 4.67, 4.4, { flat: false, ember: 1, glow: .05 });
  frame.geometry = frame.geometry.clone();
  frame.geometry.setAttribute('paint', new Float32BufferAttribute(Array.from({ length: frame.geometry.getAttribute('position').count * 3 }, () => 1.35), 3));
  frame.position.set(0, -.08, front + .04);
  scene.add(frame);

  // 덧문 다섯 장
  const blades = Array.from({ length: slats }, (_, i) => {
    const s = new Solid(), g = new Group();
    s.box('volcano-rust', 0, 0, 0, half * 2 - .03, pitch - .014, .05, { scale: .75, shift: i * .23, tint: 1.2, bevel: .012 });
    s.box('volcano-rust', 0, 0, .03, half * 2 - .1, .05, .03, { scale: .75, shift: i * .4, tint: 1.6 });
    for (const x of [-1.08, 1.08]) s.box('volcano-rust', x, 0, .032, .07, pitch * .8, .02, { scale: .9, tint: 1.75 });
    g.add(s.group(place));
    g.position.set(0, sill + pitch * (i + .5), front - .22);
    scene.add(g);
    return g;
  });
  // 손잡이
  const hub = new V(px, py + .27, pz + .17), arm = new Group(), a = new Solid();
  const plate = place.card('volcano-base', .66, .4, { flat: false, glow: .08 });
  plate.geometry = frame.geometry;
  plate.position.set(px, py - .005, pz + .1);
  scene.add(plate);
  a.lathe('cape-brass', [[.001, -.1], [.032, -.09], [.03, .1], [.022, .44], [.026, .5], [.001, .51]], { seg: 8, around: 1, up: 2, tint: 1.1 });
  a.at.makeTranslation(0, .55, 0);
  a.lathe('cape-brass', [[.001, -.085], [.05, -.07], [.082, -.02], [.082, .02], [.05, .07], [.001, .085]], { seg: 16, around: 1, up: 2, tint: 1.6 });
  arm.add(a.group(place));
  arm.position.copy(hub);
  scene.add(arm);
  const knob = place.handle(.62, .95, .5);
  knob.position.y = .3;
  arm.add(knob);
  const shine = ((arm.children[0] as Group).children as Mesh<BufferGeometry, ShaderMaterial>[]).map(m => m.material.uniforms);

  // 덧문 사이로 드는 빛줄기. 화면을 넓게 덮어 비싸므로 한 장 걸러 세 장만 둔다
  const beams = blades.filter((_, i) => i % 2 === 0).map((g, i) => {
    const power = { value: 0 }, m = new Mesh(new PlaneGeometry(half * 1.96, 3), new ShaderMaterial({
      uniforms: { power, time: u.time, id: { value: i } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${glsl}uniform float power,id;varying vec2 v;void main(){float d=(1.-v.y)*.714,a=(exp(-d*2.6)-.156)*1.18*smoothstep(0.,.05,v.x)*smoothstep(1.,.95,v.x)*(.55+.45*noise(vec2(v.x*7.+time*.12+id*4.,d*2.-time*.2)));
        a=(a*power);gl_FragColor=vec4(vec3(1.,.42,.16)*a*.5,1.);}`,
    }));
    m.geometry.translate(0, -1.5, 0);
    m.rotation.x = -1.12;
    m.position.set(0, g.position.y - pitch * .3, front - .1);
    m.renderOrder = 6;
    scene.add(m);
    return { m, power };
  });
  const lamps = [-1, 1].map(s => {
    const lamp = place.puff('ice-lantern', .5, { depth: .9, ember: 1, glow: .25 });
    lamp.position.set(s * 2.42, 2.05, front + .5);
    scene.add(lamp);
    return place.glow(0xffa24a, 1.5, new V(s * 2.42, 2.24, front + .72));
  });
  // 덧문 틈으로 새는 빛
  const leaks = Array.from({ length: slats + 1 }, (_, i) => {
    const power = { value: 0 }, m = new Mesh(new PlaneGeometry(half * 2, .09), new ShaderMaterial({
      uniforms: { power, time: u.time }, transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${glsl}uniform float power;varying vec2 v;void main(){float y=abs(v.y-.5)*2.,a=(smoothstep(.3,.0,y)+.35*(1.-y))*(.6+.4*noise(vec2(v.x*9.+time*.4,time*.6)));gl_FragColor=vec4(vec3(1.,.46,.14)*a*power,1.);}`,
    }));
    m.position.set(0, sill + pitch * i, front - .17);
    scene.add(m);
    return { m, power };
  });
  const dust = place.motes(60, new V(3, 2.8, 2.6), { at: new V(0, 1.7, -.7), color: 0xffa860, alpha: 0, size: .016, sway: .35, speed: new V(0, .07, .03), add: true });

  let want = 0, open = 0, before = 0, held = false, full = false, rest = 0, next = 0, shake = 0;
  place.grab(knob, {
    down() { held = true; place.note(210, { to: 150, long: .1, gain: .05, wave: 'triangle' }); },
    move(dx) { want = clamp(want + dx * 2.3); },
    // 톡 누르기만 해도 한 번에 열린다
    up(tapped) { held = false; if (tapped) want = 1; },
  });
  // 조금만 밀어도 끝까지 열리고, 열린 덧문은 그대로 있다
  const palm = new V();
  let opened = false;
  const wind = place.noise('lowpass', 210, .6), iron = place.noise('bandpass', 520, 6), lavaSound = place.noise('lowpass', 420, .8), rumble = place.noise('lowpass', 80, 1);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { open(v = 1, now = false) { want = v; if (now) open = v; }, erupt() { next = 0; } } });
  return {
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, narrow = camera.aspect < .85;
      if (!held && want > .2 && !opened) want = 1;
      open = ease(open, want, held ? 9 : 4.2, dt);
      if (!held && open > .98) { opened = true; knob.visible = false; }
      const speed = Math.abs(open - before) / Math.max(dt, .004);
      before = open;
      const o = smooth(0, 1, open);
      rest = place.touched ? 0 : rest + dt;
      arm.rotation.z = .85 - 1.7 * open + (rest > 1 ? Math.sin(t * 2.4) * .035 : 0);
      for (const s of shine) s.lit.value = 1.15 + (rest > 1 ? .35 + .35 * Math.sin(t * 2.4) : 0);
      // 먼저 눕고, 이어 위로 걷혀 포개진다
      const lie = smooth(0, .55, open), lift = smooth(.45, 1, open);
      blades.forEach((g, i) => {
        g.rotation.x = 1.52 * lie + .012 * Math.sin(t * 38 + i) * Math.min(1, speed) * kit.motion;
        g.position.y = sill + pitch * (i + .5) + (head - .05 - (slats - 1 - i) * .062 - sill - pitch * (i + .5)) * lift;
      });
      leaks.forEach((l, i) => { l.power.value = (1 - smooth(0, .3, open)) * (.85 + .15 * Math.sin(t * 2 + i * 1.7)); l.m.visible = l.power.value > .01; });
      if (open > .97 && !full) { full = true; next = .7; [196, 247, 294, 392].forEach((f, i) => place.note(f, { long: 3, gain: .05, wave: 'triangle', delay: i * .16, rise: .2 })); place.note(120, { to: 70, long: .16, gain: .12, wave: 'triangle' }); }
      if (open < .5) full = false;

      next -= dt;
      burst.age.value += dt;
      if (next < 0 && open > .4) { next = 12 + rand() * 4; burst.age.value = 0; shake = 1; }
      burst.tall.value = place.canvas.height;
      const fire = smooth(0, .5, burst.age.value) * smooth(6.4, 2, burst.age.value);
      flash.power.value = .22 + .06 * Math.sin(t * 3) + fire * .8;
      shake = Math.max(0, shake - dt * .8);

      const flick = 1 + .05 * Math.sin(t * 7.3) * Math.sin(t * 3.1);
      const hot = (.3 + o * .62) * flick * (1 + fire * .25);
      u.amb.value.set(.5 + o * .06, .41 + o * .02, .52).multiplyScalar(day ? 1 : .85);
      u.lamp.value.set(2.3, .95, .42).multiplyScalar(hot);
      const rays = (1 - lift) * (.16 + Math.sin(Math.min(1, open * 1.6) * Math.PI) * .7 + o * .16);
      for (const b of beams) { b.m.visible = rays > 0; b.power.value = rays; }
      frame.material.uniforms.glow.value = .05 + o * .12;
      falls.forEach((f, i) => { f.heat[0].power.value = .75 + .12 * Math.sin(t * 5 + i * 2); });
      lamps.forEach((l, i) => { l.power.value = .6 * (1 + .07 * Math.sin(t * 9 + i * 2)); });
      dust.uniforms.alpha.value = o * .7;
      ember.speed.y = 1.1 + fire * 1.6;
      steam.uniforms.alpha.value = .1;
      sky.lift.value = 0;
      camera.position.set(narrow ? .1 : 0, 1.65 + Math.sin(t * 34) * .004 * shake * kit.motion, (narrow ? 1.7 : 1.05) - lift * (narrow ? .4 : .75 * smooth(.8, 1.5, camera.aspect)));
      place.look([-.95, .95], [-.36, .36], 64, 48, 0, .015);
      wind(.03 + o * .015, 200 + 50 * Math.sin(t * .3));
      iron(clamp(speed * .05, 0, .06), 380 + open * 300);
      lavaSound(o * (.045 + .015 * noiseLike(t)), 380 + 90 * Math.sin(t * .7));
      rumble(fire * .16 * (.3 + .7 * o));
    },
    task: {
      how: '손잡이를 옆으로 밀어 덧문을 여세요', verb: '덧문 열기', kind: 'drag', to: [.24, 0],
      spot: () => want === 1 && !held ? null : arm.localToWorld(palm.set(0, .5, 0)),
      act() { place.touch(); place.face(); want = 1; place.note(210, { to: 150, long: .1, gain: .05, wave: 'triangle' }); },
      far: () => opened ? 1 : open * .95,
    } satisfies Task,
    dispose() { spray.dispose(); place.dispose(); },
  };
}
const noiseLike = (t: number) => Math.sin(t * 2.3) * Math.sin(t * 5.1);
