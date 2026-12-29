import { runBack } from '../../play/trip/runBack';
import { seed } from '../kit/model';
import type { Kit } from '../viewer';
import { creak, shine, thud } from './trip-sound';
import { around, blur, ease, figure, frame, Group, Heap, light, lit, mean, Motes, part, pic, pull, shadow, show, texture, tiled, tripOf, V, visitOf, want, type Rect } from './trip-kit';

/**
 * 고른 보물상자 하나를 무릎 꿇은 눈높이로 본다(2026-12-30). 뚜껑을 위로 끌면 열리고, 그냥 두어도 1.5초 뒤에 열린다(서버의 답이 온 뒤).
 * 금빛이 눈앞까지 번진 뒤 얻은 것이 떠오르고 스스로 끝난다. 이름과 능력은 이어서 열리는 창이 보인다.
 */
export const view = 'seat';
export const leave = '';
export const grain = 0.6;

const wall = (land: string) => `trip/${runBack(land, { kind: 'chest' })}`;
export const load = (extra?: unknown) => want(['chest', 'flags', wall(visitOf(extra).land), 'trip/gear-96.png']);

/** 상자에 씌우는 빛깔과, 석상과 기둥이 어울리는 곳인지 */
const LOOK: Readonly<Record<string, readonly [tint: readonly [number, number, number], ruin: boolean]>> = {
  plain: [[1, 1, 1], true], forest: [[0.92, 1.04, 0.86], true], marsh: [[0.82, 1, 0.88], true], cliff: [[0.94, 0.95, 1.06], true],
  prism: [[1.02, 0.92, 1.14], true], cloud: [[1.05, 1.03, 1.12], true], star: [[0.84, 0.9, 1.18], false], bone: [[1.12, 1.02, 0.84], true],
  cave: [[1, 0.94, 0.88], false], abyss: [[0.72, 1.02, 1.06], true], dragon: [[0.86, 1, 1.16], false], volcano: [[1.14, 0.86, 0.78], false],
  hell: [[1.18, 0.74, 0.72], false], castle: [[0.94, 0.84, 0.98], false],
};

const EYE = 0.86;
/** 상자: 너비, 몸의 높이, 깊이, 뚜껑의 높이, 앞면의 자리 */
const W = 1.42;
const BODY = 0.83;
const DEEP = 0.86;
const LID = 0.46;
const FRONT = -1.62;
/** 저절로 열리는 때, 뚜껑이 다 열리는 때, 빛이 번지는 때, 떠올라 머무는 때(초) */
const WAIT_S = 1.5;
const OPEN_S = 1;
const RISE_S = 0.9;
const HOLD_S = 1.5;
const WIDE = 1.92;

/** 위와 양옆을 두른 어두운 바위 천장: 덩굴이 여기에 걸리고, 상자가 있는 구석이 방 안쪽으로 보인다 */
function vault(canvas: HTMLCanvasElement, tone: readonly number[]) {
  const c = canvas.getContext('2d')!;
  const rand = seed(41);
  const { width } = canvas;
  for (const [drop, shade] of [[26, 0.5], [0, 0.26]] as const) {
    c.fillStyle = `rgb(${tone.map((n) => Math.round((n * 0.8 + 0.05) * shade * 255)).join()})`;
    c.beginPath();
    c.moveTo(0, 0);
    let rough = 0;
    for (let x = 0; x < width; x += 6) {
      const side = Math.abs(x / width - 0.5) * 2;
      rough = rough * 0.86 + (rand() - 0.5) * 9;
      const y = Math.round((196 + drop + 250 * Math.max(0, side - 0.18) ** 1.5 + rough) / 3) * 3;
      c.lineTo(x, y);
      c.lineTo(x + 6, y);
    }
    c.lineTo(width, 0);
    c.fill();
  }
}

export function build(kit: Kit) {
  const { scene, camera, motion } = kit;
  let trip = tripOf(kit);
  const [tint, ruin] = LOOK[trip.land] ?? LOOK.plain;
  const rand = seed(trip.land.length * 131 + 7);
  const all = light();
  const picture = pic(wall(trip.land));
  const back = document.createElement('canvas');
  [back.width, back.height] = [1024, 460];
  const k = picture.naturalWidth / 1024;
  back.getContext('2d')!.drawImage(picture, 0, 0, 1024 * k, 460 * k, 0, 0, 1024, 460);
  const tone = mean(back, 0, 300, 1024, 160);
  vault(back, tone);
  const most = Math.max(...tone, 0.05);
  all.amb.value.setRGB(0.3 + (tone[0] / most) * 0.24, 0.3 + (tone[1] / most) * 0.24, 0.36 + (tone[2] / most) * 0.24, '');
  all.haze.value.setRGB(tone[0] * 0.5, tone[1] * 0.5, tone[2] * 0.5, '');
  all.fog.value.set(3, 8);
  all.reach.value = 0.5;
  all.fire.value.set(0, 1.05, FRONT + 0.2);
  scene.add(around(kit, all, back, { eye: EYE, span: 2.3, level: 0.86, far: 8, dim: 0.5 }));
  const floor = new Heap();
  const size = 6;
  const stone = [0, 1, 2].map((j) => 0.62 + (tone[j] / most) * 0.5) as [number, number, number];
  floor.quad([new V(-size, 0, size), new V(size, 0, size), new V(size, 0, -size), new V(-size, 0, -size)], [0.18, 0, 0.18 + size * 1.1, size * 1.1], [...stone, 0]);
  const land = floor.mesh(lit(kit, all, tiled('flags'), { edge: [3.6, 5.4] }));
  land.renderOrder = -1;
  scene.add(land);

  // ── 방의 돌과 덩굴 ──
  const paper = lit(kit, all, texture(pic('chest')));
  const c = (n: Parameters<typeof part<'chest'>>[1]) => part('chest', n);
  const room = new Heap();
  const put = (n: Parameters<typeof part<'chest'>>[1], x: number, z: number, h: number, { yaw = 0, y = 0, flip = false, dim = 0.85 } = {}) => {
    const { uv: [a, v0, b, v1], ratio } = c(n);
    room.card(flip ? [b, v0, a, v1] : [a, v0, b, v1], x, y, z, h * ratio, h, yaw, [stone[0] * dim, stone[1] * dim, stone[2] * dim, 0]);
    if (y === 0) scene.add(shadow(x, z, h * ratio * 1.25, 0.5, 0.5));
  };
  if (ruin) put('head', -2.05, -3.05, 1.95, { yaw: 0.35 });
  else put('rubble', -1.85, -2.7, 0.85, { yaw: 0.3 });
  put('column', 1.75, -3.1, 2.5, { yaw: -0.2 });
  put('drum', 1.62, -1.75, 0.5, { yaw: -0.35, flip: true });
  put('rubble', -1.5, -1.85, 0.42, { yaw: 0.3, flip: true });
  put('crystal', -1.18, -2.45, 0.42);
  put('crystal', 1.12, -2.65, 0.34, { flip: true });
  put('moss', -0.82, -0.98, 0.17, { dim: 0.8 });
  put('moss', 0.95, -1.2, 0.2, { flip: true, dim: 0.8 });
  put('vines', -0.72, -2.6, 0.78, { y: 1.5, dim: 0.7 });
  put('vines', 0.92, -2.5, 0.66, { y: 1.56, flip: true, dim: 0.6 });
  scene.add(room.mesh(paper));
  const coins = new Heap();
  for (const [x, z, h] of [[-0.42, -1.12, 0.06], [0.36, -1.02, 0.055], [0.68, -1.36, 0.05]]) coins.card(c('coins').uv, x, 0.005, z, h * c('coins').ratio, h, 0, [1.1, 1.05, 1, 0.1]);
  scene.add(coins.mesh(paper));

  // ── 상자 ──
  const skin = lit(kit, all, texture(pic('chest')));
  const wood = [tint[0], tint[1], tint[2], 0] as const;
  const chest = new Group();
  chest.position.set(0, 0, FRONT);
  const hull = new Heap();
  const front = c('front');
  // 앞면 그림의 위쪽 7%는 자물쇠의 고리다. 발톱은 양옆으로 조금 나온다
  const fh = W / front.ratio;
  hull.card(front.uv, 0, 0, 0.02, W, fh, 0, wood);
  const side = c('side').uv;
  const x = W * 0.468;
  for (const s of [-1, 1]) {
    const [near, away] = [new V(s * x, 0, 0), new V(s * x, 0, -DEEP)];
    const up = new V(0, fh * 0.985, 0);
    hull.quad(s > 0 ? [near, away, away.clone().add(up), near.clone().add(up)] : [away, near, near.clone().add(up), away.clone().add(up)], side, wood);
  }
  const inside = c('inside').uv;
  const velvet: Rect = [inside[0] + (inside[2] - inside[0]) * 0.4, inside[1] + (inside[3] - inside[1]) * 0.3, inside[0] + (inside[2] - inside[0]) * 0.6, inside[1] + (inside[3] - inside[1]) * 0.7];
  const y = BODY * 0.55;
  hull.quad([new V(-x, y, 0), new V(x, y, 0), new V(x, y, -DEEP), new V(-x, y, -DEEP)], velvet, [0.5, 0.42, 0.4]);
  hull.quad([new V(-x, 0, -DEEP), new V(x, 0, -DEEP), new V(x, BODY, -DEEP), new V(-x, BODY, -DEEP)], velvet, [0.8, 0.7, 0.6]);
  const gold = c('gold');
  hull.card(gold.uv, 0, BODY * 0.62, -DEEP * 0.45, W * 0.86, (W * 0.86) / gold.ratio, 0, [1.15, 1.08, 1, 0.45]);
  chest.add(hull.mesh(skin));
  const lid = new Group();
  lid.position.set(0, BODY, -DEEP);
  const shell = new Heap();
  const arc = (t: number, r = 1) => {
    // t: 0은 앞의 아래, 1은 뒤의 아래
    const a = t * Math.PI;
    return { y: Math.sin(a) * LID * r, z: DEEP / 2 + Math.cos(a) * (DEEP / 2 + 0.03) * r };
  };
  const outer = c('lid').uv;
  const cuts = 12;
  for (let i = 0; i < cuts; i++) {
    const [a, b] = [i / cuts, (i + 1) / cuts];
    const [p, q] = [arc(a), arc(b)];
    // 앞에서 본 그림이라 높이만큼 위로 올라간다. 뒤쪽은 거꾸로 되짚는다
    const v = (t: number) => outer[1] + (outer[3] - outer[1]) * Math.sin(t * Math.PI) * 0.99;
    const w = (t: number) => (W * 1.03 * (1 - 0.012 * Math.sin(t * Math.PI))) / 2;
    shell.quad([new V(-w(a), p.y, p.z), new V(w(a), p.y, p.z), new V(w(b), q.y, q.z), new V(-w(b), q.y, q.z)], [outer[0], v(a), outer[2], v(b)], wood);
    const [m, n] = [arc(a, 0.93), arc(b, 0.93)];
    const u = (t: number) => inside[3] - (inside[3] - inside[1]) * t;
    shell.quad([new V(-W * 0.485, m.y, m.z), new V(W * 0.485, m.y, m.z), new V(W * 0.485, n.y, n.z), new V(-W * 0.485, n.y, n.z)], [inside[0], u(a), inside[2], u(b)], [1.05, 0.95, 0.9]);
  }
  const end = c('end').uv;
  for (const s of [-1, 1]) {
    const e = W * 0.478 * s;
    shell.quad([new V(e, 0, s > 0 ? DEEP + 0.02 : -0.02), new V(e, 0, s > 0 ? -0.02 : DEEP + 0.02), new V(e, LID, s > 0 ? -0.02 : DEEP + 0.02), new V(e, LID, s > 0 ? DEEP + 0.02 : -0.02)], end, wood);
  }
  lid.add(shell.mesh(skin));
  chest.add(lid);
  scene.add(chest, shadow(0, FRONT - DEEP / 2, W * 1.5, DEEP * 1.9, 0.8));

  // ── 빛 ──
  const lock = blur(0.5, 0.5, 0xffc45a, 0);
  lock.position.set(0, fh * 0.62, FRONT + 0.05);
  const gleam = blur(1, 1, 0xffb646, 0);
  gleam.position.set(0, BODY + 0.05, FRONT - DEEP * 0.4);
  const rays = Array.from({ length: 7 }, (_, i) => {
    const one = blur(0.34 + rand() * 0.3, 2.8, 0xffc868, 0);
    const a = (i / 6 - 0.5) * 1.5;
    one.position.set(Math.sin(a) * 0.95, BODY + 0.35 + Math.cos(a) * 0.62, FRONT - DEEP * 0.35 + i * 0.004);
    one.rotation.z = -a;
    return one;
  });
  const flood = blur(1, 1, 0xffdf9a, 0);
  camera.add(flood);
  flood.position.set(0, 0, -0.2);
  flood.renderOrder = 20;
  (flood.material as { depthTest: boolean }).depthTest = false;
  const pool = blur(3.4, 2.2, 0xffa53a, 0);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.02, FRONT + 0.65);
  scene.add(lock, gleam, pool, ...rays);
  const dust = new Motes(kit, 120, 0xffd377, { drag: 0.7, sway: 0.7 });
  scene.add(dust.points);

  // ── 떠오르는 것 ──
  const prize = new Group();
  const bag = lit(kit, all, texture(pic('trip/gear-96.png')));
  const gear = figure(bag, [0, 0, 1, 1], 0.62, 0.62, [1, 1, 1, 0.8]);
  gear.position.y = -0.31;
  const crown = blur(1.5, 1.5, 0xffc55e, 0.65);
  crown.position.z = -0.06;
  const orbs = [-1, 0, 1].map((i) => {
    const g = new Group();
    g.add(blur(0.42, 0.42, 0xff9a3c, 0.62), blur(0.13, 0.13, 0xffe9b0, 1));
    g.position.x = i * 0.42;
    return g;
  });
  prize.add(crown, gear, ...orbs);
  prize.renderOrder = 8;
  scene.add(prize);

  let time = 0;
  let open = 0;
  let going = false;
  let since = 0;
  let hold = 0;
  let over = false;
  let away = 0;
  let aspect = 0;
  let tug = 0;
  function start() {
    going = true;
    since = 0;
    dress();
    trip.opened?.();
    creak(OPEN_S * 0.95, 1.15);
  }
  /** 얻은 것은 서버의 답이 온 뒤에 안다 */
  function dress() {
    const at = trip.gear?.() ?? null;
    gear.visible = !!at;
    for (const orb of orbs) orb.visible = !at;
    if (!at) return;
    const { naturalWidth: w, naturalHeight: h } = pic('trip/gear-96.png');
    show(gear, [at[0] / w, 1 - (at[1] + at[3]) / h, (at[0] + at[2]) / w, 1 - at[1] / h]);
  }
  const may = () => trip.may?.() ?? true;
  kit.grab(chest, {
    move(_dx, dy) {
      hold = Math.max(0, Math.min(1, -dy / (innerHeight * 0.26)));
    },
    end(moved) {
      if (!moved || hold > 0.15) hold = 1;
      else hold = 0;
    },
  });
  function reset() {
    trip = tripOf(kit);
    [time, open, since, hold, tug] = [0, 0, 0, 0, 0];
    going = over = false;
    kit.yaw = 0;
    kit.pitch = -0.06;
  }
  reset();
  return {
    enter: reset,
    update(_: number, dt: number) {
      if (aspect !== camera.aspect) {
        aspect = camera.aspect;
        away = (1 / frame(kit, 0.62, 50, 78) - 1) * 1.35;
        const h = 2 * 0.2 * Math.tan((camera.fov * Math.PI) / 360);
        flood.scale.set(h * camera.aspect * 2.6, h * 2.6, 1);
      }
      time += dt;
      const come = ease(time / 0.7);
      camera.position.set(0, EYE + (1 - come) * 0.22 + 0.004 * Math.sin(time * 1.3) * motion, away + (1 - come) * 0.42);
      if (!going) {
        // 답이 오기 전에는 조금만 들썩인다
        const ask = time > WAIT_S ? 1 : hold;
        tug = pull(tug, may() ? ask * 0.4 : Math.min(ask, 1) * 0.07 * (0.7 + 0.3 * Math.sin(time * 21)), dt, 90);
        open = tug;
        if (may() && ask >= 1) start();
        else if (may() && tug > 0.3) start();
      } else {
        since += dt;
        const k = since / OPEN_S;
        open = Math.max(open, tug + (1 - tug) * (k >= 1 ? 1 : 1 - (1 - k) ** 2.4));
        if (k >= 1 && since - dt < OPEN_S) thud(0.5);
        if (since > 0.32 && since - dt <= 0.32) shine();
      }
      lid.rotation.x = -open * WIDE + (going && since > OPEN_S ? 0.035 * Math.exp(-(since - OPEN_S) * 7) * Math.sin((since - OPEN_S) * 26) : 0);
      const lightUp = ease(open * 2.6);
      // 빛이 한 번 번진 뒤에는 잦아들어 떠오른 것이 보인다
      const calm = 1 - ease((since - 0.9) / 0.8);
      const wave = 1 + 0.06 * Math.sin(time * 6.1) * motion;
      all.glow.value.setRGB(1.3, 0.82, 0.36, '').multiplyScalar(0.42 + lightUp * (0.75 + 0.5 * calm) * wave);
      lock.material.opacity = (0.28 + 0.34 * (0.5 + 0.5 * Math.sin(time * 2.6))) * (1 - lightUp);
      gleam.material.opacity = lightUp * (0.24 + 0.6 * calm);
      gleam.scale.set(1.5 + 1.1 * open, 0.35 + 1.7 * ease(open), 1);
      pool.material.opacity = 0.42 * lightUp;
      rays.forEach((ray, i) => (ray.material.opacity = (0.12 + 0.18 * calm) * ease(open * 1.7 - 0.5) * (0.62 + 0.38 * Math.sin(time * 1.7 + i * 2.1))));
      const burst = since < 0.5 ? 0 : since < 0.95 ? ease((since - 0.5) / 0.45) : 1 - ease((since - 0.95) / 0.7);
      flood.material.opacity = 0.62 * burst;
      if (going && since < 2.4 && rand() < dt * 70) dust.add((rand() - 0.5) * 1.1, BODY + 0.05, FRONT - 0.3, (rand() - 0.5) * 0.5, 0.3 + rand() * 0.8, 0.15 + rand() * 0.5, 0.8 + rand() * 1.2, 0.006 + rand() * 0.01);
      dust.update(dt);
      const rise = ease((since - 0.85) / RISE_S);
      prize.visible = going && since > 0.85;
      prize.position.set(0, BODY + 0.02 + rise * 0.42 + 0.015 * Math.sin(time * 2.2), FRONT - 0.25 + rise * 0.42);
      prize.scale.setScalar(0.45 + 0.55 * rise);
      gear.rotation.y = (1 - rise) * 2.4 + 0.12 * Math.sin(time * 1.6);
      crown.material.opacity = 0.34 * wave;
      orbs.forEach((orb, i) => {
        orb.position.x = (i - 1) * 0.44 * rise;
        orb.position.y = 0.05 * Math.sin(time * 2.4 + i * 2);
      });
      if (!over && since > 0.85 + RISE_S + HOLD_S) {
        over = true;
        trip.done?.();
      }
    },
    dispose() {},
  };
}
