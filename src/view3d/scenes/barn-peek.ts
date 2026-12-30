import { RepeatWrapping, type Mesh } from 'three';
import { artName, barnPic, figureOf, wantBarn } from '../../art/barnCast';
import type { BarnActor, BarnAnimal } from '../../net/barn';
import { BarnStage, gape, gapOf, PARTS, skyOf } from '../../ui/barnStage';
import type { World } from '../scenes';
import type { Kit } from '../viewer';
import { around, blur, ease, figure, flicker, Group, Heap, light, lit, Motes, pull, shadow, show, texture, V, WHITE, type Lit, type Rect } from './trip-kit';

/**
 * 축사의 문틈(2026-12-30): 널문 두 짝 사이로 등불을 둘러싼 동물들을 본다. 차례와 말은 부르는 쪽(ui/barnPeek.ts)의 stage가 정하고, 여기는 그것을 보고 그린다.
 * 고개는 옆으로 12도, 위아래로 5도까지 돌아간다.
 */
export const view = 'seat';
export const leave = '';

export interface BarnVisit { stage: BarnStage; tap(): void }

const BASE = ['back', 'door', 'parts', 'floor'];
/** 개발 중에 ?view3d=barn-peek&cast=cow-a,hen-b,guest-fox 로 혼자 연다 */
const demoCast = () => (new URLSearchParams(location.search).get('cast') ?? 'sparrow1,sparrow2').split(',').map((one): BarnActor => {
  const [kind, rest] = one.split('-');
  return { kind: kind as BarnAnimal, name: '', ...(kind === 'guest' ? { id: rest } : { color: rest as 'a' }) };
});
export const load = async () => {
  const demo = import.meta.env.DEV && new URLSearchParams(location.search).has('view3d');
  if (!(await wantBarn([...BASE, ...(demo ? demoCast().map(artName) : [])])) && !BASE.every(barnPic)) throw new Error('축사 그림이 없습니다');
};
function demo(): BarnVisit {
  const cast = demoCast();
  const stage = new BarnStage(() => {}, () => {}, () => {});
  window.setTimeout(() => stage.begin({ id: '', day: '', title: '', cast, lines: cast.flatMap((_, who) => [{ who, text: '……………………………………' }]) }), 1200);
  return { stage, tap: () => stage.next() };
}

/** 물건 그림의 자리(PARTS)는 768×512로 적는다. 그림은 그 두 배다 */
const [PW, PH] = [768, 512];
const uvOf = ([x, y, w, h]: readonly [number, number, number, number], W = PW, H = PH): Rect => [(x + 0.5) / W, 1 - (y + h - 0.5) / H, (x + w - 0.5) / W, 1 - (y + 0.5) / H];
const EYE = 1.02;
/** 동물과 등불 사이의 기준 거리. 좁은 화면에서는 이만큼에서 더 물러난다 */
const NEAR = 2.7;
const FAR = 3.9;
/** 널문까지: 다가붙기 전과 뒤 */
const DOOR = [0.62, 0.4] as const;
const LIMIT = [0.209, 0.087] as const;
const SEATS = [new V(-0.92, 0, -2.7), new V(0.92, 0, -2.7), new V(0.04, 0, -3.45)] as const;
/** 축사 그림의 자리는 너비 1024로 적는다. 그 위로 더 그리는 지붕 밑의 높이 */
const BACK_W = 1024;
const ROOF = 300;
const LAMP = new V(0, 0, -2.02);

function backdrop(phase: string | undefined) {
  const image = barnPic('back')!;
  const canvas = document.createElement('canvas');
  const k = image.naturalWidth / BACK_W;
  [canvas.width, canvas.height] = [image.naturalWidth, image.naturalHeight + ROOF * k];
  const c = canvas.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  c.scale(k, k);
  // 세로로 긴 화면에서만 보이는 지붕 밑: 어둠 속의 널과 들보
  for (let x = 0; x < BACK_W; x += 32) {
    c.fillStyle = x % 64 ? '#17101a' : '#1b131c';
    c.fillRect(x, 0, 32, ROOF);
    c.fillStyle = '#0f0a12';
    c.fillRect(x, 0, 3, ROOF);
  }
  c.translate(0, ROOF);
  const [x, w, h] = [525, 160, 110];
  const sky = c.createLinearGradient(0, 0, 0, h);
  skyOf(phase).forEach((color, i) => sky.addColorStop(i, color));
  c.fillStyle = sky;
  c.fillRect(x, 0, w, h);
  if (phase === 'evening') {
    c.fillStyle = '#e9ecff';
    for (const [sx, sy, s] of [[14, 20, 2], [38, 58, 2], [62, 12, 3], [92, 70, 2], [124, 80, 2], [30, 88, 2]]) {
      c.beginPath();
      c.arc(x + sx, sy, s * 0.5, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#fff3c9';
    c.beginPath();
    c.arc(x + 112, 36, 13, 0, Math.PI * 2);
    c.fill();
  }
  c.drawImage(image, 0, 0, BACK_W, image.naturalHeight / k);
  for (const [y, h] of [[-26, 26], [-150, 20]]) {
    c.fillStyle = '#3a241f';
    c.fillRect(0, y, BACK_W, h);
    c.fillStyle = '#54332a';
    c.fillRect(0, y + h - 6, BACK_W, 3);
    c.fillStyle = '#150d10';
    c.fillRect(0, y + h - 3, BACK_W, 3);
  }
  return canvas;
}

interface One { spot: Group; mesh: Mesh; skin: Lit; left: boolean; seat: number; wide: number; open: boolean; lean: number; bulk: number; twitch: number; shade: Mesh; bale?: Mesh }

export function build(kit: Kit): World {
  const { scene, camera, motion } = kit;
  const { stage, tap } = (kit as Kit & { barn?: BarnVisit }).barn ?? demo();
  kit.layer.classList.add('barn');
  const all = light();
  const night = kit.phase === 'evening';
  const amb = night ? [0.3, 0.29, 0.42] : [0.44, 0.4, 0.46];
  all.amb.value.setRGB(amb[0], amb[1], amb[2], '');
  all.glow.value.setRGB(1.5, 0.92, 0.46, '');
  all.haze.value.setRGB(0.09, 0.06, 0.06, '');
  all.fog.value.set(5, 13);
  all.reach.value = 0.55;

  const back = around(all, backdrop(kit.phase), { eye: EYE, span: 1.72, level: (0.464 * 560 + ROOF) / (560 + ROOF), far: 7 });
  const wall = back.material as Lit;
  scene.add(back);

  // ── 바닥과 놓인 것: 화면이 좁으면 통째로 물러난다 ──
  const room = new Group();
  scene.add(room);
  const ground = new Heap();
  const size = 7;
  ground.quad([new V(-size, 0, size), new V(size, 0, size), new V(size, 0, -size), new V(-size, 0, -size)], [0, 0, size * 0.9, size * 0.9], [0.86, 0.82, 0.8, 0]);
  const soil = lit(all, texture(barnPic('floor')!, RepeatWrapping), { edge: [3.8, 5.8] });
  const land = ground.mesh(soil);
  land.renderOrder = -1;
  room.add(land);

  const sheet = texture(barnPic('parts')!);
  const paper = lit(all, sheet);
  const things = new Heap();
  const put = (name: keyof typeof PARTS, x: number, z: number, h: number, yaw = 0, y = 0, tint = WHITE) => {
    const at = PARTS[name];
    things.card(uvOf(at), x, y, z, (h * at[2]) / at[3], h, yaw, tint);
  };
  put('hays', -2.5, -4.1, 1.15, 0.2);
  put('trough', 1.95, -4.3, 0.55, -0.15);
  put('post', -1.75, -3.7, 2.7, 0, 0, [0.9, 0.86, 0.86, 0]);
  put('post', 1.85, -3.75, 2.7, 0, 0, [0.9, 0.86, 0.86, 0]);
  put('straw', 2.55, -3.3, 0.72, -0.2);
  put('hay', -1.72, -1.5, 0.5, 0.32, 0, [0.62, 0.56, 0.6, 0]);
  put('straw', 1.62, -1.42, 0.5, -0.3, 0, [0.62, 0.56, 0.6, 0]);
  room.add(things.mesh(paper), shadow(-1.72, -1.5, 1.3, 0.6), shadow(1.62, -1.42, 0.8, 0.5), shadow(1.95, -4.25, 1.6, 0.6), shadow(-2.5, -4.05, 1.7, 0.7));

  // ── 등불 ──
  const [, , lw, lh] = PARTS.lamp;
  const lampH = 0.6;
  const lampSkin = lit(all, sheet);
  const lamp = figure(lampSkin, uvOf(PARTS.lamp), (lampH * lw) / lh, lampH, [1, 1, 1, 0.55]);
  lamp.position.copy(LAMP);
  const halo = blur(1.5, 1.5, 0xffa64a, 0.5);
  halo.position.set(LAMP.x, lampH * 0.68, LAMP.z + 0.05);
  halo.renderOrder = 5;
  const pool = blur(3.6, 2.6, 0xff9a3c, 0.26);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(LAMP.x, 0.02, LAMP.z - 0.3);
  pool.renderOrder = 2;
  room.add(lamp, halo, pool, shadow(LAMP.x, LAMP.z, 0.62, 0.3, 0.6));
  const dust = new Motes(26, 0xffd9a0, { drag: 0.1, sway: 0.12 });
  room.add(dust.points);
  let nextDust = 0;

  // ── 널문 두 짝: 고개의 기울기에 맞춰 눈앞에 선다 ──
  const doors = new Group();
  doors.position.y = EYE;
  scene.add(doors);
  const doorSkin = lit(all, texture(barnPic('door')!), { plain: true });
  const [dw, dh] = [0.86, 1.18];
  const leaves = ([[7, 2, 371, 509], [389, 2, 372, 509]] as const).map((at, side) => {
    const [u0, v0, u1, v1] = uvOf(at, 768, 512);
    const s = side ? 1 : -1;
    const heap = new Heap();
    // 틈 쪽 모서리에만 등불 빛이 묻는다
    const cut = [0, 0.045, 0.3, dw];
    const shade = [[0.95, 0.66, 0.36, 1], [0.42, 0.33, 0.27, 1], [0.24, 0.2, 0.2, 1], [0.13, 0.11, 0.13, 1]] as const;
    for (let i = 0; i < 3; i++) {
      const [a, b] = [cut[i], cut[i + 1]];
      const u = (x: number) => (side ? u0 + ((u1 - u0) * x) / dw : u1 - ((u1 - u0) * x) / dw);
      heap.quad([new V(s * a, -dh / 2, 0), new V(s * b, -dh / 2, 0), new V(s * b, dh / 2, 0), new V(s * a, dh / 2, 0)], [u(a), v0, u(b), v1], [shade[i], shade[i + 1], shade[i + 1], shade[i]], true);
    }
    const mesh = heap.mesh(doorSkin);
    mesh.renderOrder = 8;
    doors.add(mesh);
    return mesh;
  });
  const slit = blur(0.05, 1.5, 0xffb55a, 0.9);
  slit.position.z = 0.002;
  slit.renderOrder = 9;
  doors.add(slit);

  // ── 모인 동물 ──
  let ones: One[] = [];
  let beam: Mesh | undefined;
  const half = (open: boolean): Rect => (open ? [0.502, 0.002, 0.998, 0.998] : [0.002, 0.002, 0.498, 0.998]);
  function seat() {
    const perches = stage.cast.map((actor) => figureOf(actor).perch);
    const rail = 0.52;
    // 들보는 널문의 널 한 장을 눕힌 것이다
    const wood = new Heap();
    if (perches.includes('beam')) {
      const [a, b] = perches.every((p) => p === 'beam') ? [-1.8, 1.8] : perches[0] === 'beam' ? [-1.8, -0.5] : perches[1] === 'beam' ? [0.5, 1.8] : [-1, 1];
      const z = perches[2] === 'beam' && perches[0] !== 'beam' && perches[1] !== 'beam' ? SEATS[2].z : SEATS[0].z;
      const [y, t] = [rail, 0.15];
      const uv = uvOf([112, 60, 34, 300]);
      const v = (x: number, up: number, near: number) => new V(x, up, z + near);
      for (let i = 0; i < 3; i++) {
        const [l, r] = [a + ((b - a) * i) / 3, a + ((b - a) * (i + 1)) / 3];
        wood.quad([v(r, y - t, 0.09), v(r, y, 0.09), v(l, y, 0.09), v(l, y - t, 0.09)], uv, [1.7, 1.55, 1.45, 0], true);
        wood.quad([v(r, y, 0.09), v(r, y, -0.09), v(l, y, -0.09), v(l, y, 0.09)], uv, [2.3, 2.1, 1.95, 0], true);
      }
      for (const x of [a + 0.1, b - 0.1]) wood.quad([v(x - 0.07, 0, -0.02), v(x + 0.07, 0, -0.02), v(x + 0.07, y - 0.02, -0.02), v(x - 0.07, y - 0.02, -0.02)], uv, [1.1, 1, 0.95, 0], true);
    }
    const bales = perches.map((p, i) => p === 'hay' || (i === 2 && p === 'floor') ? SEATS[i] : null);
    if (wood.size) room.add((beam = wood.mesh(lit(all, doorSkin.uniforms.map.value))));

    ones = stage.cast.flatMap((actor, i) => {
      const picture = barnPic(artName(actor));
      if (!picture) return [];
      const { high, left, perch } = figureOf(actor);
      const wide = (high * picture.naturalWidth) / 2 / picture.naturalHeight;
      const skin = lit(all, texture(picture));
      const mesh = figure(skin, half(false), wide, high);
      const spot = new Group();
      spot.position.copy(SEATS[i] ?? SEATS[2]);
      spot.position.y = perch === 'beam' ? rail - 0.015 : bales[i] ? 0.43 : 0;
      spot.add(mesh);
      const bale = bales[i] ? figure(paper, uvOf(PARTS.hay), 0.96, 0.5) : undefined;
      if (bale) {
        bale.position.set(0, -0.43, 0.02);
        spot.add(bale);
      }
      const shade = shadow(spot.position.x, spot.position.z, wide * 1.05, 0.55, 0.62);
      room.add(spot, shade);
      return [{ spot, mesh, skin, left, seat: i, wide, open: false, lean: 0, bulk: 1, twitch: 2 + i * 1.7, shade, bale }];
    });
    fit();
  }

  // ── 화면에 맞추기 ──
  let [dist, squeeze, pitch, gap, across] = [NEAR, 1, 0, 0.58, 0];
  function fit() {
    const { aspect } = camera;
    const portrait = aspect < 0.9;
    gap = gapOf(aspect);
    // 세로 화면에서는 어깨가 겹치게 모여 앉아 크게 보인다
    const near = portrait ? 0.53 : 1;
    const spare = portrait ? 0.01 : 0.08;
    const reach = ones.length ? Math.max(...ones.map((o) => Math.abs(SEATS[o.seat].x) * near + o.wide * 0.46)) : 1.4;
    const tan = Math.max(0.5, Math.min(0.87, (reach + spare) / NEAR / gap / aspect));
    dist = Math.max(NEAR, Math.min(FAR, (reach + spare) / (gap * aspect * tan)));
    squeeze = near * Math.min(1, (gap * aspect * tan * dist) / (reach + spare));
    camera.fov = (Math.atan(tan) * 360) / Math.PI;
    camera.updateProjectionMatrix();
    pitch = -(Math.atan(EYE / dist) - Math.atan(tan * (innerHeight < 460 ? 0.3 : portrait ? 0.24 : 0.36)));
    across = aspect * tan * gap;
    room.position.z = NEAR - dist;
    soil.uniforms.edge.value.set(dist + 1.1, dist + 2.9);
    doors.rotation.x = pitch;
    for (const o of ones) {
      o.spot.position.x = SEATS[o.seat].x * squeeze;
      o.shade.position.x = o.spot.position.x;
      if (o.bale) {
        // 가운데 뒤에 앉은 동물은 앞의 둘 사이로 얼굴이 보이게 더 높이 앉는다
        const up = portrait && o.seat === 2 ? 1.75 : 1;
        o.bale.scale.y = up;
        o.bale.position.y = -(o.spot.position.y = 0.43 * up);
      }
    }
  }

  // ── 누르기: 끌지 않고 뗀 것만 센다 ──
  const canvas = kit.layer.querySelector('canvas')!;
  let from: readonly [number, number] | null = null;
  const down = (e: PointerEvent) => { from = [e.clientX, e.clientY]; };
  const up = (e: PointerEvent) => {
    if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 8) tap();
    from = null;
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointerup', up);

  let clock = 0;
  let glow = 1;
  let shape = 0;
  let favour = 0;
  fit();
  return {
    update(_t, dt) {
      clock += dt;
      if (camera.aspect !== shape) {
        shape = camera.aspect;
        fit();
      }
      if (stage.talk && !ones.length && !beam) seat();
      const { phase, who, typing, part } = stage;
      const hidden = phase === 'dark' || phase === 'close' || phase === 'gone';

      // 고개
      kit.yaw = Math.max(-LIMIT[0], Math.min(LIMIT[0], kit.yaw));
      kit.pitch = Math.max(-LIMIT[1], Math.min(LIMIT[1], kit.pitch));
      camera.position.set(Math.sin(clock * 0.7) * 0.006 * motion, EYE + Math.sin(clock * 1.1) * 0.005 * motion, 0);
      camera.rotation.set(pitch + kit.pitch, kit.yaw, 0, 'YXZ');

      // 널문
      const wide = phase === 'shut' || phase === 'gone' ? 0 : phase === 'open' ? ease(part) : phase === 'close' ? 1 - ease(part) : 1;
      const z = DOOR[0] + (DOOR[1] - DOOR[0]) * wide;
      doors.position.z = -z * Math.cos(pitch);
      doors.position.y = EYE + z * Math.sin(pitch);
      leaves.forEach((leaf, side) => { leaf.position.x = (side ? 1 : -1) * (0.0022 + across * z * wide); });

      // 불빛: 꺼질 때는 한 번 커졌다가 사라진다
      glow = hidden ? pull(glow, 0, dt, phase === 'dark' ? 70 : 130) : pull(glow, 1, dt, 200);
      const beat = glow * flicker(clock, 0.7 * motion);
      const speaker = ones.find((o) => o.seat === who);
      const talks = phase === 'talk' || phase === 'stare';
      favour = pull(favour, talks && speaker ? Math.sign(SEATS[speaker.seat].x) * (speaker.seat === 2 ? 0 : 0.3) : 0, dt, 260);
      all.fire.value.set(LAMP.x + favour, lampH * 0.72, LAMP.z + room.position.z + 0.12);
      all.glow.value.setRGB(1.5 * beat, 0.92 * beat, 0.46 * beat, '');
      all.amb.value.setRGB(amb[0] * (0.62 + 0.38 * glow), amb[1] * (0.72 + 0.28 * glow), amb[2], '');
      wall.uniforms.lift.value = -0.55 * (1 - glow) + (beat - glow) * 0.25;
      lampSkin.uniforms.lift.value = -0.7 * (1 - glow);
      doorSkin.uniforms.lift.value = -0.88 * (1 - glow);
      (halo.material as typeof slit.material).opacity = 0.5 * beat;
      (pool.material as typeof slit.material).opacity = 0.2 * beat;
      (slit.material as typeof slit.material).opacity = 0.9 * beat * (1 - wide);
      slit.visible = wide < 1;

      // 동물
      for (const o of ones) {
        const mine = o === speaker && talks;
        const side = SEATS[o.seat].x;
        const other = speaker && speaker !== o ? Math.sign(speaker.spot.position.x - o.spot.position.x) : 0;
        const open = mine && phase === 'talk' && typing && gape(stage);
        if (open !== o.open) show(o.mesh, half((o.open = open)));
        // 말하는 동물을 본다. 마지막에는 말한 동물만 이쪽을 보고, 꺼진 뒤에는 모두 바깥으로 돌아앉는다
        const right = hidden ? side > 0.5 : o.seat === 0 || (o.seat === 2 && other > 0);
        o.mesh.scale.x = o.left === right ? -1 : 1;
        o.lean = pull(o.lean, hidden ? -Math.sign(side || 1) * 0.12 : mine || !talks ? 0 : -other * 0.055, dt, hidden ? 60 : 200);
        o.mesh.rotation.z = o.lean;
        o.twitch -= dt;
        if (o.twitch < -0.26) o.twitch = 2.4 + ((Math.sin(clock * 91 + o.seat) + 1) / 2) * 4;
        const puffed = o.twitch < 0 && !hidden && !mine ? Math.sin((-o.twitch / 0.26) * Math.PI) * 0.045 * motion : 0;
        o.bulk = pull(o.bulk, hidden ? 0.86 : phase === 'stare' && mine ? 1.05 : 1, dt, 70);
        const bob = mine && typing ? Math.abs(Math.sin(clock * 9)) * 0.018 * motion : Math.sin(clock * 1.7 + o.seat * 2) * 0.006 * motion;
        o.mesh.scale.y = o.bulk + bob + puffed;
        o.mesh.scale.x *= 2 - o.bulk + puffed;
        o.spot.position.z = pull(o.spot.position.z, SEATS[o.seat].z + (mine ? 0.13 : 0), dt, 160);
        const { lift } = o.skin.uniforms;
        lift.value = pull(lift.value, hidden ? 0 : !talks || !speaker ? 0 : mine ? 0.12 : -0.24, dt, 180);
      }

      nextDust -= dt;
      if (nextDust < 0 && !hidden) {
        nextDust = 0.35;
        dust.add((Math.random() - 0.5) * 2.4, 0.3 + Math.random() * 1.1, LAMP.z - 0.5 + Math.random(), 0.03, 0.02, 0, 5, 0.008);
      }
      dust.update(dt);
    },
    dispose() {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointerup', up);
    },
  };
}
