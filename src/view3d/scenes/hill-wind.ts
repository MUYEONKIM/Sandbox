import { Group, Mesh, Vector3 as V, type BufferGeometry, type ShaderMaterial } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { clamp, ease, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', ['far', 'ground', 'cog', 'flowers', 'cloud', 'oak', 'poplar', 'farm', 'sheep', 'seed',
  'beam', 'cloth', 'shingle', 'thatch', 'loft'].map(n => 'wind-' + n));
export const load = art.load;

const tau = Math.PI * 2, hub = new V(0, 16, -2.5), long = 14.2, turnTime = 25;

/** 풍차 다락의 창가. 지나가는 날개를 누르면 매달려 한 바퀴 돈다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'morning', 210), { scene, camera } = kit, { u } = place;
  u.sunDir.value.set(-.55, .6, .45).normalize();
  u.thick.value = .62;
  const sky = place.dome('wind-far', { arc: 1.9 });
  sky.veil.value = .25;

  // 들판. 뒤에서 해가 비쳐 풍차의 그림자가 꽃밭 위를 돈다
  const land = place.ground('wind-ground', 64, 62, 128, `
    vec2 q=(w.xz-vec2(4.,-34.))/vec2(1.,1.55);float s=length(q),a=atan(q.x,-q.y)-spin;
    float arm=abs(mod(a+.7854,1.5708)-.7854)*s;
    float dark=step(s,15.)*step(arm,s<2.?2.:1.1)+step(abs(w.x-4.),2.6-(w.z+34.)*-.01)*step(-34.,w.z);
    k*=1.-.34*min(1.,dark);`, { spin: { value: 0 } });
  const rand = seed(91);
  const free = (x: number, z: number) => Math.abs(x) > 5 || z < -24;
  for (let i = 0; i < 26; i++) {
    const r = 20 + rand() * 78, a = (rand() - .5) * 2.7, x = Math.sin(a) * r, z = -Math.cos(a) * r - 3;
    if (!free(x, z)) continue;
    const c = place.stand(i % 5 < 3 ? 'wind-oak' : 'wind-poplar', i % 5 < 3 ? 5 + rand() * 2.5 : 8 + rand() * 3, new V(x, -.2, z), { sway: .012 });
    c.rotation.y = a * -.8;
  }
  for (const [x, z, h] of [[-24, -40, 9], [30, -56, 9.5], [6, -92, 10]]) {
    const c = place.stand('wind-farm', h, new V(x, -.3, z), { ember: place.night ? 1 : 0 });
    c.rotation.y = -Math.atan2(x, -z) * .8;
    if (place.night) place.glow(0xffb45a, 7, new V(x, 2.6, z + .6));
  }
  const flock = Array.from({ length: 7 }, (_, i) => {
    const c = place.stand('wind-sheep', 1.7, new V(9 + rand() * 13, 0, -26 - rand() * 13));
    c.scale.x *= i % 2 ? 1 : -1;
    return c;
  });
  for (let i = 0; i < 16; i++) place.stand('wind-flowers', 1.6 + rand(), new V((rand() - .5) * 26, -.1, -7 - rand() * 9), { sway: .06 });
  const clouds = Array.from({ length: 5 }, (_, i) => {
    const z = -46 - i * 19, c = place.stand('wind-cloud', [5, 9, 6, 15, 10][i], new V([34, -38, 8, 62, -70][i], [31, 24, 38, 33, 46][i], z), { middle: true });
    c.scale.x *= [1.5, -1.15, 1.7, 1.2, -1.6][i];
    return { c, speed: 1.5 + rand() };
  });

  // 다락: 널벽, 굵은 창틀, 열린 덧문, 천천히 도는 톱니바퀴
  const loft = new Solid(), y0 = 7, w = 1.55, sill = 7.95, head = 10.35;
  loft.box('wind-loft', -3.2, 9, 0, 6.4 - w * 2 + .1, 6, .3, { scale: .5 });
  loft.box('wind-loft', 3.2, 9, 0, 6.4 - w * 2 + .1, 6, .3, { scale: .5 });
  loft.box('wind-loft', 0, (y0 + sill) / 2 - .1, 0, w * 2 + .2, sill - y0 + .2, .3, { scale: .5 });
  loft.box('wind-loft', 0, 11.4, 0, w * 2 + .2, 2.1, .3, { scale: .5 });
  for (const s of [-1, 1]) {
    loft.box('wind-beam', s * (w + .08), 9.15, .04, .26, 2.8, .5, { scale: .7 });
    loft.box('wind-loft', s * 4.6, 9, 2.5, .3, 6, 6, { scale: .5 });
    // 바깥으로 열린 덧문
    loft.at.makeRotationY(s * -.62).setPosition(s * (w + .12), 9.15, -.2);
    loft.box('wind-shingle', s * .62, 0, -.02, 1.2, 2.35, .09, { scale: .55 });
    for (const y of [-.8, .8]) loft.box('wind-beam', s * .62, y, .06, 1.16, .16, .08, { scale: .8, turn: true });
    loft.at.identity();
    loft.beam('wind-beam', new V(s * 4.4, 8, .3), new V(s * 2.4, 11.6, .3), .22, .24, { scale: .7 });
    loft.beam('wind-beam', new V(s * 4.5, 10.2, 5), new V(s * .2, 12.1, -.4), .24, .26, { scale: .7 });
  }
  loft.box('wind-beam', 0, sill - .02, .08, w * 2 + .7, .2, .7, { scale: .7, turn: true, tint: 1.15 });
  loft.box('wind-beam', 0, head + .1, .06, w * 2 + .7, .28, .54, { scale: .7, turn: true });
  loft.box('wind-loft', 0, y0 - .1, 2.6, 9, .2, 6, { scale: .5 });
  for (const s of [-1, 1]) loft.quad('wind-thatch', [new V(s * 4.7, 10.2, -1), new V(s * 4.7, 10.2, 6), new V(0, 12.4, 6), new V(0, 12.4, -1)], [0, 0, 3, 2], .75);
  // 처마의 짚
  for (let i = 0; i < 9; i++) loft.box('wind-thatch', -2.6 + i * .65, 11.32 + (i % 2) * .07, -.62, .7, .8, .3, { scale: .8, tint: 1.05 });
  const inside = loft.group(place);
  scene.add(inside);
  u.lamp.value.fromArray(place.night ? [1.5, .95, .5] : [.36, .32, .28]);
  u.lampAt.value.set(1.2, 9.7, 1.2);
  u.fall.value = .12;
  const pots: Mesh[] = [];
  const cog = place.stand('wind-cog', 2.7, new V(3.1, 9.2, .85), { middle: true, outside: false }), small = place.stand('wind-cog', 1.5, new V(3.05, 7.25, .8), { middle: true, outside: false });
  if (place.night) for (const c of [cog, small]) c.material.uniforms.lit.value = .62;
  for (const [x, h] of [[-1.2, .72], [1.32, .6]]) {
    const pot = place.stand('wind-flowers', h, new V(x, sill + .06, -.12), { sway: .05 });
    pot.material.uniforms.thick = { value: 0 };
    pots.push(pot);
  }
  place.motes(70, new V(6, 3, 4), { at: new V(0, 9, 2), color: 0xffe6b0, alpha: .55, size: .02, sway: .3, add: true });

  // 날개 넷
  const mill = new Group();
  mill.position.copy(hub);
  scene.add(mill);
  const one = new Solid();
  one.box('wind-beam', 0, long / 2, 0, .36, long, .3, { scale: .55 });
  const from = 2.3, bars = 10, gap = (long - from - .25) / bars, left = -.55, wide = 1.75;
  for (const x of [left, wide]) one.box('wind-beam', x, from + (long - from) / 2, 0, .15, long - from, .15, { scale: .8 });
  one.box('wind-beam', (wide + .18) / 2 + .1, from + (long - from) / 2, .03, .09, long - from, .09, { scale: .8 });
  for (let i = 0; i <= bars; i++) {
    const y = from + .1 + i * gap;
    one.box('wind-beam', (left + wide) / 2, y, .1, wide - left + .3, .14, .11, { scale: .8, turn: true, tint: 1.12 });
    one.box('wind-beam', 0, y, .13, .46, .3, .16, { tint: .75, scale: .8 });
    if (i < bars && i !== 3) {
      const torn = i === 6 ? .62 : 1, p = (x: number, k: number, z: number) => new V(x, y + gap * k, z), u0 = (i * .31) % 1;
      const mid = (.2 + wide) / 2;
      one.quad('wind-cloth', [p(.2, .02, -.05), p(mid, .02, -.2), p(mid, torn, -.24), p(.2, .98, -.05)], [u0, 0, u0 + .5, 1], 1.1, .85);
      one.quad('wind-cloth', [p(mid, .02, -.2), p(wide, .02, -.05), p(wide, .98, -.05), p(mid, torn, -.24)], [u0 + .5, 0, u0 + 1, 1], 1, .8);
    }
  }
  const first = one.group(place, { 'wind-cloth': { glow: .1 } }), sails: Group[] = [];
  for (let i = 0; i < 4; i++) {
    const g = new Group();
    for (const m of first.children as Mesh<BufferGeometry, ShaderMaterial>[]) {
      const name = m.material;
      const copy = new Mesh(m.geometry, i ? name.clone() : name);
      // 복제한 재질도 빛과 시간은 함께 쓴다
      if (i) copy.material.uniforms = { ...name.uniforms, lit: { value: 1 } };
      g.add(copy);
    }
    g.rotation.z = -i * tau / 4;
    mill.add(g);
    sails.push(g);
  }
  const heart = new Solid();
  heart.at.makeRotationX(Math.PI / 2);
  heart.lathe('wind-beam', [[.001, -.75], [.5, -.72], [.95, -.4], [.95, .35], [.55, .5], [.5, 6]], { seg: 10, around: 4, up: .6 });
  heart.lathe('wind-beam', [[.97, -.3], [1.03, -.28], [1.03, -.12], [.97, -.1]], { seg: 10, tint: .45 });
  heart.lathe('wind-beam', [[.97, .1], [1.03, .12], [1.03, .28], [.97, .3]], { seg: 10, tint: .45 });
  scene.add(Object.assign(heart.group(place), {}));
  const spindle = scene.children[scene.children.length - 1];
  spindle.position.copy(hub);

  const seeds = place.motes(54, new V(15, 10, 15), { name: 'wind-seed', size: .75, alpha: 0, sway: 1.2, speed: new V(1.6, .35, .5), follow: true });

  const rest = new V(0, 9.15, 2.35), at = rest.clone(), here = new V();
  let angle = 2.6, riding = -1, wanted = false, more = false, blend = 0, turned = 0, chord = false, creak = 0, gone = 0;
  place.grab(null, {
    move(dx, dy) { kit.yaw += dx * 2.2; kit.pitch += dy * 2.2; },
    up(tapped) {
      if (!tapped) return;
      if (kit.acted) return act();
      if (riding >= 0) { more = true; seeds.uniforms.alpha.value = 1; place.note(520, { to: 780, long: .5, gain: .04, wave: 'triangle' }); }
      else { wanted = true; place.note(150, { to: 105, long: .16, gain: .1, wave: 'triangle' }); }
    },
  });
  const wind = place.noise('bandpass', 420, .5), cloth = place.noise('lowpass', 300, .8);
  const near = new V(0, 9.5, -1);
  let topped = false;
  const phaseOf = (i: number) => ((angle + i * tau / 4) % tau + tau) % tau;
  const blade = new V(0, 9.5, -1);
  let gust = -1;
  function act() {
    if (gust >= 0) return;
    place.touch();
    gust = 0;
    seeds.uniforms.alpha.value = 1;
    place.note(150, { to: 520, long: 1, gain: .045, rise: .3 });
  }
  return {
    guide: { how: '날개를 눌러 돌리세요', verb: '날개 돌리기', spot: () => gust < 0 ? blade : null, act },
    update(_: number, dt: number) {
      place.update(dt);
      if (gust >= 0) {
        if (gust < 1.25 && gust + dt >= 1.25) kit.acted?.();
        gust += dt;
      }
      const t = u.time.value;
      // 뒷산에서는 누르면 날개가 곧 와서 태우고, 꼭대기에 한 번 오른 뒤에는 계속 탄다
      const hurry = kit.acted ? 1 : riding < 0 && wanted ? 2.4 : riding >= 0 && !topped ? 1.4 : 1;
      const extra = dt * tau / turnTime * (hurry - 1);
      angle += extra;
      if (riding >= 0) turned += extra;
      if (!kit.acted && topped && riding >= 0) more = true;
      // 꼭대기에서 잠깐 머문다
      const own = riding >= 0 ? phaseOf(riding) : 0, off = Math.min(own, tau - own);
      const pace = riding >= 0 && blend > .9 ? 1 - .955 * Math.exp(-((off / .055) ** 2)) : 1;
      const step = dt * tau / turnTime * pace * (gust < 0 ? 1 : 1 + 4 * smooth(0, .55, gust) * smooth(3, 1, gust));
      angle += step;
      mill.rotation.z = -angle;
      spindle.rotation.z = -angle;
      land.uniforms.spin.value = -angle;
      cog.rotation.z = angle * 2.4;
      small.rotation.z = -angle * 4.3;
      if (wanted && riding < 0 && blend < .05) for (let i = 0; i < 4; i++) {
        const p = phaseOf(i);
        if (p > Math.PI - .3 && p < Math.PI + .12) { riding = i; turned = 0; wanted = more = chord = false; }
      }
      if (riding >= 0) {
        turned += step;
        if (turned > tau - .1) { if (more) { more = false; turned -= tau; chord = false; } else riding = -1; }
      }
      const p = riding >= 0 ? phaseOf(riding) : Math.PI;
      if (riding >= 0) gone = p;
      blend = ease(blend, riding >= 0 ? 1 : 0, riding >= 0 ? 1.9 : 1.6, dt);
      const s = smooth(0, 1, blend), far = 7.4 + 3.4 * smooth(.2, 1.4, Math.min(turned, tau - turned));
      const f = riding >= 0 ? p : gone || Math.PI;
      here.set(Math.sin(f) * far + Math.cos(f) * -1.2, Math.cos(f) * far + Math.sin(f) * 1.2, 1.75).add(hub);
      at.lerpVectors(rest, here, s);
      at.z += Math.sin(s * Math.PI) * -.5;
      at.y += Math.sin(t * 1.3) * .02;
      camera.position.copy(at);
      // 벽을 지날 때 다락은 등 뒤에 있다
      inside.visible = cog.visible = small.visible = s < .55;
      for (const pot of pots) pot.visible = s < .55;
      for (const [i, g] of sails.entries()) {
        const near = Math.max(0, 1 - Math.abs(phaseOf(i) - Math.PI) / .55), glow = s < .5 && !wanted ? near * (.16 + .16 * Math.sin(t * 4)) : 0;
        for (const m of g.children as Mesh<BufferGeometry, ShaderMaterial>[]) m.material.uniforms.lit.value = 1 + glow;
      }
      const top = Math.exp(-((off / .5) ** 2)) * (riding >= 0 ? 1 : 0);
      if (top > .8 && !chord) { chord = true; kit.acted?.(); [523, 659, 784, 1047].forEach((n, i) => place.note(n, { long: 2.6, gain: .035, wave: 'triangle', delay: i * .2, rise: .2 })); }
      seeds.uniforms.alpha.value = ease(seeds.uniforms.alpha.value, clamp(.25 + top * .8 + s * .25), 1.2, dt);
      if (riding >= 0 && turned > 3) topped = true;
      seeds.speed.set(1.6 + top * 1.6, .35 + top * .5, .5);
      place.look([-1.05, 1.05], [-.44, .44], 64, 46, Math.sin(f) * .34 * s, (-.05 - .3 * smooth(-.4, 1, Math.cos(f))) * s, (Math.sin(f) * .05 + Math.sin(t * .9) * .012) * s);
      for (const { c, speed } of clouds) { c.position.x += speed * dt * kit.motion; if (c.position.x > 105) c.position.x = -105; }
      flock.forEach((c, i) => { c.rotation.z = Math.sin(t * .7 + i * 2) > .8 ? .05 : 0; });
      wind(.015 + .05 * s * (.5 + .5 * smooth(6, 27, at.y)), 360 + 360 * smooth(6, 27, at.y) + 80 * Math.sin(t));
      cloth(.03 * s + .015, 220 + 60 * Math.sin(t * 2.1));
      creak -= dt * pace;
      if (creak < 0) { creak = 3.1; if (place.touched) place.note(96, { to: 71, long: .5, gain: .025, wave: 'sawtooth', rise: .12 }); }
      if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { set(a: number) { if (riding < 0) { riding = 0; blend = 1; } const d = a - phaseOf(riding); angle += d; turned = ((a - Math.PI) % tau + tau) % tau; } } });
    },
    task: {
      how: '날개를 눌러 올라타세요', verb: '날개 타기', kind: 'tap',
      spot: () => wanted || riding >= 0 ? null : near,
      act() { place.touch(); place.face(); wanted = true; place.note(150, { to: 105, long: .16, gain: .1, wave: 'triangle' }); },
      far: () => topped ? 1 : riding >= 0 ? .1 + .85 * clamp(turned / Math.PI) : wanted ? .05 : 0,
    } satisfies Task,
    dispose: place.dispose,
  };
}
