import {
  AdditiveBlending, CircleGeometry, DoubleSide, Float32BufferAttribute, BufferGeometry, Group, Mesh, ShaderMaterial, Vector3 as V,
} from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { around, clamp, ease, glsl, hill, smooth, Solid } from '../kit/hill';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', ['far', 'moon', 'window', 'rail', 'boards', 'rivet', 'floor', 'roof', 'glass', 'brass',
  'ship', 'seals', 'awake', 'dolphin', 'island', 'bottle', 'far-light', 'rocks', 'foam'].map(n => 'cape-' + n));
export const load = art.load;

const tau = Math.PI * 2, bays = 10, wall = 4.2, sea = -6.4, eye = 1.75, moonAt = -.76;

/** 등대 꼭대기의 렌즈 방. 끌면 렌즈와 함께 돌며 빛줄기가 밤바다를 훑는다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'evening', 420), { scene, camera } = kit, { u } = place;
  const day = place.phase === 'morning' ? 1 : place.phase === 'evening' ? 0 : .55;
  u.tone.value.set(1 + day * .25, 1 + day * .3, 1 + day * .22);
  u.sat.value = 1 - day * .35;
  u.haze.value.set(.14 + day * .17, .18 + day * .19, .36 + day * .13);
  u.thick.value = .55;
  u.amb.value.set(.3 + day * .12, .29 + day * .14, .46 + day * .1);
  u.sun.value.set(.16, .2, .34);
  u.sunDir.value.set(.4, .5, .7).normalize();
  u.lamp.value.set(2.5, 1.55, .72);
  u.lampAt.value.set(0, 1.9, 0);
  u.fall.value = .13;
  const sky = place.dome('cape-far', { arc: 1.95 });
  sky.storm.value = day;
  sky.stars.value = 1 - day;

  // 방
  const room = new Solid(), chord = 2 * wall * Math.sin(Math.PI / bays), flat = wall * Math.cos(Math.PI / bays);
  for (let i = 0; i < bays; i++) {
    const a = (i + .5) / bays * tau, b = i / bays * tau, side = new V(Math.cos(a), 0, -Math.sin(a)), mid = around(a, flat);
    const p = (s: number, y: number, r = 0) => around(a, flat + r, y).addScaledVector(side, s * chord / 2);
    room.quad('cape-window', [p(-1, .22), p(1, .22), p(1, 4.62), p(-1, 4.62)], [.01, .01, .99, .99], 1.15);
    room.quad('cape-boards', [p(-1, -.02, -.02), p(1, -.02, -.02), p(1, .42, -.02), p(-1, .42, -.02)], [i * .7, 0, i * .7 + 1.9, .32], 1.1, .6);
    room.quad('cape-rivet', [p(-1, 3.95, .06), p(1, 3.95, .06), p(1, 4.75, .06), p(-1, 4.75, .06)], [0, .1, 2, .6], .8);
    const at = around(b, wall - .02);
    room.at.makeRotationY(b).setPosition(at);
    room.box('cape-rivet', 0, 2.2, 0, .2, 4.6, .26, { scale: 1.1, tint: 1.05, shift: .39 });
    room.box('cape-brass', 0, .47, 0, .34, .16, .38, { scale: 1.5 });
    room.at.makeRotationY(a).setPosition(mid);
    room.box('cape-rivet', 0, .4, .06, chord, .09, .3, { scale: .8, turn: true, tint: 1.2 });
    room.box('cape-rivet', 0, 4.5, .1, chord, .3, .3, { scale: .8, turn: true });
    room.at.identity();
    // 지붕: 널과 갈비뼈
    const top = (r: number, y: number, t: number) => around(b + t * tau / bays, r, y);
    for (let k = 0; k < 2; k++) {
      const s = k / 2;
      room.quad('cape-roof', [top(wall, 4.6, s + .5), top(wall, 4.6, s), top(.5, 6.1, s), top(.5, 6.1, s + .5)], [0, 0, .7, 2], .7, 1);
    }
    room.beam('cape-rivet', around(b, wall - .1, 4.52), around(b, .5, 6), .16, .18, { tint: 1.5, scale: .7 });
    // 바닥 널
    for (const [r0, r1] of [[.9, 2.6], [2.6, wall]]) {
      const c = [top(r1, 0, 0), top(r1, 0, 1), top(r0, 0, 1), top(r0, 0, 0)];
      const g = [0, 1, 2, 3].map(j => c[j]);
      room.quad('cape-floor', g, [i * .37, r1 * .5, i * .37 + r1 * .3, r0 * .5], 1.1);
    }
    // 바깥 난간
    const q = (t: number, y: number) => around(b + t * tau / bays, 5.05, y);
    for (const s of [0, .5]) room.quad('cape-rail', [q(s + .5, -.42), q(s, -.42), q(s, .5), q(s + .5, .5)], [.01, .01, .99, .99], .8);
    room.quad('cape-floor', [top(5.2, -.45, 0), top(5.2, -.45, 1), top(4.1, -.45, 1), top(4.1, -.45, 0)], [0, 0, 1.6, .5], .5);
  }
  scene.add(room.group(place, { 'cape-window': {}, 'cape-rail': {} }));

  // 렌즈: 벌집 모양의 유리 고리와 놋쇠 살. 빛줄기와 함께 돈다
  const lens = new Group(), core = new Solid();
  const body = (y: number) => .94 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y - 1.75) / 1.28, 2.6)), .5) + .06;
  const prisms: [number, number][] = [];
  for (let i = 0; i < 17; i++) {
    const y = .74 + i * .125;
    prisms.push([body(y), y], [body(y + .06) + .055, y + .045], [body(y + .125) - .025, y + .12]);
  }
  core.lathe('cape-glass', prisms, { seg: 24, around: 10, up: .9, smoothTint: i => [1, 1.5, .5][i % 3] * (1.25 - .55 * Math.abs(i / 25 - 1)) });
  const line: [number, number][] = [[1.22, 0], [1.22, .12], [1.12, .16], [1.05, .22], [1.05, .5], [1.14, .56], [1.14, .66], [1.02, .7], [.6, .76]];
  core.lathe('cape-brass', line, { seg: 24, around: 6, up: 1.1, smoothTint: i => i % 2 ? 1.2 : .85 });
  core.lathe('cape-brass', [[.62, 2.86], [.72, 2.9], [.7, 3], [.42, 3.12], [.4, 3.36], [.5, 3.4], [.2, 3.62], [.09, 3.7], [.13, 3.8], [.001, 3.9]], { seg: 16, around: 3 });
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) / 8 * tau;
    core.tube('cape-brass', Array.from({ length: 12 }, (_, k) => { const y = .7 + k * .2; return around(a, body(y) + .09, y); }), .042, { sides: 5, tint: 1.25 });
    for (const y of [1.1, 2.4]) { core.at.makeRotationY(a).setPosition(around(a, body(y) + .1, y)); core.box('cape-brass', 0, 0, 0, .15, .15, .12, { tint: 1.4 }); core.at.identity(); }
  }
  for (const y of [1.1, 2.4]) core.tube('cape-brass', Array.from({ length: 24 }, (_, k) => around(k / 24 * tau, body(y) + .09, y)), .05, { sides: 5, tint: 1.25, closed: true });
  // 한가운데의 둥근 눈
  core.at.makeRotationX(-Math.PI / 2).setPosition(0, 1.75, -.92);
  core.lathe('cape-glass', [[.5, -.02], [.5, .06], [.4, .09], [.39, .03], [.28, .1], [.27, .05], [.15, .13], [.001, .15]], { seg: 18, around: 2, up: 2.2, smoothTint: i => i % 2 ? 1.5 : 1 });
  core.lathe('cape-brass', [[.5, 0], [.57, .02], [.57, .1], [.5, .1]], { seg: 18, around: 6, tint: 1.3 });
  core.at.identity();
  lens.add(core.group(place, { 'cape-glass': { glow: .72 }, 'cape-brass': { glow: .16 } }));
  lens.traverse(m => { m.renderOrder = -1; }); // 가장 가까이에 있어 먼저 그린다
  scene.add(lens);
  const heart = place.glow(0xffb757, 4.6, new V(0, 1.8, 0), lens);

  // 빛줄기
  const beamU = { power: { value: 1 }, aim: { value: new V() }, from: { value: new V(0, 1.8, 0) }, time: u.time };
  const ribbon = new BufferGeometry(), strip: number[] = [];
  for (let i = 0; i < 24; i++) for (const [s, e] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) strip.push(((i + s) / 24) ** 2, e, 0);
  ribbon.setAttribute('position', new Float32BufferAttribute(strip, 3));
  const ray = new Mesh(ribbon, new ShaderMaterial({
    uniforms: beamU, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: `uniform vec3 aim,from;varying vec2 v;varying float far;
      void main(){float s=position.x*150.+.7;vec3 p=from+aim*s;vec3 side=normalize(cross(aim,p-cameraPosition));
        v=position.xy;far=s;p+=side*position.y*(.5+s*.02);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `${glsl}uniform float power;varying vec2 v;varying float far;
      void main(){float a=(.72*smoothstep(1.,.62,abs(v.y))+.28*pow(1.-v.y*v.y,2.))*(.5*exp(-far/75.)+.2)*smoothstep(1.,.7,v.x);
        a*=.86+.2*noise(vec2(far*.35-time*.5,v.y*3.));
        gl_FragColor=vec4(vec3(1.,.64,.24)*a*power,1.);}`,
  }));
  ray.frustumCulled = false;
  ray.renderOrder = 5;
  scene.add(ray);
  place.motes(130, new V(9, 4, 9), { color: 0xffd9a0, alpha: .5, size: .014, sway: .5, at: new V(0, 2, 0), add: true });

  // 바다
  const waterU = { ...beamU, tone: u.tone, sat: u.sat, haze: u.haze, road: { value: 0 }, day: { value: day }, moon: { value: moonAt }, lights: { value: Array.from({ length: 6 }, () => new V()) } };
  const water = new Mesh(new CircleGeometry(300, 48).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: waterU,
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `${glsl}
      uniform vec3 aim,haze,lights[6];uniform float road,day,moon,power;varying vec3 w;
      void main(){
        float r=length(w.xz),a=atan(-w.x,-w.z),l=log(r);
        // 방위와 거리의 로그로 물결을 새기면 멀리서도 점이 자글거리지 않는다
        float row=l*27.,n=noise(vec2(a*30.,row-time*.55))*.6+noise(vec2(a*74.+time*.2,row*2.1-time*.8))*.4;
        float crest=smoothstep(.58,.74,n),fine=noise(vec2(a*150.,row*3.4+time));
        vec3 c=mix(vec3(.026,.07,.18),vec3(.07,.145,.32),smoothstep(12.,240.,r));
        c=mix(c,vec3(.17,.29,.52),(crest)*.62);
        c=mix(c,vec3(.35,.5,.72),step(.83,n)*.7);
        c=grade(c);c=mix(c,vec3(.24,.31,.4),day*.45);
        float m=a-moon;m*=mix(1.,.55,road);
        float width=.05+.035*noise(vec2(l*9.,2.)),path=exp(-m*m/(width*width))*(1.-day);
        float open=exp(-m*m/(width*width*2.6))*road;
        c+=vec3(1.,.8,.48)*(step(.6,fine)*step(.42,n)*path*.85+open*(.2+step(.42,fine)*.62));
        float d=a-atan(-aim.x,-aim.z),b=exp(-d*d/.0075)*smoothstep(9.,30.,r)*exp(-r/230.)*power;
        c+=vec3(1.,.7,.34)*b*(.3+(n)*.85);
        for(int i=0;i<6;i++){vec3 q=lights[i];if(q.z<=0.)continue;float k=a-q.x;
          c+=vec3(1.,.66,.28)*q.z*exp(-k*k*900.)*smoothstep(q.y*1.02,q.y*.94,r)*smoothstep(q.y*.52,q.y*.9,r)*step(.5,fine)*.8;}
        c=mix(c,vec3(.12,.19,.36)+day*vec3(.16,.16,.1),smoothstep(130.,300.,r)*.8);
        gl_FragColor=vec4(c,1.);
      }`,
  }));
  water.position.y = sea;
  water.renderOrder = 2; // 방과 난간에 가린 물은 셈하지 않는다
  scene.add(water);
  const moon = place.stand('cape-moon', 13, around(moonAt, 150, 38), { middle: true, outside: false, glow: .15 });
  const halo = place.glow(0xa9b9f2, 62, moon.position);
  moon.visible = day < .3;
  halo.power.value = day < .3 ? .55 : 0;
  const face = (o: { position: V; rotation: { y: number } }) => { o.rotation.y = Math.atan2(-o.position.x, -o.position.z); };
  face(moon);

  // 바다 위의 것들. 빛이 닿아야 드러난다
  const things: { angle: number; r: number; wide: number; group: Group; cards: Mesh<BufferGeometry, ShaderMaterial>[]; lit: number; seen: number; found: boolean; keep: number; tick(t: number, lit: number, dt: number): void; meet(): void }[] = [];
  function put(angle: number, r: number, wide: number, keep: number, pieces: [string, number, number, number, number, number?][], tick: (g: Group, cards: Mesh<BufferGeometry, ShaderMaterial>[], t: number, lit: number, dt: number) => void, meet: (g: Group) => void) {
    const group = new Group();
    group.position.copy(around(angle, r, sea));
    group.rotation.y = angle;
    scene.add(group);
    const cards = pieces.map(([name, x, y, z, h, ember = 0]) => {
      const image = art.image('cape-' + name), c = place.card('cape-' + name, h * image.width / image.height, h, { ember });
      c.position.set(x, y, z);
      // 빛줄기 뒤에 그려 빛에 묻히지 않는다
      c.material.transparent = true;
      c.renderOrder = 6;
      group.add(c);
      return c;
    });
    things.push({ angle, r, wide, group, cards, lit: 0, seen: 0, found: false, keep, tick: (t, lit, dt) => tick(group, cards, t, lit, dt), meet: () => meet(group) });
  }
  const bob = (t: number, k: number) => Math.sin(t * .8 + k);
  let answer = 0, leap = 1, sweep = 0;
  put(1.12, 52, .1, .14, [['rocks', -7.5, -.3, -3, 3.4], ['seals', 0, -.5, 0, 6.6], ['awake', 0, -.5, 0, 6.6]], (_g, c, t, lit) => {
    const up = lit > .4 && Math.sin(t * .35) > -.8;
    c[1].visible = !up; c[2].visible = up;
    c[2].position.y = -.5 + Math.max(0, Math.sin(t * 5)) * .06 * lit;
  }, () => { [0, .22, .5].forEach((d, i) => place.note(330 - i * 40, { to: 210 - i * 20, long: .22, gain: .07, wave: 'sawtooth', delay: d, rise: .04 })); });
  put(.5, 86, .1, .22, [['rocks', 9, -.4, -5, 4], ['island', 0, -.6, 0, 13]], () => {}, () => { place.note(660, { long: .7, gain: .05, wave: 'triangle' }); place.note(880, { long: .9, gain: .05, wave: 'triangle', delay: .14 }); });
  const cabin = place.glow(0xffb04d, 7, new V(-2.7, 5.4, .6), things[1].group);
  put(-.08, 98, .1, .3, [['ship', 0, -.7, 0, 16]], (g, c, t, _lit, dt) => {
    g.position.y = sea + bob(t, 1) * .35;
    c[0].rotation.z = Math.sin(t * .6) * .035;
    answer = Math.max(0, answer - dt);
  }, () => { answer = 3.2; kit.acted?.(); [0, .9, 1.8].forEach(d => place.bell(587, .06, d)); });
  const lantern = [-8.3, 8.6].map(x => place.glow(0xffb552, 7, new V(x, 5.1, .4), things[2].group));
  put(-.25, 44, .075, .1, [['bottle', 0, -.55, 0, 2.7]], (g, c, t) => { g.position.y = sea + bob(t, 3) * .25; c[0].rotation.z = Math.sin(t * 1.1) * .13; }, () => { [0, 1, 2, 3].forEach(i => place.note(1318 * [1, 1.26, 1.5, 2][i], { long: .5, gain: .035, delay: i * .09 })); });
  const spark = [0, 1, 2].map(() => place.glow(0xfff2c0, 1.6, new V(), things[3].group));
  put(-.64, 62, .11, .06, [['dolphin', 0, 0, 0, 5.6], ['foam', 0, -.2, .2, 1.1]], (_g, c, _t, lit, dt) => {
    leap += dt * .62;
    if (leap > 1 && lit > .35) { leap = 0; place.noise('highpass', 1800); splash = .5; }
    const s = clamp(leap);
    c[0].visible = leap < 1;
    c[0].position.set(-6 + s * 12, Math.sin(s * Math.PI) * 6.6 - 3.4, 0);
    c[0].rotation.z = .75 - s * 1.75;
    c[1].position.x = s < .5 ? -6 : 6;
    (c[1].material.uniforms.alpha.value as number) = smooth(.2, 0, Math.min(s, 1 - s)) * (leap < 1 ? 1 : 0);
  }, () => { [0, .12, .26].forEach((d, i) => place.note(1500 + i * 300, { to: 2600 - i * 200, long: .11, gain: .03, delay: d })); });
  put(-1.32, 150, .1, .34, [['far-light', 0, -.8, 0, 26]], (_g, _c, _t, _lit, dt) => { if (things[5].found) sweep += dt; }, () => { [0, 1.6].forEach(d => place.note(116, { long: 1.3, gain: .09, wave: 'triangle', delay: d, rise: .15 })); });
  const reply = place.glow(0xffd98c, 20, new V(-.6, 21, 1), things[5].group);
  let splash = 0;

  let aim = -.04, goal = -.04, tilt = 0, tiltGoal = 0, road = 0, finale = 0, hold = 0;
  const reach = 1.45;
  place.grab(null, {
    down() { hold = 1; },
    move(dx, dy) { goal = clamp(goal - dx * 1.5 * Math.max(.6, camera.aspect), -reach, reach); tiltGoal = clamp(tiltGoal + dy * .9, -.16, .3); },
    up(tapped, p) {
      if (!tapped) return;
      if (kit.acted) return act();
      const half = Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
      goal = clamp(goal - Math.atan(p.x * half) * .9, -reach, reach);
    },
  });
  const boat = things[2].group.position.clone().setY(sea + 6);
  const surf = place.noise('lowpass', 420, .4), wind = place.noise('bandpass', 700, .6), gear = place.noise('bandpass', 180, 3), spray = place.noise('highpass', 2400);
  kit.pitch = 0;
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { set(v: number) { hold = 1; goal = v; }, get found() { return things.map(o => o.found); } } });
  const beacon = things[2].group.position.clone().setY(sea + 6);
  let guiding = false;
  function act() {
    place.touch();
    guiding = true;
    hold = 1;
    tiltGoal = 0;
    goal = things[2].angle;
  }
  return {
    guide: { how: '불빛을 눌러 배에 비추세요', verb: '불빛 보내기', spot: () => things[2].found ? null : beacon, act },
    update(_: number, dt: number) {
      place.update(dt);
      if (guiding && !things[2].found) goal = things[2].angle;
      const t = u.time.value;
      // 손대기 전에는 스스로 느리게 훑는다
      if (!hold) goal = -.02 - .08 * smooth(.6, 1.4, camera.aspect) + Math.sin(t * .22) * (.16 + .14 * smooth(.6, 1.4, camera.aspect)) * kit.motion;
      if (finale > 0 && !place.holding) goal = ease(goal, moonAt, finale > 5 ? 1.1 : 0, dt);
      finale = Math.max(0, finale - dt);
      const before = aim;
      aim = ease(aim, goal, 5, dt);
      tilt = ease(tilt, tiltGoal, 6, dt);
      // 배 가까이를 누르면 배에 맞춘다
      if (!kit.acted && hold && !place.holding && !things[2].found && Math.abs(goal - things[2].angle) < .3) goal = things[2].angle;
      const dir = around(aim, 1), right = new V(Math.cos(aim), 0, -Math.sin(aim));
      lens.rotation.y = aim;
      u.spokes.value.set(8, aim + Math.PI / 8);
      beamU.aim.value.copy(dir).setY(-.052).normalize();
      const broad = smooth(.6, 1.4, camera.aspect), beside = 1.5 + .66 * broad;
      camera.position.set(0, eye, 0).addScaledVector(right, -beside).addScaledVector(dir, 1.7 - 2.2 * broad);
      kit.yaw = aim - .09 - .13 * broad;
      kit.pitch = tilt + (camera.aspect < .8 ? -.05 : .03);
      place.look([-3, 3], [-.3, .5], 64, 40);
      const speed = Math.abs(aim - before) / Math.max(dt, .001);
      heart.power.value = .5 + .05 * Math.sin(t * 2.3);

      let found = 0;
      things.forEach((o, i) => {
        const near = Math.exp(-(((aim - o.angle) / o.wide) ** 2));
        o.lit = ease(o.lit, near, 7, dt);
        o.seen = o.lit > .55 ? o.seen + dt : 0;
        if (!o.found && o.seen > .25 && hold) {
          o.found = true;
          o.meet();
          if (things.every(x => x.found)) { finale = 9; [392, 494, 587, 784].forEach((f, k) => place.note(f, { long: 3.4, gain: .05, wave: 'triangle', delay: 1 + k * .28, rise: .3 })); }
        }
        if (o.found) found++;
        const warm = Math.max(o.found ? o.keep : 0, o.lit * 1.12), low = .24 + day * .25;
        for (const c of o.cards) {
          c.material.uniforms.lit.value = low + warm * .8;
          c.material.uniforms.tint.value.set(1 + o.lit * .16, 1, 1 - o.lit * .2);
          c.material.uniforms.ember.value = clamp(warm * 1.5) * (i === 1 || i === 2 || i === 5 ? 1 : 0);
        }
        o.tick(t, o.lit, dt);
        waterU.lights.value[i].set(o.angle, o.r, [0, 1, 1, 0, 0, 1][i] * (o.found ? .75 : 0));
      });
      cabin.power.value = things[1].found ? .75 + .1 * Math.sin(t * 5) : 0;
      const flash = answer > 0 ? .3 + 1.5 * Math.max(0, Math.sin(answer * 7)) : things[2].found ? .55 : 0;
      lantern.forEach(l => { l.power.value = flash; });
      spark.forEach((s, i) => {
        const k = (t * .9 + i * .33) % 1;
        s.position.set(Math.sin(i * 2.4 + Math.floor(t * .9 + i * .33)) * 1.1, .7 + i * .5, .3);
        s.power.value = Math.sin(k * Math.PI) * (things[3].lit * 1.5 + (things[3].found ? .3 : 0));
      });
      reply.power.value = things[5].found ? .35 + 1.7 * Math.max(0, Math.sin(sweep * 1.4)) ** 6 : 0;
      road = ease(road, found === 6 && finale < 7.5 ? 1 : 0, .7, dt);
      waterU.road.value = road;
      halo.power.value = day < .3 ? .55 + road * .3 : road * .4;

      surf(.055 + .02 * Math.sin(t * .5), 380 + 120 * Math.sin(t * .5));
      wind(.012 + .008 * Math.sin(t * .31), 600 + 200 * Math.sin(t * .23));
      gear(clamp(speed * .06, 0, .05), 150 + speed * 60);
      splash = Math.max(0, splash - dt);
      spray(splash * .07);
    },
    task: {
      how: '돛단배를 눌러 불빛을 비추세요', verb: '배 비추기', kind: 'tap',
      spot: () => things[2].found ? null : boat,
      act() { place.touch(); hold = 1; tiltGoal = 0; goal = things[2].angle; },
      far: () => things[2].found ? 1 : 0,
    } satisfies Task,
    dispose: place.dispose,
  };
}
