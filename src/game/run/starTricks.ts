import type Phaser from 'phaser';
import { ensureSprites, spriteViews, type SpriteName } from '../../art/sprites';
import { SLAB_DROP } from '../../art/terrainArt';
import { depthOf, gridToWorld, worldToGrid } from '../../iso';
import { sound } from '../../sound/engine';
import type { RunSpots } from '../runMaps';
import type { Tile } from '../world';
import { Layer, paint } from './layer';
import { isAt, mid, type LandTricks, type Trick, type TrickDesk } from './trick';

/**
 * 별 바다 위 작은 맵의 기믹 넷(2026-12-28): 빛나는 꼬리를 끄는 무리, 도는 천구의, 별자리를 잇는 징검돌, 같은 별자리의 상자.
 * 빛은 모두 별의 은백색이고 한 번 그려 둔 그림을 옮기기만 한다. 움직임을 줄인 기기에서는 맴돌거나 흔들리지 않는다.
 */
type Image = Phaser.GameObjects.Image;
type Scene = Phaser.Scene;
type XY = readonly [x: number, y: number];
type Pt = { x: number; y: number };
type Spots<K extends keyof RunSpots> = NonNullable<RunSpots[K]>;

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 바닥에 붙는 빛(그늘 위, 사람과 물건 아래), 물 위의 선(바깥 그림 위, 바닥판 아래), 머리 위에 뜨는 것(이름표 아래) */
const DEPTH_FLOOR = 0.7;
const DEPTH_WATER = -0.7;
const DEPTH_OVER = 49_990;

/** 옅게 번지는 빛 */
const moteArt = (scene: Scene) =>
  paint(scene, 'star-mote', 32, 32, (g) => {
    const light = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    for (const [at, k] of [[0, 0.9], [0.25, 0.42], [1, 0]]) light.addColorStop(at, `rgba(214,228,250,${k})`);
    g.fillStyle = light;
    g.fillRect(0, 0, 32, 32);
  });
/** 끝이 뾰족한 가는 네 갈래 별 */
const glintArt = (scene: Scene) =>
  paint(scene, 'star-glint', 17, 17, (g) => {
    for (let k = -8; k <= 8; k++) {
      g.fillStyle = `rgba(232,240,252,${((1 - Math.abs(k) / 9) ** 1.6).toFixed(3)})`;
      g.fillRect(8, 8 + k, 1, 1);
      g.fillRect(8 + k, 8, 1, 1);
    }
    g.fillStyle = '#ffffff';
    g.fillRect(7, 8, 3, 1);
    g.fillRect(8, 7, 1, 3);
  });
/** 가로로 긴 빛 한 토막: 가운데가 밝고 가장자리가 없다 */
const streakArt = (scene: Scene) =>
  paint(scene, 'star-streak', 32, 16, (g) => {
    g.scale(1, 0.5);
    const light = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    for (const [at, k] of [[0, 0.95], [0.3, 0.5], [0.65, 0.14], [1, 0]]) light.addColorStop(at, `rgba(216,230,252,${k})`);
    g.fillStyle = light;
    g.fillRect(0, 0, 32, 32);
  });
/** 물에 그어지는 은빛 선 */
const threadArt = (scene: Scene) =>
  paint(scene, 'star-thread', 32, 7, (g) => {
    for (const [y, k] of [[0, 0.05], [1, 0.13], [2, 0.3], [3, 0.95], [4, 0.3], [5, 0.13], [6, 0.05]]) {
      g.fillStyle = `rgba(220,232,252,${k})`;
      g.fillRect(0, y, 32, 1);
    }
  });

/** 별 하나가 반짝 켜졌다 사그라든다 */
function pop(layer: Layer, x: number, y: number, up: number, depth: number, big = 1) {
  const image = layer.put(glintArt(layer.host.scene), () => ({ x, y }), (one) => {
    const at = layer.ground(x, y);
    one.setPosition(Math.round(at.x), Math.round(at.y - up));
  });
  image.setBlendMode('ADD').setDepth(depth).setScale(0.3 * big);
  layer.host.scene.tweens.chain({ targets: image, tweens: [{ scale: 1.5 * big, duration: 130, ease: 'Quad.easeOut' }, { scale: 0.4 * big, alpha: 0, duration: 460, ease: 'Sine.easeIn' }], onComplete: () => layer.drop(image) });
}

// ── 꼬리를 끄는 무리 ──
/** 무리가 한 칸을 가는 때(ms), 꼬리가 시작하고 끝나는 곳(무리에서 뒤로, 칸), 밟은 것으로 치는 거리(칸) */
const WALK_MS = 1000;
const TAIL = [0.35, 3.3] as const;
const STEP_ON = 0.6;
/** 꼬리를 누르면 이만큼 뒤로 다가간다. 가는 사이에도 꼬리 안이다(칸) */
const AIM_BACK = 1.8;
const LIT_MS = 3000;
const BITS = 15;
const SPARKS = 4;

function tailOn(desk: TrickDesk): Trick {
  const { host } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const still = calm();
  const bit = (key: string, depth: number) => layer.put(key, () => ({ x: 0, y: 0 }), () => undefined).setBlendMode('ADD').setDepth(depth).setVisible(false);
  const back = (i: number, n: number) => TAIL[0] + ((TAIL[1] - TAIL[0]) * i) / (n - 1);
  const bits = Array.from({ length: BITS }, (_, i) => ({ image: bit(streakArt(scene), DEPTH_FLOOR), k: 1 - i / BITS }));
  const sparks = Array.from({ length: SPARKS }, (_, i) => ({ image: bit(glintArt(scene), DEPTH_FLOOR + 0.01), far: 0.75 + i * 0.68, k: 1 - i / (SPARKS + 1) }));
  // 몸에 옮아 붙은 빛: 몸과 발밑의 번짐과, 1초마다 하나씩 꺼지는 별 셋
  const halo = bit(moteArt(scene), DEPTH_FLOOR);
  const aura = bit(moteArt(scene), DEPTH_OVER - 1);
  const orbs = [0, 1, 2].map(() => bit(glintArt(scene), DEPTH_OVER));
  let until = 0;
  let shown = true;
  let time = 0;

  const trail = (far: number) => {
    const spot = desk.spot();
    return (spot && desk.mobs()?.trail(spot, far)) || null;
  };
  const world = (t: Pt) => layer.ground(t.x + 0.5, t.y + 0.5);
  /** 꼬리를 고르게 나눈 점들. 토막은 이웃한 두 점 사이에 놓인다 */
  const cells: Pt[] = [];
  const drag = (now: number) => {
    let p: Pt | null = null;
    for (let i = 0; i <= BITS; i++) {
      const at = trail(back(i, BITS + 1));
      if (!at) return;
      cells[i] = at;
      const q = world(at);
      const from: Pt | null = p;
      p = q;
      if (!from) continue;
      const { image, k } = bits[i - 1];
      image.setPosition((from.x + q.x) / 2, (from.y + q.y) / 2 - 3).setRotation(Math.atan2(q.y - from.y, q.x - from.x));
      image.setScale(0.62 + 0.2 * k, 0.16 + 0.62 * k).setAlpha(0.12 + 0.7 * k);
    }
    sparks.forEach(({ image, far, k }, i) => {
      const at = trail(far);
      if (!at) return;
      const p = world(at);
      image.setPosition(Math.round(p.x + (i % 2 ? 5 : -5)), Math.round(p.y - 5)).setScale(0.55 + 0.4 * k).setAlpha(still ? 0.6 * k : k * (0.35 + 0.65 * Math.abs(Math.sin(now / 420 + i * 1.9))));
    });
  };
  const wear = (now: number) => {
    const left = until - now;
    const on = left > 0;
    if (halo.visible !== on) for (const one of [halo, aura]) one.setVisible(on);
    if (!on) {
      for (const orb of orbs) if (orb.visible) orb.setVisible(false);
      return;
    }
    const me = world(host.at());
    halo.setPosition(me.x, me.y).setScale(1.4 + (left / LIT_MS) * 0.9, 0.7 + (left / LIT_MS) * 0.45).setAlpha(Math.min(1, left / 500));
    aura.setPosition(me.x, me.y - 20).setScale(1.2, 1.8).setAlpha(Math.min(0.5, (left / LIT_MS) * 0.35 + 0.15, left / 700));
    orbs.forEach((orb, i) => {
      const mine = left - (LIT_MS / 3) * i;
      orb.setVisible(mine > 0);
      if (mine <= 0) return;
      const a = (still ? 0 : now / 330) + (i * Math.PI * 2) / 3;
      const k = Math.min(1, mine / 260);
      orb.setPosition(Math.round(me.x + Math.cos(a) * 17), Math.round(me.y - 24 + Math.sin(a) * 7)).setScale((0.75 + 0.25 * Math.sin(a)) * (0.4 + 0.6 * k)).setAlpha(k * (0.72 + 0.28 * Math.sin(a)));
    });
  };

  return {
    update: (now) => {
      time = now;
      const spot = desk.spot();
      const body = spot && desk.mobs()?.imageOf(spot);
      const on = !!body?.visible && !!trail(0);
      if (on !== shown || !bits[0].image.visible) {
        shown = on;
        for (const { image } of [...bits, ...sparks]) image.setVisible(on);
      }
      if (on) {
        drag(now);
        const { x, y } = host.at();
        if (!desk.held())
          for (let i = 3; i < BITS; i++) {
            const at = cells[i];
            if (Math.hypot(at.x - x, at.y - y) > STEP_ON) continue;
            if (until <= now) {
              sound.play('run_tail');
              pop(layer, x + 0.5, y + 0.5, 22, DEPTH_OVER, 1.4);
            }
            until = now + LIT_MS;
            break;
          }
      }
      wear(on ? now : until);
    },
    meet: () => {
      const [mobs, spot] = [desk.mobs(), desk.spot()];
      if (!mobs || !spot || until <= time) return null;
      sound.play('trip_wake');
      mobs.stagger(spot);
      const { x, y } = mobs.trail(spot, 0) ?? host.tile();
      for (const [dx, dy] of [[0, 0], [0.4, -0.2], [-0.3, 0.3]]) pop(layer, x + 0.5 + dx, y + 0.5 + dy, 26 + dx * 20, DEPTH_OVER, 1.5);
      return 'tail';
    },
    hit: (wx, wy) => {
      if (!shown || !bits.some(({ image }) => Math.abs(image.x - wx) < 15 && Math.abs(image.y - wy) < 13)) return null;
      return () => {
        const at = until > time ? null : trail(AIM_BACK);
        return at ? { x: Math.round(at.x), y: Math.round(at.y) } : undefined;
      };
    },
    destroy: () => layer.destroy(),
  };
}

// ── 천구의 ──
/** 막대가 빠지는 때, 고리가 돌기 시작하는 때(run_gear의 때), 행성이 도는 동안, 강적에 닿기 이만큼 앞에 run_orbit을 부른다(ms) */
const BAR_MS = 130;
const GEAR_MS = 500;
const SPIN_MS = 1650;
const ORBIT_LEAD_MS = 367;
/** 축의 높이(px), 팔의 처음과 끝 길이(칸), 멈춰 있던 팔과 강적 쪽의 각. 그림(st-orrery, -turned)과 같은 값이다 */
const HUB_UP = 40;
const ARM = [2, 3.1] as const;
const FROM = Math.atan2(-1.2, 1.6);
const TO = Math.PI + Math.PI * 2;
const RING_FRAMES = 16;
const RING_W = 50;
const RING_H = 50;

/** 세로 축으로 도는 놋쇠 고리 셋(반 바퀴에 열여섯 장). 앞이 밝고 뒤가 어둡다 */
function ringsArt(scene: Scene) {
  const key = paint(scene, 'star-rings', RING_W * RING_FRAMES, RING_H, (g) => {
    const rings = [[0, 0], [1.2, 0.5], [Math.PI / 2 - 0.25, 2.2]];
    for (let f = 0; f < RING_FRAMES; f++) {
      const turn = (f / RING_FRAMES) * Math.PI;
      const dots: { x: number; y: number; z: number }[] = [];
      for (const [tilt, way] of rings)
        for (let n = 0; n < 150; n++) {
          const a = (n / 75) * Math.PI;
          // 기운 고리를 세로 축으로 돌린다.
          const [px, py, pz] = [Math.cos(a), Math.sin(a) * Math.sin(tilt), Math.sin(a) * Math.cos(tilt)];
          const [c, s] = [Math.cos(turn + way), Math.sin(turn + way)];
          const [x, z] = [px * c + pz * s, pz * c - px * s];
          dots.push({ x: Math.round(f * RING_W + RING_W / 2 + x * 21), y: Math.round(RING_H / 2 - py * 19 + z * 8), z });
        }
      dots.sort((p, q) => p.z - q.z);
      const orb = () => {
        for (const [r, color] of [[5, '#1c1a16'], [4, '#b9a67c'], [3, '#efe6cc']] as const) {
          g.fillStyle = color;
          g.beginPath();
          g.arc(f * RING_W + RING_W / 2, RING_H / 2, r, 0, Math.PI * 2);
          g.fill();
        }
      };
      for (const half of [-1, 1]) {
        const mine = dots.filter(({ z }) => (half < 0 ? z < 0 : z >= 0));
        g.fillStyle = '#1c1a16';
        for (const { x, y } of mine) g.fillRect(x - 1, y - 1, 3, 3);
        for (const { x, y, z } of mine) {
          g.fillStyle = z > 0.45 ? '#c9ac6c' : z > -0.2 ? '#957a48' : '#5e4d30';
          g.fillRect(x, y, 1, 1);
        }
        if (half < 0) orb();
      }
    }
  });
  const texture = scene.textures.get(key);
  if (!texture.has('0')) for (let f = 0; f < RING_FRAMES; f++) texture.add(`${f}`, 0, f * RING_W, 0, RING_W, RING_H);
  return key;
}
const beamArt = (scene: Scene) =>
  paint(scene, 'star-beam', 16, 4, (g) => ['#28261e', '#8c8054', '#5c563a', '#28261e'].forEach((color, y) => {
    g.fillStyle = color;
    g.fillRect(0, y, 16, 1);
  }));

function orreryOn(desk: TrickDesk, orrery: Spots<'orrery'>): Trick {
  const { host, fx, spots } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const [base, turned, arm, bar] = [orrery.base, orrery.turned, orrery.arm, 'land/st-orrery-bar'] as SpriteName[];
  const [ox, oy] = orrery.at;
  const axis = { x: ox + 1.5, y: oy + 1.5 };
  const ready = ensureSprites([base, arm, bar, ...spriteViews(turned)]);
  let used = false;
  let struck = false;

  const pull = async () => {
    const prop = host.prop(ox, oy);
    if (!prop || used) return;
    used = true;
    desk.hold(true);
    host.halt();
    host.face(Math.sign(axis.x - orrery.stand[0] - 0.5), Math.sign(axis.y - orrery.stand[1] - 0.5));
    await ready;
    if (!desk.alive()) return;
    const t0 = performance.now();
    sound.play('run_gear');
    await fx.shake(prop, 2, BAR_MS, 1);
    if (!desk.alive()) return;

    const v = { a: FROM, long: ARM[0] as number };
    prop.art(base);
    const deep = () => Math.max(...prop.images().map((image) => image.depth));
    const hub = () => {
      const at = layer.ground(axis.x, axis.y);
      return { x: at.x, y: at.y - HUB_UP };
    };
    const tip = () => ({ x: axis.x + Math.cos(v.a) * v.long, y: axis.y + Math.sin(v.a) * v.long });
    const end = () => {
      const [from, to, at] = [gridToWorld(axis.x, axis.y), gridToWorld(tip().x, tip().y), hub()];
      return { x: at.x + to.x - from.x, y: at.y + to.y - from.y, front: to.y >= from.y };
    };
    const rings = layer.put(ringsArt(scene), () => axis, (image) => {
      const at = hub();
      image.setOrigin(0.5, 0.5).setPosition(at.x, at.y - 15).setDepth(deep() + 0.3);
    });
    const beam = layer.put(beamArt(scene), () => axis, (image) => {
      const [from, to] = [hub(), end()];
      image.setOrigin(0, 0.5).setPosition(from.x, from.y).setRotation(Math.atan2(to.y - from.y, to.x - from.x)).setDisplaySize(Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)), 4);
      const depth = deep() + (to.front ? 0.4 : 0.2);
      if (image.depth !== depth) image.setDepth(depth);
    });
    const sheet = scene.textures.get(host.texture(arm));
    if (!sheet.has('ball')) sheet.add('ball', 0, 38, 0, 20, 17);
    const ball = layer.put(host.texture(arm), tip, (image) => {
      const to = end();
      image.setPosition(Math.round(to.x), Math.round(to.y));
      const near = depthOf(Math.floor(tip().x), Math.floor(tip().y)) + 1;
      const depth = to.front ? Math.max(deep() + 0.41, near) : Math.min(deep() + 0.21, near);
      if (image.depth !== depth) image.setDepth(depth);
    });
    ball.setFrame('ball');
    let frame = -1;
    const swing = () => {
      if (!ball.active) return;
      layer.redo(beam);
      layer.redo(ball);
      const next = ((Math.floor((v.a / Math.PI) * RING_FRAMES) % RING_FRAMES) + RING_FRAMES) % RING_FRAMES;
      if (next !== frame) rings.setFrame(`${(frame = next)}`);
    };
    swing();

    // 빠진 막대가 튀어 바닥에 떨어진다.
    const from = layer.ground(axis.x, axis.y);
    const rod = scene.add.image(from.x + 3, from.y - 7, host.texture(bar)).setDepth(deep() + 0.5);
    layer.keep(rod);
    scene.tweens.add({ targets: rod, x: rod.x - 34, angle: -300, duration: 520 });
    scene.tweens.chain({ targets: rod, tweens: [{ y: rod.y - 20, duration: 180, ease: 'Quad.easeOut' }, { y: from.y + 32, duration: 340, ease: 'Bounce.easeOut' }, { alpha: 0, delay: 900, duration: 400 }], onComplete: () => layer.drop(rod) });

    await nap(Math.max(0, GEAR_MS - (performance.now() - t0)));
    if (!desk.alive()) return;
    scene.time.delayedCall(SPIN_MS - ORBIT_LEAD_MS, () => desk.alive() && sound.play('run_orbit'));
    // 느리게 떼어 점점 빨라지고, 마지막 반 바퀴에 팔이 뻗는다.
    const spin = { t: 0 };
    await layer.tween({
      targets: spin,
      t: 1,
      duration: SPIN_MS,
      onUpdate: () => {
        v.a = FROM + (TO - FROM) * spin.t ** 2.1;
        const out = Math.min(1, Math.max(0, (spin.t - 0.72) / 0.28));
        v.long = ARM[0] + (ARM[1] - ARM[0]) * out * out * (3 - 2 * out);
        swing();
      },
    });
    if (!desk.alive()) return;
    v.a = TO;
    v.long = ARM[1];
    swing();
    const [mobs, spot] = [desk.mobs(), desk.spot()];
    const [hx, hy] = orrery.hit;
    if (!calm()) host.shake(170, 0.005);
    if (mobs && spot) {
      struck = true;
      const at = mobs.bodyOf(spot);
      mobs.stagger(spot);
      const image = mobs.imageOf(spot);
      if (image && image.alpha < 0.9) scene.tweens.add({ targets: image, alpha: 0.9, duration: 80, hold: 520, yoyo: true });
      if (at) fx.hurt({ x: at.x, y: at.top - 34 }, 1, 0.9);
    }
    for (const [dx, dy, up] of [[0, 0, 40], [0.3, -0.4, 52], [-0.2, 0.4, 30]]) pop(layer, tip().x + dx, tip().y + dy, up, DEPTH_OVER, 1.3);
    fx.dust(hx + 0.5, hy + 0.5, 6, 1.4);
    // 부딪힌 만큼 되튀었다가 멎는다.
    for (const [a, duration] of [[TO - 0.16, 120], [TO, 170]]) await layer.tween({ targets: v, a, duration, ease: 'Sine.easeInOut', onUpdate: swing });
    if (!desk.alive()) return;
    prop.art(turned);
    for (const image of [rings, beam, ball]) layer.drop(image);
    desk.hold(false);
  };
  const cells = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x): XY => [ox + x, oy + y]));
  desk.use('run-orrery', '빼기 · 쇠막대', cells, orrery.stand, () => !used, () => void pull());
  return {
    meet: () => (struck ? 'orrery' : null),
    // 돌리기 전에는 천구의와 강적을 함께 담는다.
    focus: () => (used ? null : { x: (axis.x + spots.foe!.at[0] + 0.5) / 2, y: (axis.y + spots.foe!.at[1] + 0.5) / 2 }),
    destroy: () => layer.destroy(),
  };
}

// ── 별자리를 잇는 징검돌 ──
/** 한 번 뛰는 때(내려 숨 고르는 것까지)와, 물가에 멈춰 선 뒤 뛰기까지(ms) */
const LEAP_MS = 640;
const READY_MS = 160;
const LEAPS = ['run_leap', 'run_leap_2', 'run_leap_3', 'run_leap_4'] as const;

function leapOn(desk: TrickDesk, leap: Spots<'leap'>): Trick {
  const { host } = desk;
  const world = host.world();
  const layer = new Layer(host);
  const still = calm();
  const nodes: readonly XY[] = [leap.a, ...leap.stones, leap.b];
  const last = nodes.length - 1;
  const keyOf = (x: number, y: number) => x * 1000 + y;
  /** 그 물가에서 걸어서 닿는 칸들 */
  const reach = ([x, y]: XY) => {
    const seen = new Set([keyOf(x, y)]);
    const line: Tile[] = [{ x, y }];
    for (const at of line)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const key = keyOf(at.x + dx, at.y + dy);
        if ((!dx && !dy) || seen.has(key) || !world.canStep(at, dx, dy)) continue;
        seen.add(key);
        line.push({ x: at.x + dx, y: at.y + dy });
      }
    return seen;
  };
  const lands = [reach(leap.a), reach(leap.b)] as const;
  /** 칸이 어느 물가의 땅인지(0은 들어온 쪽). 막힌 칸은 이웃으로 본다. 어느 쪽도 아니면 -1 */
  const sideOf = ({ x, y }: Tile) => {
    const own = lands.findIndex((land) => land.has(keyOf(x, y)));
    if (own >= 0) return own;
    return lands.findIndex((land) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => land.has(keyOf(x + dx, y + dy))));
  };
  const onStones = ({ x, y }: Tile) => leap.stones.some(([sx, sy]) => Math.abs(sx - x) <= 1 && Math.abs(sy - y) <= 1);
  const center = ([x, y]: XY) => ({ x: x + 0.5, y: y + 0.5 });

  // 물에 그어지는 선(돌과 돌 사이)과 돌마다의 별
  const threads: { image: Image; v: { k: number } }[] = [];
  const stars: Image[] = [];
  const thread = (i: number) => {
    const [a, b] = [center(nodes[i]), center(nodes[i + 1])];
    const v = { k: 0 };
    const image = layer.put(threadArt(host.scene), () => a, (one) => {
      const [p, q] = [gridToWorld(a.x, a.y), gridToWorld(b.x, b.y)];
      one.setOrigin(0, 0.5).setPosition(p.x, p.y + SLAB_DROP).setRotation(Math.atan2(q.y - p.y, q.x - p.x)).setDisplaySize(Math.max(1, Math.hypot(q.x - p.x, q.y - p.y) * v.k), 7);
    });
    image.setBlendMode('ADD').setDepth(DEPTH_WATER).setAlpha(0.85);
    threads[i] = { image, v };
    void layer.tween({ targets: v, k: 1, duration: LEAP_MS * 0.85, ease: 'Sine.easeInOut', onUpdate: () => image.active && layer.redo(image) });
  };
  const star = (i: number) => {
    const at = center(nodes[i]);
    pop(layer, at.x, at.y, 2, DEPTH_FLOOR + 0.02, 1.2);
    stars[i] = layer.put(glintArt(host.scene), () => at, (one) => {
      const p = layer.ground(at.x, at.y);
      one.setPosition(Math.round(p.x), Math.round(p.y - 2));
    }).setBlendMode('ADD').setDepth(DEPTH_FLOOR + 0.01).setAlpha(0.9);
  };
  /** 다 이어진 별자리가 한 번 빛난다 */
  const shine = () => {
    sound.play('run_glint');
    for (const { image } of threads) {
      image.setAlpha(1);
      layer.host.scene.tweens.add({ targets: image, scaleY: { from: still ? 1 : 2.6, to: 1 }, alpha: 0.55, duration: 1100, ease: 'Sine.easeOut' });
    }
    if (!still) nodes.forEach((node, i) => pop(layer, center(node).x, center(node).y, 2, DEPTH_FLOOR + 0.02, i && i < last ? 2 : 1.3));
  };

  let riding = false;
  /** 지금 뛰어 내릴 자리(nodes의 몇째)와 가는 쪽, 이번에 몇 번째로 뛰는지 */
  let node = 0;
  let way: 1 | -1 = 1;
  let nth = 0;
  let want: Tile | null = null;
  /** 막 내려선 물가. 한 번 벗어나야 다시 뛴다 */
  let stood = -1;
  let since = 0;
  const jump = (to: number) => {
    const i = Math.min(node, to);
    if (!threads[i]) thread(i);
    node = to;
    if (nth < LEAPS.length) sound.play(LEAPS[nth]);
    nth++;
    host.leap({ x: nodes[to][0], y: nodes[to][1] }, LEAP_MS);
  };
  const across = () => sideOf(host.tile()) === 1;

  return {
    update: (now) => {
      const body = host.body();
      if (riding) {
        if (body.gliding) return;
        if (!stars[node] && node && node < last) star(node);
        if (node && node < last) return jump(node + way);
        riding = false;
        stood = node;
        if (threads.filter(Boolean).length === last && way > 0) shine();
        desk.hold(false);
        const goal = want;
        want = null;
        if (goal && !isAt(goal, nodes[node])) host.walkTo(goal);
        return;
      }
      const me = host.tile();
      const here = nodes.findIndex((one) => isAt(me, one));
      if (here < 0) stood = -1;
      if (here < 0 || body.moving) {
        since = now;
        return;
      }
      if (!body.ready || desk.held() || !host.free()) return;
      const shore = here === 0 || here === last;
      const called = want !== null && (!shore || sideOf(want) !== (here ? 1 : 0));
      if (!called && shore && (here === stood || now - since < READY_MS)) return;
      way = here === 0 ? 1 : here === last ? -1 : want && sideOf(want) === 0 ? -1 : 1;
      riding = true;
      node = here;
      nth = 0;
      desk.hold(true);
      host.halt();
      jump(here + way);
    },
    via: (to) => {
      if (!to) {
        want = null;
        return null;
      }
      if (riding) {
        if (sideOf(to) === (way > 0 ? 1 : 0)) want = to;
        return host.tile();
      }
      const mine = sideOf(host.tile());
      const side = sideOf(to);
      // 돌이나 그 둘레의 물을 눌러도 건너간다.
      const goal = side < 0 && onStones(to) ? { x: nodes[mine ? 0 : last][0], y: nodes[mine ? 0 : last][1] } : to;
      if (side === mine || (side < 0 && goal === to)) {
        want = null;
        return null;
      }
      want = goal;
      const [x, y] = nodes[mine === 1 ? last : 0];
      return mine < 0 ? host.tile() : { x, y };
    },
    get waiting() {
      return riding || want !== null;
    },
    lucky: () => true,
    // 건너기 전에는 건너편 땅을 함께 담는다.
    focus: () => (across() ? null : { x: leap.b[0] + 2, y: leap.b[1] + 1 }),
    destroy: () => layer.destroy(),
  };
}

// ── 같은 별자리의 상자 ──
/** 첫 별이 켜지기까지와 별 사이(ms) */
const DRAW_FIRST_MS = 700;
const DRAW_MS = 430;
/** 별지도와 상자 위에 뜨는 높이(px) */
const PLATE_UP = 44;
const CHEST_UP = 44;
const CHAIN_MS = 210;
const CHAIN_GAP_MS = 100;
/** 별자리 셋(너비 48, 높이 36): 지그재그로 열린 것, 둥글게 닫힌 것, 엇갈린 십자. 별은 켜지는 차례대로이고 선은 양 끝이 켜지면 이어진다 */
const SIGNS: readonly { stars: readonly XY[]; lines: readonly XY[] }[] = [
  { stars: [[4, 8], [14, 28], [24, 10], [34, 28], [44, 8]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { stars: [[24, 4], [42, 15], [35, 32], [13, 32], [6, 15]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] },
  { stars: [[24, 3], [8, 13], [24, 14], [40, 13], [24, 33]], lines: [[0, 2], [1, 2], [2, 3], [2, 4]] },
];
const SIGN_W = 48;
const SIGN_H = 36;
const SIGN_PAD = 6;

/** 별자리 하나를 켜진 별의 수(0~5)마다 한 장씩. big은 크기의 배수 */
function signArt(scene: Scene, n: number, big: number) {
  const [w, h] = [Math.round(SIGN_W * big) + SIGN_PAD * 2, Math.round(SIGN_H * big) + SIGN_PAD * 2];
  const { stars, lines } = SIGNS[n];
  const key = paint(scene, `star-sign-${n}-${big}`, w * 6, h, (g) => {
    g.lineCap = 'round';
    for (let lit = 0; lit <= 5; lit++) {
      const at = ([x, y]: XY) => [lit * w + SIGN_PAD + Math.round(x * big) + 0.5, SIGN_PAD + Math.round(y * big) + 0.5] as const;
      // 밝은 바닥 위에서도 읽히게 어두운 번짐을 먼저 깐다.
      for (const [wide, color] of [[7, 'rgba(8,13,26,.34)'], [4, 'rgba(8,13,26,.5)'], [1.4, 'rgba(206,221,248,.95)']] as const) {
        g.strokeStyle = color;
        g.lineWidth = wide;
        for (const [a, b] of lines) {
          if (Math.max(a, b) >= lit) continue;
          g.beginPath();
          g.moveTo(...at(stars[a]));
          g.lineTo(...at(stars[b]));
          g.stroke();
        }
      }
      for (const one of stars.slice(0, lit)) {
        const [x, y] = at(one).map(Math.floor);
        g.fillStyle = 'rgba(8,13,26,.6)';
        g.beginPath();
        g.arc(x + 0.5, y + 0.5, 4.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(214,228,250,.7)';
        g.fillRect(x - 4, y, 9, 1);
        g.fillRect(x, y - 4, 1, 9);
        g.fillStyle = '#ffffff';
        g.fillRect(x - 1, y - 1, 3, 3);
        g.fillRect(x - 2, y, 5, 1);
        g.fillRect(x, y - 2, 1, 5);
      }
    }
  });
  const texture = scene.textures.get(key);
  if (!texture.has('0')) for (let i = 0; i <= 5; i++) texture.add(`${i}`, 0, i * w, 0, w, h);
  return key;
}

function chartOn(desk: TrickDesk, chart: Spots<'chart'>): Trick {
  const { host, fx, spots } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const chests = spots.chests!;
  // 상자마다 다른 별자리, 그 가운데 하나가 별지도에 뜬다.
  const signs = [0, 1, 2].map((n) => ({ n, at: Math.random() })).sort((a, b) => a.at - b.at).map(({ n }) => n);
  const real = Math.floor(Math.random() * chests.length);
  const float = (n: number, big: number, x: number, y: number, up: number) =>
    layer.put(signArt(scene, n, big), () => ({ x, y }), (image) => {
      const at = layer.ground(x, y);
      image.setPosition(Math.round(at.x), Math.round(at.y - up)).setDepth(DEPTH_OVER);
    });
  const lid = (i: number, open: () => void, quiet: boolean) => {
    open();
    chests.forEach(({ at }, k) => {
      const prop = k === i ? undefined : host.prop(...at);
      if (!prop) return;
      if (quiet) return fx.chain(prop, ...at, true);
      scene.time.delayedCall(CHAIN_MS + CHAIN_GAP_MS * k, () => {
        if (!desk.alive()) return;
        sound.play('run_chain');
        fx.chain(prop, ...at);
      });
    });
  };
  if (desk.opened) return { choose: (i, open) => lid(i, open, true), destroy: () => layer.destroy() };

  const plate = mid(chart.plate);
  const sky = float(signs[real], 1.15, plate.x, plate.y, PLATE_UP).setFrame('0');
  const over = chests.map(({ at: [x, y] }, i) => float(signs[i], 0.9, x + 0.5, y + 0.5, CHEST_UP).setFrame('5').setAlpha(0.9));
  let lit = 0;
  const timer = scene.time.addEvent({
    delay: DRAW_MS,
    startAt: DRAW_MS - DRAW_FIRST_MS,
    repeat: 4,
    callback: () => {
      sky.setFrame(`${++lit}`);
      sound.play('run_chart');
      if (calm()) return;
      const [x, y] = SIGNS[signs[real]].stars[lit - 1];
      const spark = scene.add.image(sky.x + (x - SIGN_W / 2) * 1.15, sky.y + (y - SIGN_H / 2) * 1.15, glintArt(scene)).setBlendMode('ADD').setDepth(DEPTH_OVER + 1).setScale(0.4);
      layer.keep(spark);
      scene.tweens.chain({ targets: spark, tweens: [{ scale: 1.7, duration: 130, ease: 'Quad.easeOut' }, { scale: 0.5, alpha: 0, duration: 420 }], onComplete: () => layer.drop(spark) });
    },
  });
  return {
    lucky: (i) => i === real,
    press: () => {
      timer.remove();
      sky.setFrame('5');
    },
    choose: (i, open, quiet) => {
      lid(i, open, quiet);
      // 별지도와 같은 별자리가 밝아지고 나머지는 스러진다.
      const same = [sky, over[real]];
      scene.tweens.add({ targets: same, alpha: 1, scale: { from: 1.18, to: 1 }, duration: 520, ease: 'Sine.easeOut' });
      scene.tweens.add({ targets: over.filter((_, k) => k !== real), alpha: 0.16, duration: 420 });
    },
    destroy: () => {
      timer.remove();
      layer.destroy();
    },
  };
}

// ── 군주 ──
/** 좁은 화면에서는 들어설 때 군주를 가운데에 이만큼 보이고 나에게 돌아온다(ms) */
const GAZE_MS = 1300;
const GAZE_BACK_MS = 800;
/** 이만큼보다 좁으면(칸을 그리는 배율의 px) 군주의 활과 몸이 옆으로 잘린다 */
const GAZE_WIDTH = 300;

/** 큰 군주의 이름표까지 담기게 화면이 더 올려다보는 높이(칸을 그리는 배율의 px) */
const LORD_UP = 40;

function lordOn({ host, spots }: TrickDesk): Trick {
  const [fx, fy] = spots.foe!.at;
  const focus = () => {
    const at = gridToWorld(fx + 0.5, fy + 0.5);
    const { gx: x, gy: y } = worldToGrid(at.x, at.y - LORD_UP);
    return { x, y };
  };
  const cam = host.scene.cameras.main;
  if (calm() || cam.width / cam.zoom > GAZE_WIDTH) return { focus, destroy: () => undefined };
  // 걷기 시작하면 바로 돌아온다.
  let end = performance.now() + GAZE_MS;
  return {
    update: (now) => {
      if (host.body().moving) end = Math.min(end, now);
    },
    focus,
    gaze: () => {
      const k = Math.min(1, Math.max(0, 1 - (performance.now() - end) / GAZE_BACK_MS));
      return k * k * (3 - 2 * k);
    },
    destroy: () => undefined,
  };
}

/** 별 바다의 기믹 */
export const STAR_TRICKS: LandTricks = {
  make(desk) {
    const { kind, name, spots } = desk;
    if (kind === 'fight' && name === 'tail' && spots.tail) return tailOn(desk);
    if (kind === 'elite' && name === 'orrery' && spots.orrery && spots.foe) return orreryOn(desk, spots.orrery);
    if (kind === 'boss' && spots.foe) return lordOn(desk);
    if (kind === 'chest' && spots.leap) return leapOn(desk, spots.leap);
    if (kind === 'chest' && spots.chart && spots.chests) return chartOn(desk, spots.chart);
    return null;
  },
  roam: ({ tail }, name) => (tail && name === 'tail' ? { loop: { cells: tail.loop, ms: WALK_MS } } : undefined),
};
