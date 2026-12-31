import { DoubleSide, Group, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3 as V, type BufferGeometry } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { around, clamp, ease, glsl, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', ['far', 'frame', 'hawk', 'hawk-up', 'hawk-down', 'tower', 'rock', 'mesa', 'tree', 'coil',
  'wicker', 'rope', 'floor', 'wood', 'leather', 'blanket'].map(n => 'cliff-' + n));
export const load = art.load;

const tau = Math.PI * 2, end = 86, deep = -47;
/** 줄의 높이. 가운데가 처진다 */
const cable = (z: number) => 1.55 - 7 * (1 - ((z + end / 2) / (end / 2 + 8)) ** 2);

/** 도르래 바구니. 밧줄을 아래로 당기면 협곡 위를 건넌다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'sunset', 150), { scene, camera } = kit, { u } = place, rand = seed(77);
  u.sunDir.value.set(-.5, .62, .6).normalize();
  u.thick.value = .86;
  if (place.phase === 'sunset') { u.haze.value.set(.77, .53, .63); u.amb.value.set(.53, .48, .6); u.sun.value.set(.55, .42, .36); }
  const sky = place.dome('cliff-far', { arc: 2 });
  sky.veil.value = .2;
  const floor = place.ground('cliff-floor', 58, 150, 235, 'if(k.b>k.r*.78)k+=vec3(.5,.42,.4)*step(.72,noise(w.xz*1.3+time*.8));');
  floor.mesh.position.y = deep;

  // 건너편 절벽: 좁은 기둥이 저마다 다르게 튀어나오고, 아래로 갈수록 앞으로 나온 턱이 층을 이룬다
  const rocks = new Solid(), front = -end - 9, shelf: V[] = [];
  const pillar = (x: number, top: number, z: number, w: number, d: number, tint = 1) => rocks.box('cliff-rock', x, (top + deep) / 2, z - d / 2, w, top - deep, d, { scale: .1, bevel: .7, tint, q: new Quaternion().setFromAxisAngle(new V(0, 1, 0), (rand() - .5) * .5) });
  pillar(0, -3.7, front + 1, 15, 14, 1.12);
  for (let i = -9; i <= 9; i++) {
    if (Math.abs(i) < 2) continue;
    const far = Math.abs(i);
    pillar(i * 5 + rand() * 1.6, -3.4 - rand() * 2.6 - (i % 3 ? 0 : 3.6) + (far > 6 ? 5 : 0), front - far * .9 + rand() * 4, 4.4 + rand() * 2.6, 13, .9 + rand() * .22);
  }
  for (let tier = 0; tier < 4; tier++) for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 10.5 + (rand() - .5) * 8, top = -9.5 - tier * 8.5 - rand() * 5, z = front + 2.5 + tier * 3.4 + rand() * 2.4, w = 3.6 + rand() * 6;
    if (Math.abs(x - 23) < w / 2 + 5) continue;
    pillar(x, top, z, w, 7 + rand() * 3, 1.08 - tier * .06);
    // 벽에서 튀어나온 턱
    rocks.box('cliff-rock', x + w * .2, top - .45, z + .9, w * .8, .9 + rand() * .8, 3.4, { scale: .12, bevel: .3, tint: 1.28 });
    shelf.push(new V(x, top, z + 1.6));
  }
  // 곁의 벽들: 골짜기를 따라 층을 이루며 멀어진다
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const z = 6 - i * 15, x = s * (43 + rand() * 13 - (i > 4 ? 6 : 0)), top = -7 - rand() * 9;
    for (let k = 0; k < 3; k++) {
      const y = top - k * 11 - rand() * 3, at = x - s * (k * 6.5 + rand() * 2);
      pillar(at, y, z + 8 - k * 2 + rand() * 3, 11, 11 + rand() * 4, 1.05 - k * .07);
      rocks.box('cliff-rock', at - s * 5, y - .7, z + 2, 3, 1.4, 7 + rand() * 4, { scale: .12, bevel: .35, tint: 1.2 });
      if (k && z < -14) shelf.push(new V(at - s * 2.5, y, z + 5));
    }
  }
  scene.add(rocks.group(place, { 'cliff-rock': { outside: true } }));
  function rocksUnder() {
    // 물이 걸치는 바위 턱
    const step = new Solid();
    for (const [x, y, z, w, h] of [[18.6, -24.6, front + 6.6, 8, 3], [26, -25.4, front + 7, 8, 4], [22.6, -34, front + 5.4, 17, 18], [23, -14, front + 1.6, 15, 21], [16.4, -40, front + 9, 4, 9], [29, -42, front + 9.4, 4.6, 8]]) step.box('cliff-rock', x, y, z, w, h, 5, { scale: .12, bevel: .5, tint: .78 });
    scene.add(step.group(place, { 'cliff-rock': { outside: true } }));
  }
  const turn = (c: Mesh, x: number, z: number) => { c.rotation.y = Math.atan2(-x, -z - 30) * .55; };
  for (const [x, z, h, up] of [[-17, -30, 44, -11], [21, -24, 40, -15], [-27, -58, 52, -4], [30, -50, 47, -9], [-13, -70, 38, -21], [15, -66, 36, -23], [-37, -36, 46, -12], [40, -74, 55, -2]]) {
    const c = place.stand('cliff-tower', h, new V(x, up - h, z));
    turn(c, x, z);
  }
  const ledge = front + .6;
  for (const [n, x, y, z, h] of [['tree', 8.6, -4.4, ledge - 2, 7.5], ['tree', -12.5, -5, ledge - 2, 6], ['mesa', -26, -8, ledge - 3, 11], ['mesa', 40, -9, ledge - 4, 12], ['mesa', -15, -27, ledge + 9, 12], ['mesa', 1, -31, ledge + 14, 13]] as const) place.stand('cliff-' + n, h, new V(x, y, z), n === 'tree' ? { sway: .01 } : {});
  // 턱마다 매달린 나무
  shelf.forEach((p, i) => {
    if (i % 2) return;
    const c = place.stand('cliff-tree', 3.6 + rand() * 2.4, p.clone().add(new V(0, -.7, .6)), { sway: .012 });
    if (rand() > .5) c.scale.x *= -1;
  });
  // 폭포: 물결이 세로로 흐르고, 가장자리와 발치는 물보라로 흩어진다
  const flow = { time: u.time, tone: u.tone, sat: u.sat, haze: u.haze, reach: u.reach, thick: u.thick };
  const curtain = (x: number, y: number, z: number, w: number, h: number, seedAt: number) => {
    const mesh = new Mesh(new PlaneGeometry(w, h).translate(0, -h / 2, 0), new ShaderMaterial({
      uniforms: { ...flow, id: { value: seedAt }, dim: { value: place.night ? .5 : 0 }, size: { value: new Vector2(w, h) } }, side: DoubleSide,
      vertexShader: 'varying vec2 v;varying float d;void main(){v=vec2(uv.x*2.-1.,1.-uv.y);vec4 p=modelMatrix*vec4(position,1.);d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `${glsl}uniform vec3 haze;uniform vec2 size;uniform float reach,thick,id,dim;varying vec2 v;varying float d;
        void main(){
          float x=v.x*size.x,y=v.y*size.y,fall=y-time*(5.+v.y*7.);
          float bend=(noise(vec2(y*.16+id,2.))-.5)*1.5;x+=bend;
          float half_=size.x*(.2+.17*v.y+.1*smoothstep(.8,1.,v.y))+.7*(noise(vec2(id*3.,fall*.42))-.5)*(.5+v.y*2.);
          float k=abs(x)/half_;
          float strand=noise(vec2(x*2.6+id*9.,fall*.17))*.5+noise(vec2(x*6.3,fall*.33+id))*.32+noise(vec2(x*12.,fall*.8))*.18;
          float foam=smoothstep(.72,1.,v.y);
          float need=.2+.42*smoothstep(.5,1.2,k)+.2*foam*noise(vec2(x*1.4,y*1.1+time*1.6))+.12*smoothstep(.1,0.,v.y);
          if(k>1.35||strand+(dither()-.5)*.1<need)discard;
          float light=(smoothstep(need,need+.34,strand));
          vec3 c=mix(vec3(.5,.41,.6),vec3(.98,.94,1.),light);
          c=mix(grade(c),haze,thick*.7*(1.-exp(-d/reach)));c=mix(c,vec3(.13,.15,.3),dim);
          gl_FragColor=vec4(c,1.);
        }`,
    }));
    mesh.position.set(x, y, z);
    scene.add(mesh);
  };
  curtain(23, -4.6, front + 4.6, 13, 21, 1);
  curtain(22.6, -24.5, front + 8.4, 17, 22, 5);
  curtain(28.4, -5, front + 4.2, 5, 15, 9);
  rocksUnder();
  place.motes(130, new V(9, 4, 5), { at: new V(22.8, -24.5, front + 9.4), speed: new V(.3, 1.1, .2), color: 0xf0e4f6, alpha: .5, size: .2, sway: .9 });
  place.motes(150, new V(14, 7, 7), { at: new V(22.6, -44, front + 11), speed: new V(.4, 1.3, .3), color: 0xe9d9ee, alpha: .5, size: .3, sway: 1.4 });
  const gate = place.stand('cliff-frame', 7.4, new V(0, -4.5, -end - 6.4));
  if (place.night) for (const s of [-1, 1]) place.glow(0xffa653, 3.4, new V(s * 2, 1.2, -end - 6.2));

  // 가로지르는 굵은 줄
  const line = new Solid();
  line.tube('cliff-rope', Array.from({ length: 40 }, (_, i) => new V(0, cable(8 - i * (end + 14.6) / 39), 8 - i * (end + 14.6) / 39)), .028, { sides: 6, scale: 1.1, tint: 1.35 });
  scene.add(line.group(place, { 'cliff-rope': { outside: true, flat: true, glow: .32 } }));

  // 바구니. 아래의 자리는 모두 도르래(줄 위의 한 점)에서 잰다
  const car = new Group(), b = new Solid(), lip = -2.12, bottom = -3.24;
  scene.add(car);
  const oval = (a: number, r: number, y: number) => around(a, r, y).multiply(new V(1.18, 1, 1));
  const side = (y: number) => .82 + .26 * smooth(bottom, lip, y);
  for (let k = 0; k < 24; k++) {
    const a0 = k / 24 * tau, a1 = (k + 1) / 24 * tau;
    for (let j = 0; j < 4; j++) {
      const y = bottom + j * .28, z = y + .28;
      b.quad('cliff-wicker', [oval(a0, side(y), y), oval(a1, side(y), y), oval(a1, side(z), z), oval(a0, side(z), z)], [k * .42, j * .42, k * .42 + .42, j * .42 + .42], .72 + j * .1, .62 + j * .1);
    }
    b.quad('cliff-wicker', [oval(a0, .83, bottom), oval(a1, .83, bottom), new V(0, bottom, 0), new V(0, bottom, 0)], [k * .4, 0, k * .4 + .4, 1], .6);
  }
  const ring = (r: number, y: number) => Array.from({ length: 28 }, (_, k) => oval(k / 28 * tau, r, y));
  b.tube('cliff-rope', ring(1.09, lip + .02), .085, { sides: 7, scale: 1.3, closed: true, tint: 1.12 });
  b.tube('cliff-wicker', ring(1.06, lip - .15), .05, { sides: 5, scale: 1.2, closed: true, tint: .8 });
  // 테를 감은 노끈과 가죽띠
  for (let k = 0; k < 26; k++) {
    const a = (k + .5) / 26 * tau, at = oval(a, 1.09, lip + .02), out = around(a, 1);
    b.tube('cliff-rope', Array.from({ length: 7 }, (_, i) => { const t = i / 6 * Math.PI * 1.5 - .6; return at.clone().addScaledVector(out, Math.cos(t) * .1).add(new V(Math.cos(a) * .05 * (i / 6 - .5), Math.sin(t) * .1, 0)); }), .017, { sides: 4, tint: 1.25, scale: 2 });
  }
  for (const a of [-.42, .42, 1.45, -1.45, 2.6, -2.6]) {
    b.at.makeRotationY(a).setPosition(oval(a, 1.07, lip));
    b.box('cliff-leather', 0, .03, 0, .2, .2, .24, { scale: 1.2, bevel: .06, tint: 1.15 });
    b.box('cliff-leather', 0, -.24, .1, .19, .5, .05, { scale: 1.2, tint: 1.05 });
    b.box('cliff-leather', 0, -.24, -.1, .19, .5, .05, { scale: 1.2 });
    b.at.identity();
  }
  // 매단 밧줄 넷과 멍에
  const yoke = -.62;
  b.box('cliff-wood', 0, yoke, 0, 2.1, .16, .2, { scale: 1.1, turn: true });
  b.box('cliff-wood', 0, yoke + .32, .13, .2, .75, .07, { scale: 1.1 });
  b.box('cliff-wood', 0, yoke + .32, -.13, .2, .75, .07, { scale: 1.1 });
  for (const s of [-1, 1]) {
    b.tube('cliff-rope', ring(.14, 0).map(p => p.multiplyScalar(.75).add(new V(s * .88, yoke, 0))), .05, { sides: 5, closed: true, scale: 1.4 });
    for (const f of [-1, 1]) {
      const foot = oval(f < 0 ? -s * .95 : Math.PI + s * .95, 1.09, lip + .04);
      b.tube('cliff-rope', [new V(s * .88, yoke - .04, 0), new V(s * .9, yoke - .3, f * .12), foot.clone().add(new V(0, .24, 0)), foot], .046, { sides: 6, scale: 1.5, tint: 1.05 });
      b.box('cliff-leather', foot.x, foot.y + .06, foot.z, .17, .17, .17, { scale: 1.3, bevel: .05 });
    }
  }
  // 바닥의 담요와 사린 밧줄
  b.at.makeRotationZ(.1).setPosition(-.42, bottom + .2, -.38);
  b.box('cliff-blanket', 0, 0, 0, .78, .3, .62, { scale: 1.1, bevel: .11 });
  b.at.makeRotationX(-1.05).setPosition(.4, bottom + .34, -.45);
  b.quad('cliff-coil', [new V(-.42, -.36, 0), new V(.42, -.36, 0), new V(.42, .42, 0), new V(-.42, .42, 0)], [.01, .01, .99, .99], 1.1);
  b.at.identity();
  car.add(b.group(place));
  const wheel = new Group(), w = new Solid();
  w.at.makeRotationZ(Math.PI / 2);
  w.lathe('cliff-wood', [[.001, -.1], [.3, -.1], [.33, -.08], [.26, -.02], [.26, .02], [.33, .08], [.3, .1], [.001, .1]], { seg: 14, around: 4, up: 1.6, tint: 1.2 });
  w.lathe('cliff-leather', [[.001, -.17], [.07, -.17], [.07, .17], [.001, .17]], { seg: 8, tint: .55 });
  wheel.add(w.group(place));
  wheel.position.y = .3;
  car.add(wheel);

  // 당기는 밧줄: 무늬가 손을 따라 흐른다
  const pull = new Group(), r = new Solid();
  r.tube('cliff-rope', Array.from({ length: 22 }, (_, i) => new V(0, .9 - i * .16, 0)), .052, { sides: 7, scale: 1.2, tint: 1.18 });
  for (const y of [-1.02, -1.5]) r.tube('cliff-rope', Array.from({ length: 9 }, (_, i) => new V(Math.cos(i * 1.3) * .035, y + i * .012, Math.sin(i * 1.3) * .035)), .05, { sides: 5, tint: 1.3, scale: 2 });
  pull.add(r.group(place));
  pull.position.set(.36, -.38, -.72);
  car.add(pull);
  const hand = place.handle(.62, 2.3, .4);
  hand.position.set(0, -1.15, 0);
  pull.add(hand);
  const ropes = pull.children[0].children[0] as Mesh<BufferGeometry, ShaderMaterial>;

  // 매
  const hawk = new Group(), poses = ['cliff-hawk', 'cliff-hawk-up', 'cliff-hawk-down'].map((n, i) => {
    const c = place.card(n, [3.1, 2.55, 2.55][i], [2.43, 2.45, 2.45][i], { middle: true });
    hawk.add(c);
    return c;
  });
  scene.add(hawk);
  place.motes(60, new V(26, 14, 26), { color: 0xffe2b8, alpha: .55, size: .045, sway: .8, speed: new V(1.8, .1, .3), follow: true });

  let s = 0, speed = 0, rest = 0, swing = 0, swingV = 0, nod = 0, nodV = 0, drawn = 0, tug = 0, there = false, cross = 4, flap = 0, cry = 5, click = 0, went = 0;
  place.grab(hand, {
    down() { tug = 1; place.note(120, { to: 84, long: .14, gain: .08, wave: 'triangle' }); },
    move(dx, dy) {
      const d = clamp(dy, 0, .12);
      drawn += Math.max(-drawn * .3, dy * 2.2);
      went += d;
      if (s < 1) speed += d * 1.05 * (1 - smooth(.94, 1, s) * .6);
      nodV += d * 3.4;
      swingV += dx * .9 + d * (went % .7 < .35 ? .7 : -.7);
      rest = 0;
      kit.yaw += dx * .5;
    },
    up() { tug = 0; },
  });
  const wind = place.noise('bandpass', 480, .5), creak = place.noise('bandpass', 240, 7), water = place.noise('lowpass', 900, .3);
  const eye = new V(), palm = new V();
  // 한 번 제대로 당기면 바구니가 건너편까지 간다
  let go = false, self = -1;
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { set(v: number) { s = v; } } });
  return {
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value;
      // 한 번 당기면 열에 하나쯤 나아간다. 놓아두면 바람이 천천히 되돌린다
      rest += dt;
      if (self >= 0) {
        self += dt;
        drawn += dt * .7; went += dt * .3; nodV += dt * .5;
        if (self > 1) { self = -1; tug = 0; }
      }
      if (went > .22) go = true;
      speed = go && s < 1 ? Math.max(ease(speed, .3, 1.4, dt), speed * Math.exp(-dt * 1.25)) : speed * Math.exp(-dt * 1.25);
      const back = !go && !tug && s > 0 ? .011 * smooth(there ? 9 : 3.5, there ? 13 : 6, rest) : 0;
      s = clamp(s + (speed * .36 - back) * dt);
      if (s >= .995 && !there) { there = true; rest = 0; nodV -= .5; [392, 494, 587, 740].forEach((f, i) => place.note(f, { long: 1.9, gain: .045, wave: 'triangle', delay: i * .13 })); }
      if (s < .9) there = false;
      const z = -s * end, moving = speed * .36 - back;
      swingV += (-swing * 5.2 - swingV * .75 + Math.sin(t * .9) * .05 * kit.motion) * dt;
      swing += swingV * dt;
      nodV += (-nod * 6 - nodV * 1.1) * dt;
      nod += nodV * dt;
      swing = clamp(swing, -.2, .2); nod = clamp(nod, -.16, .16);
      car.position.set(0, cable(z), z);
      car.rotation.set(nod, 0, swing);
      wheel.rotation.x -= moving * dt * end / .3;
      eye.set(.21, -1.2, .34).applyEuler(car.rotation).add(car.position);
      camera.position.copy(eye);
      floor.mesh.position.x = eye.x;
      floor.mesh.position.z = eye.z;
      pull.position.x = camera.aspect < .85 ? .17 : .36;
      place.look([-1.05, 1.05], [-.44, .44], 66, 48, 0, -.13 + nod * .45, swing * .55);
      // 밧줄은 당긴 만큼 흐르고, 손대기 전에는 살짝 흔들려 눈에 띈다
      drawn = tug ? drawn : ease(drawn, 0, 5, dt);
      ropes.material.uniforms.lit.value = tug ? 1.35 : 1.08 + .24 * Math.sin(t * 3) * (rest > 1.5 ? 1 : 0);
      const uv = ropes.geometry.getAttribute('uv'), shift = went * 2.4 + s * 30;
      if (Math.abs(shift - (ropes.userData.shift ?? 0)) > .004) {
        const d = shift - (ropes.userData.shift ?? 0);
        for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + d);
        uv.needsUpdate = true;
        ropes.userData.shift = shift;
      }
      pull.rotation.z = -swing * .8 + Math.sin(t * 2.6) * .035 * (tug ? 0 : 1);
      pull.rotation.x = -nod * .6;
      pull.position.y = -.38 - .1 * tug * (1 - Math.exp(-drawn * 3));

      // 매는 곁을 활공하다 가끔 앞을 가로질러 다른 쪽으로 간다
      cross += dt;
      const turnAt = (cross % 15) / 15, odd = Math.floor(cross / 15) % 2 ? -1 : 1, pass = smooth(.72, 1, turnAt);
      const hx = odd * (-4.6 + 9.4 * pass), hz = -8.2 - Math.sin(pass * Math.PI) * 3.4 + Math.sin(t * .5) * .8;
      hawk.position.set(hx, -.35 + Math.sin(t * .63) * .75 + Math.sin(pass * Math.PI) * 1.1, z + hz).add(new V(0, eye.y, 0));
      const heading = pass > 0 ? odd : Math.cos(t * .5) > -2 ? odd : 1;
      hawk.scale.x = heading;
      hawk.rotation.set(0, Math.atan2(-hx, -hz) * .5, heading * (.1 + Math.sin(t * .63 + 1.2) * .13));
      if (pass > .02 && pass < .5) flap += dt * 2.6; else if (t % 7 < 1.1) flap += dt * 2.6; else flap = 0;
      const pose = flap ? [1, 0, 2, 0][Math.floor(flap * 2) % 4] : 0;
      poses.forEach((c, i) => { c.visible = i === pose; });
      cry -= dt;
      if (cry < 0) { cry = 17; place.note(2300, { to: 1500, long: .75, gain: .02, wave: 'sawtooth', rise: .06 }); }
      gate.material.uniforms.lit.value = 1 + .1 * smooth(.85, 1, s);
      click += Math.abs(moving) * dt * end;
      if (click > .62) { click = 0; place.note(420, { to: 260, long: .05, gain: .035, wave: 'square' }); }
      wind(.03 + .014 * Math.sin(t * .4), 430 + 140 * Math.sin(t * .27));
      creak(clamp(Math.abs(moving) * .5 + Math.abs(nodV) * .04, 0, .07), 200 + 70 * Math.sin(t * 5));
      water(.03 * smooth(.3, 1, s));
    },
    task: {
      how: '밧줄을 아래로 당기세요', verb: '밧줄 당기기', kind: 'drag', to: [0, .24],
      spot: () => go || tug ? null : hand.getWorldPosition(palm),
      act() { place.touch(); place.face(); tug = 1; self = 0; place.note(120, { to: 84, long: .14, gain: .08, wave: 'triangle' }); },
      far: () => go ? clamp(.25 + s * 2.2) : went,
    } satisfies Task,
    dispose: place.dispose,
  };
}
