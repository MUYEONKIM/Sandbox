import { runBack } from '../../play/trip/runBack';
import { seed } from '../kit/model';
import type { Kit } from '../viewer';
import { creak, thud } from './trip-sound';
import { blur, ease, figure, flicker, FULL, frame, Group, Heap, light, lit, Motes, part, pic, pull, shadow, show, texture, tiled, tripOf, V, visitOf, want, type Rect } from './trip-kit';

/**
 * 군주의 칸에 들어설 때 한 번(2026-12-30). 횃불 복도 끝의 두 짝 문으로 셋이 걸어가고, 문이 열리며 빛이 쏟아진다. 빛 속에 군주의 그림자가 한 번 비친다.
 * 맵을 불러오는 동안을 덮는다: 다 불러올 때까지 문은 천천히 열리고, 끝나면 done을 부른다. 손잡이를 밀면 바로 열린다.
 */
export const view = 'seat';
export const leave = '';
export const grain = 0.6;

/** 지역마다: 군주, 문틀이 휘기 시작하는 높이의 몫, 문 안의 빛, 횃불 빛깔, 돌과 깃발의 빛깔 */
type Look = readonly [lord: string, bend: number, glow: number, fire: readonly [number, number, number], stone: readonly [number, number, number], cloth: readonly [number, number, number]];
const HOT = [1, 1, 1] as const;
const LOOK: Readonly<Record<string, Look>> = {
  plain: ['minotaur', 0.63, 0xffdc9a, HOT, [1.12, 1.06, 0.98], [1, 1, 1]],
  forest: ['treant', 0.63, 0xc8f0a0, HOT, [0.9, 1.02, 0.86], [0.5, 0.95, 0.6]],
  marsh: ['hydra', 0.63, 0xa8ecc4, HOT, [0.84, 1.02, 0.94], [0.45, 0.85, 0.8]],
  cliff: ['griffin', 0.63, 0xcfe0ff, HOT, [0.98, 0.98, 1.1], [0.7, 0.7, 1.5]],
  prism: ['qilin', 0.63, 0xf4d8ff, [1, 0.85, 1.4], [1.04, 0.96, 1.2], [0.95, 0.8, 2]],
  cloud: ['leviathan', 0.63, 0xe4ecff, [0.95, 0.95, 1.3], [1.25, 1.24, 1.34], [1, 0.9, 1.7]],
  star: ['centaur', 0.63, 0xffe9ae, [0.9, 0.95, 1.6], [0.84, 0.9, 1.24], [0.5, 0.7, 2.4]],
  bone: ['sphinx', 0.72, 0xffdf96, HOT, [1.32, 1.12, 0.86], [1.1, 1.3, 0.8]],
  cave: ['mammoth', 0.72, 0xffc98c, HOT, [0.98, 0.92, 0.9], [0.9, 0.9, 0.8]],
  abyss: ['kraken', 0.72, 0x86f0e6, [0.5, 1.1, 1.8], [0.66, 1.04, 1.12], [0.4, 1.2, 1.8]],
  dragon: ['blackdragon', 0.72, 0xffb870, HOT, [0.96, 0.98, 1.06], [1.1, 0.9, 0.7]],
  volcano: ['phoenix', 0.72, 0xffa04c, [1.1, 0.85, 0.7], [1.14, 0.88, 0.8], [1.2, 0.7, 0.6]],
  hell: ['yama', 0.72, 0xff7a50, [1.06, 0.84, 0.82], [1.12, 0.84, 0.82], [1.2, 0.8, 0.7]],
  castle: ['vampire', 0.72, 0xd8b4ff, [1, 0.8, 1.5], [0.94, 0.86, 1.08], [1, 0.8, 1.2]],
};
const court = (land: string) => `trip/${runBack(land, { kind: 'boss' })}`;
const lookOf = (land: string) => LOOK[land] ?? LOOK.plain;
export const load = (extra?: unknown) => {
  const { land, party } = visitOf(extra);
  return want(['gate', 'fire', 'slabs', 'wall', 'carpet', `door-${LOOK[land] ? land : 'plain'}`, 'trip/me', court(land), `trip/foe-${lookOf(land)[0]}`, ...party.slice(0, 2).map((id) => `back-${id}`)]);
};

const EYE = 1.5;
/** 문의 자리와 한 짝의 크기 */
const DOOR = -13;
const TALL = 5.6;
const LEAF = 2.45;
const HALF = 3.9;
/** 벽은 위로 갈수록 어둠에 잠긴다 */
const HIGH = 13;
const DARK = 0.02;

export function build(kit: Kit) {
  const { scene, camera, motion } = kit;
  const trip = tripOf(kit);
  const [lord, bend, inner, torchTint, stone, cloth] = lookOf(trip.land);
  const rand = seed(trip.land.length * 53 + 3);
  const ms = trip.ms ?? 6000;
  const quick = ms < 4500;
  const all = light();
  all.amb.value.setRGB(0.36 * stone[0], 0.36 * stone[1], 0.46 * stone[2], '');
  all.haze.value.setRGB(0.035 * stone[0], 0.035 * stone[1], 0.065 * stone[2], '');
  all.fog.value.set(6, 24);
  all.reach.value = 0.045;
  all.glow.value.setRGB(1.15 * torchTint[0], 0.72 * torchTint[1], 0.42 * torchTint[2], '');

  // ── 복도 ──
  const tone = (n: number, self = 0) => [stone[0] * n, stone[1] * n, stone[2] * n, self] as const;
  const floor = new Heap();
  const near = 3;
  floor.quad([new V(-HALF, 0, near), new V(HALF, 0, near), new V(HALF, 0, DOOR - 6), new V(-HALF, 0, DOOR - 6)], [0, 0, HALF * 0.62, (near - DOOR + 6) * 0.31], tone(1.25));
  scene.add(floor.mesh(lit(kit, all, tiled('slabs'))));
  const rug = new Heap();
  rug.quad([new V(-1.15, 0.015, near), new V(1.15, 0.015, near), new V(1.15, 0.015, DOOR + 0.4), new V(-1.15, 0.015, DOOR + 0.4)], [0.02, 0, 0.98, (near - DOOR) * 0.27], [cloth[0], cloth[1], cloth[2], 0.06]);
  scene.add(rug.mesh(lit(kit, all, tiled('carpet'))));
  const brick = new Heap();
  const scale = 0.34;
  for (const s of [-1, 1]) {
    const [a, b] = [new V(s * HALF, 0, near), new V(s * HALF, 0, DOOR)];
    const up = new V(0, HIGH, 0);
    const row = [a, b, b.clone().add(up), a.clone().add(up)] as const;
    brick.quad(s < 0 ? [row[0], row[1], row[2], row[3]] : [row[1], row[0], row[3], row[2]], [0, 0, (near - DOOR) * scale, HIGH * scale], [tone(0.95), tone(0.95), tone(DARK), tone(DARK)]);
  }
  // 문이 달린 벽: 뾰족한 문틀의 바깥만 채운다
  const face = DOOR + 0.16;
  const curve = (t: number) => {
    // t: 0은 문틀이 휘기 시작하는 곳, 1은 꼭대기
    const x = LEAF * 0.965 * (1 - t);
    return { x, y: TALL * 0.985 * (bend + (1 - bend) * Math.sqrt(Math.max(0, 1 - (1 - t) ** 2.15))) };
  };
  const put = (x: number, y: number) => [x * scale, y * scale] as const;
  const bend0 = curve(0);
  const steps = 10;
  for (const s of [-1, 1]) {
    const piece = (x0: number, x1: number, y00: number, y01: number, y10: number, y11: number) => {
      const p = (x: number, y: number) => new V(s * x, y, face);
      const [u0, v0] = put(x0, y00);
      const [u1, v1] = put(x1, y11);
      const quad = [p(x0, y00), p(x1, y01), p(x1, y11), p(x0, y10)] as const;
      brick.quad(s > 0 ? quad : [quad[1], quad[0], quad[3], quad[2]], s > 0 ? [u0, v0, u1, v1] : [u1, v0, u0, v1], [tone(1), tone(1), tone(DARK), tone(DARK)]);
    };
    piece(bend0.x, HALF, 0, 0, HIGH, HIGH);
    for (let i = 0; i < steps; i++) {
      const [a, b] = [curve(i / steps), curve((i + 1) / steps)];
      piece(b.x, a.x, b.y, a.y, HIGH, HIGH);
    }
    // 문틀의 두께와, 그 위에 두른 돌
    const rim = (x: number, y: number, z: number) => new V(s * x, y, z);
    brick.quad([rim(bend0.x, 0, face), rim(bend0.x, 0, face - 0.5), rim(bend0.x, bend0.y, face - 0.5), rim(bend0.x, bend0.y, face)], [0, 0, 0.2, 1.4], tone(0.8));
    const post = [new V(s * (bend0.x + 0.12), 0, face), new V(s * (bend0.x + 0.12), bend0.y, face)] as const;
    brick.tube(post[0], post[1], 0.2, 0.2, { sides: 8, wrap: [0.5, 1.4], tint: tone(1.35) });
    for (let i = 0; i < steps; i++) {
      const [a, b] = [curve(i / steps), curve((i + 1) / steps)];
      brick.tube(new V(s * (a.x + 0.1), a.y + 0.05, face), new V(s * (b.x + (i === steps - 1 ? 0 : 0.1)), b.y + 0.08, face), 0.2, 0.2, { sides: 7, wrap: [0.5, 0.22], tint: tone(i % 2 ? 1.2 : 1.5) });
    }
  }
  // 갈빗대 아치가 복도를 가로지른다
  for (const z of [-1.5, -5.3, -9.1]) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const at = (t: number) => new V(s * (HALF - 0.35) * Math.cos((t * Math.PI) / 2), 4.55 + 2.5 * Math.sin((t * Math.PI) / 2), z);
    brick.tube(at(i / 6), at((i + 1) / 6), 0.19, 0.19, { sides: 6, wrap: [0.4, 0.4], tint: tone(0.9) });
  }
  scene.add(brick.mesh(lit(kit, all, tiled('wall'))));

  // ── 기둥, 횃불, 깃발, 기사 ──
  const paper = lit(kit, all, texture(pic('gate')));
  const g = (n: Parameters<typeof part<'gate'>>[1]) => part('gate', n);
  const flip = ([a, v0, b, v1]: Rect): Rect => [b, v0, a, v1];
  const hall = new Heap();
  const fires: { mesh: ReturnType<typeof figure>; halo: ReturnType<typeof blur>; at: number }[] = [];
  const flame = lit(kit, all, texture(pic('fire')), { plain: true });
  const torch = [0, 1, 2, 3].map((i) => part('fire', `torch${i}` as 'torch0'));
  const mix = [Math.min(1, 0.16 + torchTint[0] * 0.84), 0.46 * torchTint[1], 0.16 * torchTint[2] ** 2].map((n) => Math.round(Math.min(1, n) * 255));
  const halos = (mix[0] << 16) | (mix[1] << 8) | mix[2];
  for (const s of [-1, 1]) {
    for (const [i, z] of [-1.5, -5.3, -9.1].entries()) {
      const pillar = g('pillar');
      hall.card(s > 0 ? flip(pillar.uv) : pillar.uv, s * (HALF - 0.42), 0, z, 4.75 * pillar.ratio, 4.75, s * -0.12, tone(1.25));
      const brazier = g('brazier');
      const at = [s * 2.12, z - 1.5] as const;
      hall.card(brazier.uv, at[0], 0, at[1], 1.55 * brazier.ratio, 1.55, 0, tone(1.3, 0.06));
      const mesh = figure(flame, torch[i].uv, 1.15 * torch[i].ratio, 1.15, [torchTint[0], torchTint[1], torchTint[2], 1]);
      mesh.position.set(at[0], 1.24, at[1] + 0.02);
      const halo = blur(2.3, 2.3, halos, 0.5);
      halo.position.set(at[0], 1.7, at[1] + 0.05);
      const pool = blur(1.9, 2.4, halos, 0.34);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(at[0], 0.03, at[1] + 0.3);
      scene.add(mesh, halo, pool, shadow(at[0], at[1], 1, 0.6, 0.6), shadow(s * (HALF - 0.5), z, 1.7, 0.9, 0.6));
      fires.push({ mesh, halo, at: i * 1.3 + s });
      const banner = g('banner');
      hall.card(banner.uv, s * (HALF - 0.75), 2.35, z - 2.2, 2.5 * banner.ratio, 2.5, s * -0.5, [cloth[0] * 1.1, cloth[1] * 1.1, cloth[2] * 1.1, 0.1]);
    }
    const knight = g('knight');
    hall.card(s > 0 ? flip(knight.uv) : knight.uv, s * 2.95, 0, -3.1, 2 * knight.ratio, 2, s * -0.35, tone(1.2));
    scene.add(shadow(s * 2.95, -3.1, 1.9, 0.9, 0.6));
    const chain = g('chain');
    for (const z of [-2.6, -7.4]) {
      // 기둥 사이로 늘어진 쇠사슬
      const at = (t: number) => new V(s * (HALF - 0.55 - 1.5 * t), 5.6 - 0.9 * Math.sin(t * Math.PI) - 0.2 * t, z - 0.5);
      const [u0, v0, u1, v1] = chain.uv;
      for (let i = 0; i < 6; i++) {
        const [a, b] = [at(i / 6), at((i + 1) / 6)];
        const n = new V(-(b.y - a.y), b.x - a.x, 0).normalize().multiplyScalar(0.075);
        const [va, vb] = [v0 + ((v1 - v0) * (i % 3)) / 3, v0 + ((v1 - v0) * ((i % 3) + 1)) / 3];
        hall.quad([a.clone().sub(n), a.clone().add(n), b.clone().add(n), b.clone().sub(n)], [u0, va, u1, vb], tone(1.1), true);
      }
    }
  }
  scene.add(hall.mesh(paper));

  // ── 문 안 ──
  const room = new Group();
  scene.add(room);
  const hallway = pic(court(trip.land));
  const far = figure(lit(kit, all, texture(hallway), { plain: true }), [0.12, 0.2, 0.88, 1], 15.4, 10.8, [1.1, 1.1, 1.1, 1]);
  far.position.set(0, -0.3, DOOR - 6);
  const sun = blur(11, 11, inner, 0.7);
  sun.position.set(0, 2.9, DOOR - 5.6);
  const image = pic(`trip/foe-${lord}`);
  const tall = 5;
  const shade = lit(kit, all, texture(image), { plain: true, clear: true });
  const king = figure(shade, FULL, (tall * image.naturalWidth) / image.naturalHeight, tall, [0.12, 0.1, 0.17, 1]);
  king.position.set(0, 0.1, DOOR - 4.4);
  king.renderOrder = 3;
  const veil = blur(7, 8, inner, 0);
  veil.position.set(0, 2.7, DOOR - 0.6);
  veil.renderOrder = 4;
  room.add(far, sun, king, veil);

  // ── 두 짝 문 ──
  const leafMap = lit(kit, all, texture(pic(`door-${LOOK[trip.land] ? trip.land : 'plain'}`)));
  const leaves = [-1, 1].map((s) => {
    const hinge = new Group();
    hinge.position.set(s * LEAF, 0, DOOR);
    const slab = new Heap();
    const t = [1.5, 1.45, 1.4, 0.14] as const;
    // 왼짝 그림을 오른짝은 뒤집어 쓴다. 앞뒤 두 장 사이에 두께를 둔다
    const [a, b] = s < 0 ? [0, LEAF] : [-LEAF, 0];
    const uv: Rect = s < 0 ? FULL : [1, 0, 0, 1];
    for (const z of [0, -0.2]) slab.quad([new V(a, 0, z), new V(b, 0, z), new V(b, TALL, z), new V(a, TALL, z)], uv, z ? [0.5, 0.5, 0.5] : t);
    const edge = s < 0 ? LEAF : -LEAF;
    slab.quad([new V(edge, 0, 0), new V(edge, 0, -0.2), new V(edge, TALL * 0.985, -0.2), new V(edge, TALL * 0.985, 0)], [0.95, 0, 0.99, 0.98], [1.2, 1.1, 1]);
    hinge.add(slab.mesh(leafMap));
    scene.add(hinge);
    return { hinge, s };
  });
  const seam = blur(0.7, TALL * 1.2, inner, 0);
  seam.position.set(0, TALL * 0.46, DOOR + 0.3);
  const spill = blur(5.5, 11, inner, 0);
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0, 0.04, DOOR + 4);
  const beams = Array.from({ length: 5 }, (_, i) => {
    const one = blur(1.1, 11, inner, 0);
    one.position.set((i - 2) * 0.55, 2.6, DOOR + 1.1 + i * 0.02);
    one.rotation.z = (i - 2) * -0.32;
    return one;
  });
  const flood = blur(1, 1, inner, 0);
  flood.position.set(0, 0, -0.2);
  flood.renderOrder = 20;
  (flood.material as { depthTest: boolean }).depthTest = false;
  camera.add(flood);
  scene.add(seam, spill, ...beams);
  const dust = new Motes(kit, 80, inner, { drag: 0.5, sway: 0.5 });
  scene.add(dust.points);

  // ── 앞에 선 셋 ──
  const crew = (['me', ...trip.party.slice(0, 2)] as const).map((id, i) => {
    const mine = i === 0;
    const back = pic(mine ? 'trip/me' : `back-${id}`);
    const h = mine ? 1.62 : 1.74;
    const w = (h * back.naturalWidth) / back.naturalHeight;
    const group = new Group();
    const body = figure(lit(kit, all, texture(back)), FULL, w, h, [0.95, 0.92, 0.95, 0]);
    // 내 그림은 무릎 아래가 없어 바닥에 조금 묻는다
    body.position.y = mine ? -0.07 : 0;
    group.add(body, shadow(0, 0.02, 0.9, 0.42, 0.75));
    group.position.set([0, -0.92, 0.92][i], 0, [-2.5, -2.95, -3.05][i]);
    scene.add(group);
    return { group, body, z: group.position.z, at: i * 1.1 };
  });

  // ── 때 ──
  const START_S = quick ? 0.35 : 1.9;
  const OPEN_S = quick ? 1.15 : 1.9;
  /** 다 열린 뒤 빛에 잠겨 끝나기까지 */
  const END_S = quick ? 1.3 : 1.7;
  const WALK = quick ? 2.6 : 6.4;
  let time = 0;
  let open = 0;
  let pushed = false;
  let shutter = 0;
  let last = 0;
  let over = false;
  let aspect = -1;
  let walked = 0;
  let steps2 = 0;
  const push = () => {
    if (!pushed) time = Math.max(time, START_S);
    pushed = true;
  };
  for (const { hinge } of leaves) kit.grab(hinge, { start: push, move: () => undefined, end: () => undefined });
  kit.yaw = 0;
  scene.background = null;
  const there = () => trip.there?.() ?? time > 2;
  return {
    update(_: number, dt: number) {
      if (aspect !== camera.aspect) {
        aspect = camera.aspect;
        frame(kit, 0.62, 52, 74);
        kit.pitch = aspect < 0.8 ? 0.1 : 0.05;
        // 내 그림은 무릎까지라 화면 아래에 걸리는 자리에 세운다
        const low = (camera.fov * Math.PI) / 360 - kit.pitch;
        crew[0].z = 0.6 - Math.min(3.1, (EYE - 0.08) / Math.tan(low));
        const h = 2 * 0.2 * Math.tan((camera.fov * Math.PI) / 360);
        flood.scale.set(h * camera.aspect * 2.8, h * 2.8, 1);
      }
      time += dt;
      // 걷기: 문이 열리면 잦아든다
      const pace = WALK / (START_S + OPEN_S);
      walked = Math.min(WALK, walked + dt * pace * ease(time / 0.35) * (1 - 0.6 * ease(open * 1.2)));
      const gait = walked < WALK ? 1 - 0.75 * ease(open * 1.4) : 0;
      steps2 += dt * 6.4 * gait;
      camera.position.set(0.02 * Math.sin(steps2 * 0.5) * motion, EYE + 0.022 * Math.abs(Math.sin(steps2)) * motion, 0.6 - walked);
      for (const { group, body, z, at } of crew) {
        group.position.z = z - walked;
        body.position.x = 0.018 * Math.sin(steps2 + at) * gait;
        body.rotation.z = 0.016 * Math.sin(steps2 + at) * gait;
        body.scale.y = 1 + 0.014 * Math.abs(Math.cos(steps2 + at)) * gait;
      }
      // 문: 맵이 다 오지 않았으면 반쯤에서 천천히 버틴다
      if (time > START_S) {
        const was = open;
        if (!was) creak(OPEN_S * 1.1, 2.4);
        const loaded = there();
        const speed = 1 / OPEN_S;
        open = loaded ? Math.min(1, open + dt * speed) : open + dt * speed * Math.max(0.03, 1 - open / 0.5) * (open < 0.62 ? 1 : 0);
        if (open >= 1 && was < 1) {
          shutter = time;
          thud(0.9);
        }
      }
      const swing = 1 - (1 - open) ** 1.8;
      for (const { hinge, s } of leaves) hinge.rotation.y = s * -1.42 * swing;
      const beam = ease(open * 1.5);
      const t = time;
      const wave = flicker(t, motion);
      // 문이 열리면 불빛의 자리가 문 안으로 옮겨 간다
      all.fire.value.set(0, 2.4, pull(all.fire.value.z, open > 0.1 ? DOOR + 0.8 : camera.position.z - 4, dt, 420));
      all.glow.value.setRGB(1.25 * torchTint[0], 0.76 * torchTint[1], 0.44 * torchTint[2], '').multiplyScalar(wave * (1 + beam * 1.5));
      const step = Math.floor(t * 8);
      for (const [i, f] of fires.entries()) {
        show(f.mesh, torch[(step + i) % 4].uv);
        f.halo.material.opacity = 0.42 * flicker(t + f.at, motion);
      }
      room.visible = open > 0;
      seam.material.opacity = open > 0 ? 0.75 * (1 - ease(open * 2.2)) : 0.1 + 0.06 * Math.sin(t * 3);
      spill.material.opacity = 0.62 * beam;
      spill.scale.x = 0.25 + 0.9 * swing;
      beams.forEach((b, i) => (b.material.opacity = 0.2 * beam * (0.65 + 0.35 * Math.sin(t * 1.3 + i * 1.9))));
      sun.material.opacity = 0.35 + 0.45 * beam;
      // 군주의 그림자: 문이 반쯤 열릴 때 짙어졌다가 빛에 잠긴다
      last = shutter ? (time - shutter) / END_S : 0;
      shade.uniforms.fade.value = ease((open - 0.28) * 3.2) * (1 - ease((last - 0.3) * 2.2));
      king.scale.setScalar(0.94 + 0.08 * open + 0.03 * last);
      veil.material.opacity = 0.16 * beam + 0.62 * ease(last * 1.3);
      flood.material.opacity = 0.72 * ease((last - 0.42) * 1.9);
      if (open > 0.1 && rand() < dt * 40) dust.add((rand() - 0.5) * 3 * swing, rand() * 3.4, DOOR + 0.6, (rand() - 0.5) * 0.4, 0.05, 1.4 + rand() * 1.8, 1.6 + rand(), 0.014);
      dust.update(dt);
      if (!over && last >= 1) {
        over = true;
        trip.done?.();
      }
    },
    dispose() {},
  };
}
