import { Mesh, Vector2, Vector3 as V, type ShaderMaterial } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { clamp, ease, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'lie', 'doze', 'stand', 'lamb', 'oak', 'gate', 'flower'].map(n => 'hill-' + n), 'grass', 'mist-rock']);
export const load = art.load;

const rise = (x: number, z: number) => .16 * Math.sin(x * .55 + 1) + .12 * Math.sin(z * .7 + x * .3) - .03 * Math.max(0, -z - 3) ** 1.25;

/** 언덕의 풀밭에 앉았다. 곁에 엎드린 양의 털을 쓰다듬으면 눈을 감고, 다른 양들도 하나씩 다가온다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'morning', 100), { scene, camera } = kit, { u } = place, rand = seed(37);
  const dark = place.night;
  u.sunDir.value.set(-.45, .75, .35).normalize();
  if (!dark) u.amb.value.multiplyScalar(1.12);
  place.dome('hill-far', { arc: 1.85, lift: -.07 });

  const land = new Solid(), p = (x: number, z: number) => new V(x, rise(x, z), z);
  for (let i = -15; i < 15; i++) for (let j = 0; j < 22; j++) {
    const x = i * 1.1, z = 2.4 - j * 1.1, tone = 1.42 + .12 * Math.sin(x * .8 + z * .5);
    land.quad('grass', [p(x, z), p(x + 1.1, z), p(x + 1.1, z - 1.1), p(x, z - 1.1)], [x * .4, -z * .4, (x + 1.1) * .4, (1.1 - z) * .4], tone);
  }
  scene.add(land.group(place, { grass: { outside: true } }));
  const oak = place.stand('hill-oak', 8.6, new V(-6.8, rise(-6.8, -9.5) - .3, -9.5));
  place.stand('hill-gate', 1.75, new V(5.6, rise(5.6, -7.6) - .08, -7.6));
  place.stand('hill-gate', 1.75, new V(8.4, rise(8.4, -8) - .1, -8)).scale.x *= -1;
  place.stand('mist-rock', .8, new V(3.1, rise(3.1, -4.3) - .08, -4.3));
  const tufts: { at: V; h: number; flip?: boolean }[] = [];
  for (let i = 0; i < 64; i++) {
    const z = -1.5 - rand() ** 1.5 * 14, x = (rand() - .5) * (4 - z * 1.7);
    if (Math.abs(x - .1) < 1.35 && z > -3.6) continue;
    tufts.push({ at: new V(x, rise(x, z) - .05, z), h: .5 + rand() * .5, flip: rand() > .5 });
  }
  tufts.push({ at: new V(-1.35, rise(-1.35, -1.3) - .06, -1.3), h: .62 }, { at: new V(1.5, rise(1.5, -1.4) - .06, -1.4), h: .7, flip: true });
  tufts.sort((a, b) => a.at.z - b.at.z);
  place.crowd('hill-flower', tufts, { sway: .05 });

  // 곁의 양. 손이 닿은 털이 눌리고 손을 따라 눕는다
  const home = new V(.12, rise(.12, -1.62) - .04, -1.62), size = 1.02;
  const sheep = place.puff('hill-lie', size, { depth: .3, rows: 46, seg: 30, soft: 9 });
  // 턱 아래처럼 폭이 갑자기 줄어드는 줄에서 빛이 가로로 갈라지지 않게, 몸 전체를 하나의 완만한 언덕으로 부풀린다
  const body = sheep.geometry.getAttribute('position'), slope = sheep.geometry.getAttribute('normal'), n = new V();
  for (let i = 0; i < body.count; i++) {
    const x = body.getX(i) / .8, y = (body.getY(i) - .42) / .72, z = Math.sqrt(Math.max(.06, 1 - x * x * .8 - y * y * .8));
    n.set(x * .62, y * .72 + .12, .5 + z * .5).normalize();
    body.setZ(i, z * .24);
    slope.setXYZ(i, n.x, n.y, n.z);
  }
  const fur = { hand: { value: new V(0, 0, 0) }, press: { value: 0 }, nap: { value: new Vector2() } };
  const soften = (m: Mesh) => {
    const mat = m.material as ShaderMaterial;
    Object.assign(mat.uniforms, fur);
    mat.vertexShader = mat.vertexShader.replace('attribute vec3 paint;', 'attribute vec3 paint;uniform vec3 hand;uniform float press;uniform vec2 nap;varying float near;')
      .replace('vec4 q=modelMatrix*vec4(p,1.);', 'vec2 o=p.xy-hand.xy;near=exp(-dot(o,o)*26.)*press;p-=normal*near*.055;p.xy+=nap*near*.06;vec4 q=modelMatrix*vec4(p,1.);');
    mat.fragmentShader = mat.fragmentShader.replace('varying vec2 v;', 'varying vec2 v;varying float near;uniform vec2 nap;').replace('vec4 t=cut(map,v);', 'vec4 t=cut(map,v-nap*near*.012);').replace('k*=lit;', 'k*=lit*(1.-near*.1);');
  };
  soften(sheep);
  sheep.position.copy(home);
  scene.add(sheep);
  const open = place.texture('hill-lie'), shut = place.texture('hill-doze'), wool = sheep.material.uniforms;
  const grip = place.handle(1.62, 1.1, .7);
  grip.position.copy(home).add(new V(0, .46, .1));
  scene.add(grip);

  // 다가올 친구들: 양 셋과 뛰노는 새끼 양
  const friends = ([[-7, -15, -1.75, -3.15, 1.22, 1], [9, -17, 1.95, -3.5, 1.18, -1], [-2, -21, -.55, -5.1, 1.2, 1]] as const).map(([x0, z0, x1, z1, h, face], i) => {
    const m = place.stand('hill-stand', h, new V(x0, 0, z0)), w = m.scale.x;
    return { m, w, from: new V(x0, 0, z0), to: new V(x1, 0, z1), at: new V(x0, 0, z0), face, go: false, pace: 0, i, turn: x1 > x0 ? 1 : -1 };
  });
  const lamb = place.stand('hill-lamb', .74, new V(-14, 0, -8)), lw = lamb.scale.x;
  const fluff = place.motes(70, new V(12, 4.5, 11), { at: new V(0, 1.7, -4.5), color: dark ? 0xffe39a : 0xffffff, alpha: .8, size: dark ? .035 : .045, sway: .6, speed: new V(.32, .08, .05), add: !!dark });

  let joy = 0, rub = 0, doze = 0, held = false, hop = -1, hopping = 0, bleat = 6, tinkle = 0, rest = 0, last = 0;
  const local = new V(), nap = new Vector2(), fleece = home.clone().add(new V(0, .56, .2));
  // 조금 쓰다듬으면 다른 양들도 마저 모여든다
  let pet = 0, self = -1;
  const baa = (f: number, gain = .02) => { for (let i = 0; i < 5; i++) place.note(f * (1 - i * .025), { long: .13, gain, wave: 'sawtooth', delay: i * .085, rise: .02 }); };
  const jingle = (gain = .03) => { place.bell(2100, gain); place.bell(2520, gain * .6, .07); };
  const stroke = (at: Vector2) => {
    place.reachTo(at, home.z + .2, local);
    local.sub(home);
    fur.hand.value.set(clamp(local.x, -.72, .72), clamp(local.y, .05, 1), 0);
  };
  place.grab(grip, {
    down(_at, at) { held = true; stroke(at); jingle(.018); },
    move(dx, dy, at) {
      stroke(at);
      const d = Math.hypot(dx, dy);
      nap.set(clamp(dx * 40, -1, 1), clamp(-dy * 40, -1, 1));
      rub = Math.min(1, rub + d * 6);
      pet += d;
      joy = Math.min(1, joy + d * .16);
    },
    up() { held = false; },
  });
  place.grab(null, { move(dx, dy) { kit.yaw += dx * 1.9; kit.pitch += dy * 1.7; } });
  const breeze = place.noise('bandpass', 520, .5), brush = place.noise('highpass', 2100, .7);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { joy(v: number) { joy = v; }, near() { joy = 1; for (const f of friends) { f.go = true; f.at.copy(f.to); } hop = .45; }, } });
  return {
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, narrow = camera.aspect < .85;
      rest = place.touched ? 0 : rest + dt;
      if (self >= 0) {
        self += dt;
        pet += dt * .5;
        rub = .8;
        fur.hand.value.set(Math.sin(self * 6) * .4, .55, 0);
        nap.set(Math.sign(Math.cos(self * 6)), .2);
        if (self > 2.4) { self = -1; held = false; }
      }
      if (pet > 1) joy = Math.min(1, joy + dt * .5);
      rub = Math.max(0, rub - dt * 2.2);
      fur.press.value = ease(fur.press.value, held ? 1 : 0, held ? 10 : 4, dt);
      fur.nap.value.lerp(nap, 1 - Math.exp(-10 * dt));
      nap.multiplyScalar(Math.exp(-3 * dt));
      doze = held && rub > .1 ? 1.6 : Math.max(0, doze - dt);
      const map = doze > .2 || t % 5.2 < .14 ? shut : open;
      if (wool.map.value !== map) wool.map.value = map;
      const calm = 1 + Math.sin(t * 1.5) * .008;
      sheep.scale.set(1 + (1 - calm) * .6, calm, 1 + Math.sin(t * 1.5) * .02);
      sheep.rotation.z = Math.sin(t * 1.1) * .004 + rub * Math.sin(t * 9) * .003;
      wool.lit.value = 1.08 + (rest > 1 ? .07 + .07 * Math.sin(t * 2.4) : 0);

      friends.forEach((f, i) => {
        if (!f.go && joy > .2 + i * .22) { f.go = true; baa(390 - i * 45, .016); }
        const d = f.go ? f.at.distanceTo(f.to) : 0;
        f.pace = ease(f.pace, f.go ? clamp(d * .9, 0, 2.1) : 0, 3, dt);
        if (d > .02) f.at.addScaledVector(local.copy(f.to).sub(f.at).normalize(), Math.min(d, f.pace * dt));
        const step = Math.abs(Math.sin(t * 6.5 + i)) * Math.min(1, f.pace), graze = d < .1 || !f.go ? Math.max(0, Math.sin(t * .4 + i * 2.2)) : 0;
        f.m.position.set(f.at.x, rise(f.at.x, f.at.z) - .05 + step * .06, f.at.z);
        f.m.rotation.z = Math.sin(t * 6.5 + i) * .03 * Math.min(1, f.pace) - graze * .035 * f.face;
        f.m.scale.x = f.w * (f.pace > .25 ? f.turn : f.face);
      });
      if (joy > .82 && hop < 0) { hop = 0; baa(640, .014); }
      if (hop >= 0) {
        // 새끼 양은 앞뒤 풀밭을 뛰어 돈다
        hop += dt * .075;
        const a = hop * Math.PI * 2, x = Math.sin(a) * 3.5 * clamp(camera.aspect * .62, .5, 1), z = -4.4 - Math.cos(a * 1) * 1.5, beat = hop * 34, jump = Math.abs(Math.sin(beat));
        const come = smooth(0, .12, hop);
        lamb.position.set(x - (1 - come) * 10, rise(x, z) + jump * .42 - .04, z);
        lamb.rotation.z = Math.cos(beat) * Math.sign(Math.sin(beat)) * .22;
        lamb.scale.x = lw * (Math.cos(a) >= 0 || come < 1 ? 1 : -1);
        const n = Math.floor(beat / Math.PI);
        if (n !== hopping) { hopping = n; place.note(170, { to: 90, long: .09, gain: .035, wave: 'triangle' }); }
      }
      bleat -= dt;
      if (bleat < 0) { bleat = 9 + rand() * 9; if (joy > .2) baa(330 + rand() * 120, .009); }
      tinkle -= dt;
      if (held && rub > .5 && tinkle < 0) { tinkle = .9 + rand() * .8; jingle(.013); }
      if (joy >= 1 && last < 1) [523, 659, 784, 1047].forEach((f, i) => place.note(f, { long: 2.8, gain: .035, wave: 'triangle', delay: i * .2, rise: .15 }));
      last = joy;
      oak.material.uniforms.sway.value = .05;
      fluff.uniforms.alpha.value = .5 + joy * .35;
      camera.position.set(0, 1.12 + rise(0, 0), narrow ? 1.25 : .62);
      place.look([-1.1, 1.1], [-.4, .34], 58, 42, 0, -.02);
      breeze(.028 + .016 * Math.sin(t * .45), 420 + 160 * Math.sin(t * .27));
      brush(held ? clamp(rub * .03, 0, .03) : 0, 1900 + rub * 700);
    },
    task: {
      how: '양을 쓰다듬으세요', verb: '쓰다듬기', kind: 'rub', r: .08,
      spot: () => pet > 1 || self >= 0 ? null : fleece,
      act() { place.touch(); place.face(); held = true; self = 0; jingle(.018); },
      far: () => hop > .08 ? 1 : pet > 1 ? .7 + joy * .25 : pet * .7,
    } satisfies Task,
    dispose: place.dispose,
  };
}
