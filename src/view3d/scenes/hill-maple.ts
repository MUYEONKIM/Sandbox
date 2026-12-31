import { Vector3 as V, Vector2 } from 'three';
import type { Kit } from '../viewer';
import { pictures } from './arts';
import { clamp, ease, hill, smooth, Solid } from '../kit/hill';
import { seed } from '../kit/model';
import type { Task } from '../scenes';

export const view = 'seat', leave = '그만 보기';
const art = pictures('hill', [...['far', 'tree', 'pile', 'lantern', 'branch', 'leaves'].map(n => 'maple-' + n), 'mist-stone', 'grass', 'mist-rock']);
export const load = art.load;

const steps = 13, deep = .52, high = .21, half = 1.55, foot = -1.1;
const last = foot - steps * deep, summit = steps * high;
/** 그 자리의 바닥 높이: 가운데는 돌계단, 양옆은 비탈 */
const floor = (x: number, z: number) => {
  const slope = clamp((foot - z) / deep, 0, steps), step = z > foot ? 0 : Math.min(steps, Math.floor((foot - z) / deep) + 1);
  const side = Math.abs(x) - half;
  return side < 0 ? step * high : slope * high + .16 + Math.min(1.4, side * .3) + .07 * Math.sin(x * 2.1 + z * 1.7);
};
const N = 2600, G = 4.2;

/** 단풍 쌓인 돌계단. 손으로 허공을 쓸면 바람이 일어 잎이 날아가고, 드러난 계단으로 꼭대기까지 올라간다 */
export function build(kit: Kit) {
  const place = hill(kit, art, 'morning', 85), { scene, camera } = kit, { u } = place, rand = seed(91);
  const dark = place.night;
  // 전경은 계단 중턱에서 멈춰 남은 계단과 숲을 함께 보여 준다.
  const count = kit.acted ? steps : 6, duration = kit.acted ? 9 : 5;
  const stop = kit.acted ? last - 1.15 : foot - count * deep;
  u.sunDir.value.set(.4, .8, .3).normalize();
  u.lamp.value.set(1.3, .78, .36).multiplyScalar(dark ? 1 : .3);
  u.lampAt.value.set(0, 2.2, -3.4);
  u.fall.value = .14;
  place.dome('maple-far', { arc: 1.75, lift: .06 });

  const stair = new Solid();
  for (let i = 0; i < steps; i++) {
    const n = 3, w = half * 2 / n;
    for (let k = 0; k < n; k++) stair.box('mist-stone', -half + w * (k + .5), (i + 1) * high - .16, foot - deep * (i + .5) + .02, w - .02, .32, deep + .06, { scale: .55, bevel: .035, shift: (i * .37 + k * .29) % 1, tint: new V(1.4, 1.34, 1.24).multiplyScalar(.94 + .1 * Math.sin(i * 5.1 + k * 3.3)) });
  }
  for (let i = -1; i < 3; i++) for (let j = 0; j < 3; j++) stair.box('mist-stone', -.52 + i * 1.04 - .52, -.05, .75 - j * .9 + .3, 1, .1, .86, { scale: .6, shift: (i * .3 + j * .4 + 1) % 1, tint: 1.4 });
  for (let i = -2; i < 2; i++) for (let j = 0; j < 4; j++) stair.box('mist-stone', .5 + i * 1.02, summit - .06, last - .45 - j * .9, 1, .12, .88, { scale: .6, shift: (i * .3 + j * .4 + 1) % 1, tint: 1.4 });
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (let j = 0; j < 17; j++) {
    const x0 = half + i * .7, z0 = 2.2 - j * .8, q = (x: number, z: number) => new V(s * x, floor(s * (x + .001), z), z);
    const c = [q(x0, z0), q(x0 + .7, z0), q(x0 + .7, z0 - .8), q(x0, z0 - .8)];
    stair.quad('grass', s > 0 ? c : [c[1], c[0], c[3], c[2]], [x0 * .42, -z0 * .42, (x0 + .7) * .42, (.8 - z0) * .42], new V(1.2, 1.02, .74));
    if (!i) stair.quad('mist-stone', [new V(s * half, floor(0, z0 - .4) - .4, z0), new V(s * half, floor(0, z0 - .4) - .4, z0 - .8), c[3], c[0]], [0, 0, .5, .4], 1);
  }
  scene.add(stair.group(place, { grass: { outside: true } }));
  // 양옆의 단풍나무와 돌등
  for (const [x, z, h, s] of [[-3.7, -2.2, 4.6, 1], [3.9, -2.9, 5, -1], [-4.3, -5.6, 5.2, -1], [4.4, -6.6, 5, 1], [-6.6, -9.5, 5.6, 1], [6.4, -10.5, 5.4, -1]] as const) place.stand('maple-tree', h, new V(x, floor(x, z) - .15, z), { sway: .03 }).scale.x *= s;
  for (const [x, z, h] of [[-2.35, -.9, .7], [2.5, -4.9, .8], [-2.3, -6.6, .6]] as const) place.stand('mist-rock', h, new V(x, floor(x, z) - .08, z));
  for (const [x, z, h] of [[2.55, -.6, .5], [-2.6, -3.9, .6], [2.7, -7.4, .6]] as const) place.stand('maple-pile', h, new V(x, floor(x, z) - .05, z));
  const lamps = ([[-1.95, -1.55], [1.95, -2.9], [-1.95, -4.4], [1.95, -5.9], [-1.95, last - .5], [1.95, last - .5]] as const).map(([x, z]) => {
    const y = floor(x, z) - .04, m = place.puff('maple-lantern', 1.32, { depth: .8, outside: true });
    m.position.set(x, y, z);
    scene.add(m);
    return { glow: place.glow(0xffb24e, .95, new V(x, y + .86, z + .2)), lit: 0 };
  });
  const twig = place.card('maple-branch', 3.4, 2.4, { sway: .03 });
  twig.position.set(-1.5, 1.95, -.75);
  scene.add(twig);
  const twig2 = place.card('maple-branch', 3, 2.1, { sway: .04 });
  twig2.position.set(1.9, summit + 1.7, last - 2.4);
  twig2.scale.x *= -1;
  scene.add(twig2);

  // 잎: 바닥에 쌓인 것은 그대로 두고 바람을 맞은 것만 셈한다
  const leaves = place.flock('maple-leaves', N, 4, 2), { spot, pose, lit } = leaves;
  const vel = new Float32Array(N * 3), life = new Float32Array(N), awake: number[] = [];
  const moving = new Uint8Array(N);
  const lay = (i: number, x: number, z: number) => { spot[i * 4] = x; spot[i * 4 + 2] = z; spot[i * 4 + 1] = floor(x, z) + .012 + (i % 40) * .0017; pose[i * 4 + 3] = 1; };
  let covered = 0;
  const onStair = (i: number) => Math.abs(spot[i * 4]) < half && spot[i * 4 + 2] > last - 1.4 && spot[i * 4 + 2] < .6;
  for (let i = 0; i < N; i++) {
    const heap = i < N * .86, z = heap ? .5 - rand() ** .9 * (.5 - last + 1.2) : 1 - rand() * 9, x = heap ? (rand() + rand() - 1) * half * 1.15 : (rand() > .5 ? 1 : -1) * (half + rand() * 2);
    spot[i * 4 + 3] = .15 + rand() * .12;
    pose[i * 4] = rand() * 6.28; pose[i * 4 + 1] = 1; pose[i * 4 + 2] = Math.floor(rand() * 8);
    lit[i] = .72 + rand() * .42;
    lay(i, x, z);
    if (onStair(i)) covered++;
  }
  const full = covered;
  leaves.push();
  const wake = (i: number) => { if (!moving[i]) { moving[i] = 1; awake.push(i); life[i] = 0; } };

  let gust = 0, dir = 0, climb = 0, climbing = false, rest = 0, sweepAt = 0, first = true;
  /** 화면에서 손이 지나간 자리의 잎을 그쪽으로 민다 */
  const sweep = (p: Vector2, dx: number, dy: number) => {
    const speed = Math.hypot(dx, dy);
    if (speed < .004) return;
    const force = Math.min(1, speed * 14), side = Math.abs(dx) < .006 ? (Math.abs(p.x) < .05 ? (rand() > .5 ? 1 : -1) : Math.sign(p.x)) : Math.sign(dx), reach = .1 + .16 * force;
    gust = Math.min(1, gust + force * .5); dir = side;
    const e = camera.matrixWorldInverse.elements, f = camera.projectionMatrix.elements, asp = camera.aspect;
    for (let i = 0; i < N; i++) {
      const x = spot[i * 4], y = spot[i * 4 + 1], z = spot[i * 4 + 2], w = -(e[2] * x + e[6] * y + e[10] * z + e[14]);
      if (w < .2) continue;
      const sx = (e[0] * x + e[4] * y + e[8] * z + e[12]) * f[0] / w, sy = (e[1] * x + e[5] * y + e[9] * z + e[13]) * f[5] / w;
      const d = Math.hypot((sx - p.x) * asp, sy - p.y) * .5;
      if (d > reach) continue;
      const k = (1 - d / reach) * force * (.6 + rand() * .7);
      wake(i);
      vel[i * 3] += side * k * (3.4 + Math.abs(dx) * 14);
      vel[i * 3 + 1] += k * (2 + rand() * 1.8);
      vel[i * 3 + 2] += (rand() - .55) * k * 2.2 - Math.max(0, dy < 0 ? -dy : 0) * 8 * k;
      life[i] = 0;
    }
    if (u.time.value - sweepAt > .28) { sweepAt = u.time.value; place.note(300 + rand() * 80, { to: 160, long: .3, gain: .02 * force, wave: 'triangle' }); }
  };
  place.grab(null, { move(dx, dy, p) { if (climbing || climb > 0) kit.yaw += dx * 1.6; sweep(p, dx, dy); } });
  // 절반쯤 쓸면 바람이 남은 잎을 마저 쓸어 간다
  const tread = new V(0, high * 5, foot - 5 * deep), broom = new Vector2();
  let bared = 0, blow = -1;
  const wind = place.noise('bandpass', 460, .5), rustle = place.noise('highpass', 2700, .6);
  if (import.meta.env.DEV) Object.assign(kit.layer, { hill: { clear() { for (let i = 0; i < N; i++) if (onStair(i)) lay(i, (rand() > .5 ? 1 : -1) * (half + .2 + rand() * 2), spot[i * 4 + 2]); leaves.push(); }, climb(v: number) { climb = v; climbing = true; } } });
  return {
    update(_: number, dt: number) {
      place.update(dt);
      const t = u.time.value, narrow = camera.aspect < .85;
      rest = place.touched ? 0 : rest + dt;
      gust = Math.max(0, gust - dt * .9);
      // 가끔 새 잎이 한 장씩 떨어진다
      if (rand() < dt * 1.6) {
        const i = Math.floor(rand() * N);
        if (!moving[i] && Math.abs(spot[i * 4]) > half + .6) { const at = camera.position.z; spot[i * 4] = (rand() - .5) * 5; spot[i * 4 + 1] = camera.position.y + 2.6; spot[i * 4 + 2] = at - 2 - rand() * 4; vel[i * 3] = vel[i * 3 + 1] = vel[i * 3 + 2] = 0; wake(i); }
      }
      for (let n = awake.length - 1; n >= 0; n--) {
        const i = awake[n], a = i * 4, b = i * 3, h = dt;
        life[i] += h;
        const drag = Math.exp(-1.7 * h), sway = Math.sin(t * 4 + i) * .9;
        vel[b] = vel[b] * drag + (sway * .7 + gust * dir * 3) * h;
        vel[b + 1] = (vel[b + 1] - G * h) * Math.exp(-2.6 * h);
        vel[b + 2] = vel[b + 2] * drag + Math.cos(t * 3.1 + i * 2) * .6 * h;
        spot[a] += vel[b] * h; spot[a + 1] += vel[b + 1] * h; spot[a + 2] += vel[b + 2] * h;
        pose[a] += (vel[b] * 1.4 + sway) * h;
        pose[a + 1] = Math.cos(t * 5 + i * 1.3) * .9 + .1;
        pose[a + 3] = ease(pose[a + 3], 0, 8, h);
        const ground = floor(spot[a], spot[a + 2]) + .012;
        if (spot[a + 1] <= ground && life[i] > .12) {
          if (Math.abs(vel[b]) > .9) { spot[a + 1] = ground + .01; vel[b + 1] = .5 + rand() * .4; vel[b] *= .8; continue; }
          spot[a + 1] = ground + (i % 40) * .0017;
          pose[a + 3] = 1; pose[a + 1] = 1;
          moving[i] = 0;
          awake[n] = awake[awake.length - 1];
          awake.pop();
        }
      }
      if (awake.length || first) { leaves.push(); first = false; }
      covered = 0;
      for (let i = 0; i < N; i++) if (onStair(i)) covered++;
      const bare = 1 - covered / full;
      bared = Math.max(bared, bare);
      if (bare > .4 && blow < 0 && !climbing) blow = 0;
      if (blow >= 0 && !climbing) {
        blow += dt;
        const side = Math.floor(blow * 7) % 2 ? 1 : -1;
        sweep(broom.set(side * (.04 + .3 * (blow * 1.7 % 1)), -.75 + 1.05 * (blow * .8 % 1)), side * .07, 0);
      }
      lamps.forEach((l, i) => {
        const on = bare > .22 + i * .1 || climbing;
        if (on && l.lit < .01) { l.lit = .02; place.bell([523, 587, 659, 784, 880, 1047][i], .03); }
        l.lit = ease(l.lit, on ? 1 : 0, 2, dt);
        l.glow.power.value = l.lit * (dark ? .95 : .7) * (1 + .07 * Math.sin(t * 8 + i * 2));
      });
      // 계단이 드러나면 한 걸음씩 올라간다
      if (bare > .8 && !climbing && !place.holding) {
        climbing = true;
        if (!kit.acted) place.face(-.2, 0);
      }
      const before = climb;
      if (climbing) climb = Math.min(1, climb + dt / duration);
      const go = smooth(0, 1, climb), z = (narrow ? 1.5 : 1.05) + (stop - (narrow ? 1.5 : 1.05)) * go, walk = go > 0 && go < 1 ? 1 : 0;
      if (walk && Math.floor(climb * count) !== Math.floor(before * count)) place.note(130, { to: 80, long: .08, gain: .045, wave: 'triangle' });
      camera.position.set(0, 1.58 + clamp((foot - z + .2) / deep, 0, steps) * high * (z < foot + .2 ? 1 : 0) + Math.abs(Math.sin(climb * count * Math.PI)) * .025 * walk, z);
      place.look([-1.05, 1.05], [-.36, .36], 62, 46, 0, .07 * (1 - go) - .02 * go);
      u.lampAt.value.set(0, camera.position.y + .6, z - 3.4);
      twig.material.uniforms.sway.value = .03 + gust * .1;
      wind(.028 + gust * .08, 380 + gust * 380 + 60 * Math.sin(t * .5));
      rustle(Math.min(.05, awake.length * .00018) + .003, 2600);
      if (rest > 2.5 && rest % 4 < dt) { gust = .35; dir = 1; }
    },
    task: {
      how: '계단의 낙엽을 옆으로 쓸어 내세요', verb: '낙엽 쓸기', kind: 'rub', r: .13,
      spot: () => blow >= 0 || climbing ? null : tread,
      act() { place.touch(); place.face(); blow = 0; },
      far: () => climbing ? 1 : Math.min(.95, bared),
    } satisfies Task,
    dispose: place.dispose,
  };
}
