import type Phaser from 'phaser';
import { glossOf } from '../../art/castleLook';
import { ensureSprites, type SpriteName } from '../../art/sprites';
import { depthOf, gridToWorld, keepDepth, worldToGrid } from '../../iso';
import { sound } from '../../sound/engine';
import type { Avatar } from '../avatar';
import { builtCells, hillMap, type HillMapId } from '../hillMaps';
import { propArt } from '../interiorTurn';
import type { RunCell as Cell, RunSpots } from '../runMaps';
import type { Tile } from '../world';
import { Layer, paint } from './layer';
import { above, lordOn, peek } from './peek';
import type { LandTricks, Trick, TrickDesk } from './trick';
import { CHEST_BIG } from './treasure';

/**
 * 옛 성의 작은 맵의 기믹 넷(2026-12-28): 서로 이어진 두 그림, 태엽 악기가 부른 왈츠, 미늘창을 내렸다 올리는 갑옷들, 바닥에 비치는 상자 하나.
 * 그림은 들어설 때 한 번 그려 두고 자리와 진하기만 바꾼다. 자리는 한 점(px)이 바뀔 때만 고친다.
 */
type Image = Phaser.GameObjects.Image;
type Scene = Phaser.Scene;
type Pt = { x: number; y: number };
type Spots<K extends keyof RunSpots> = NonNullable<RunSpots[K]>;

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const move = (image: Image, x: number, y: number) => {
  const [a, b] = [Math.round(x), Math.round(y)];
  if (image.x !== a || image.y !== b) image.setPosition(a, b);
};
const fade = (image: Image, alpha: number) => {
  const to = Math.round(alpha * 32) / 32;
  if (image.alpha !== to) image.setAlpha(to);
};

/** 군주와 나를 함께 담을 때, 상자를 가운데에 둘 때 올려다보는 높이(px) */
const LORD_UP = 90;
const CHEST_UP = 16;
/** 바닥의 비침(바닥 위, 구운 비침 바로 위)과 바닥에 고인 빛 */
const DEPTH_MIRROR = 0.31;
const DEPTH_FLOOR = 0.7;
/** 샹들리에(castleAir.ts) 바로 앞 */
const DEPTH_LAMP = 40_001;

/** 금빛 가루 한 알 */
const moteArt = (scene: Scene) =>
  paint(scene, 'castle-mote', 5, 5, (g) => {
    g.fillStyle = 'rgba(214,158,66,.55)';
    g.fillRect(1, 1, 3, 3);
    g.fillStyle = '#ffdf93';
    g.fillRect(2, 0, 1, 5);
    g.fillRect(0, 2, 5, 1);
    g.fillStyle = '#fffbe6';
    g.fillRect(2, 2, 1, 1);
  });
/** 번지는 촛불빛. flat이면 땅에 누운 것 */
const glowArt = (scene: Scene, flat: boolean) =>
  paint(scene, `castle-glow-${flat}`, 128, flat ? 64 : 128, (g) => {
    if (flat) g.scale(1, 0.5);
    const light = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    for (const [at, k] of [[0, 0.8], [0.35, 0.44], [0.7, 0.14], [1, 0]]) light.addColorStop(at, `rgba(255,214,136,${k})`);
    g.fillStyle = light;
    g.fillRect(0, 0, 128, 128);
  });

// ── 서로 이어진 두 그림 ──
/** 그림 속으로 걸어 들어가는 때, 다른 그림에서 나오기 시작하는 때(run_frame의 때)와 나오는 때, 뒤따르는 사이(ms) */
const ENTER_MS = 440;
const OUT_AT_MS = 600;
const OUT_MS = 270;
const NEXT_MS = 150;
/** 나온 뒤 이 안에 닿으면 해낸 것이고, 그동안 금빛 가루가 몸에 남는다(ms) */
const GILT_MS = 3000;
const GILT_N = 16;
/** 그림(38 × 80) 속에서 발이 놓이는 자리: 문턱과 복도 안쪽(왼쪽 위에서 px), 그때의 크기 */
const SILL = { x: 23, y: 63, k: 0.74 };
const DEEP = { x: 25, y: 45, k: 0.26 };
const FRAME_W = 38;

interface Walker {
  readonly art: Image;
  readonly parts: readonly Phaser.GameObjects.Components.AlphaSingle[];
  /** 걷는 장면의 이름(사람이면 옷 그림의 장, 펫이면 지금 장) */
  readonly step: ((back: boolean, n: number) => string) | null;
  /** 들어가기 전에 선 자리와, 나와서 설 자리 */
  readonly from: Pt;
  readonly to: () => Pt;
  readonly at: number;
  done: boolean;
}

function portraitOn(desk: TrickDesk, portrait: Spots<'portrait'>): Trick {
  const { host, spots } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const world = host.world();
  const frames = portrait.frames.map(({ at, sprite, stand }) => {
    const side = sprite.endsWith('-x');
    const cells: Cell[] = [at, side ? [at[0], at[1] + 1] : [at[0] + 1, at[1]]];
    return { at, sprite: sprite as SpriteName, stand, side, cells, middle: { x: at[0] + (side ? 0.5 : 1), y: at[1] + (side ? 1 : 0.5) } };
  });
  type Frame = (typeof frames)[number];
  let walk: { began: number; into: Frame; out: Frame; crew: Walker[]; landed: boolean; freed: boolean } | null = null;
  let giltUntil = 0;
  let now = 0;

  /** 그 액자에서 문턱과 안쪽의 화면 자리. 뒤에서 보면 그림이 보이지 않으므로 액자 뒤로 숨는다 */
  const inside = (frame: Frame) => {
    const art = propArt(frame.sprite, frame.side ? 1 : 2, frame.side ? 2 : 1);
    const strips = host.prop(...frame.at)?.images() ?? [];
    if (art.name.endsWith('-back') || !strips.length) {
      const at = layer.ground(frame.middle.x, frame.middle.y);
      return [{ ...at, k: 0.8 }, { x: at.x, y: at.y - 8, k: 0.5 }];
    }
    const left = Math.min(...strips.map((s) => s.x));
    const top = Math.min(...strips.map((s) => s.y));
    const flip = art.name.endsWith('-x') !== art.flip;
    return [SILL, DEEP].map(({ x, y, k }) => ({ x: left + (flip ? FRAME_W - x : x), y: top + y, k }));
  };
  /** 뒷모습으로 멀어지는지, 화면 오른쪽을 보는지. way는 액자로 들어가면 1, 나오면 -1 */
  const heading = (frame: Frame, way: 1 | -1) => {
    const [a, b] = [gridToWorld(0, 0), frame.side ? gridToWorld(-way, 0) : gridToWorld(0, -way)];
    return { back: b.y < a.y, right: b.x > a.x };
  };
  const copy = (image: Image, layerKey = image.texture.key) => {
    const ghost = scene.add.image(image.x, image.y, layerKey, image.frame.name).setOrigin(image.originX, image.originY).setFlipX(image.flipX).setVisible(false);
    ghost.setTint(image.tintTopLeft);
    layer.keep(ghost);
    return ghost;
  };
  const person = (avatar: Avatar, at: number): Walker => ({
    art: copy(avatar.sprite as Image),
    parts: avatar.turnParts() as never,
    step: (back, n) => `${back ? 'b' : 'f'}-walk${n & 3}`,
    from: { x: avatar.sprite.x, y: avatar.sprite.y },
    to: () => {
      const { x, y } = avatar.position();
      return layer.ground(x + 0.5, y + 0.5);
    },
    at,
    done: false,
  });
  const show = (one: Walker, alpha: number) => one.parts.forEach((part) => part.setAlpha(alpha));

  const enter = (into: Frame) => {
    if (walk) return;
    const out = frames[into === frames[0] ? 1 : 0];
    desk.hold(true);
    host.halt();
    const me = host.self();
    me.face(into.side ? -1 : 0, into.side ? 0 : -1);
    const crew = [person(me, 0), ...host.mates().map(({ avatar }, i) => person(avatar, (i + 1) * NEXT_MS))];
    const { pet } = me;
    if (pet?.visibleNow) {
      const [body] = pet.turnParts();
      crew.push({ art: copy(body), parts: [body], step: null, from: { x: body.x, y: body.y }, to: () => pet.anchor, at: crew.length * NEXT_MS, done: false });
    }
    // 진짜 몸은 숨은 채 건너가고, 그림 속으로 드나드는 모습은 사본이 보인다.
    me.setHidden(true);
    walk = { began: now, into, out, crew, landed: false, freed: false };
    sound.play('run_frame');
    host.glide({ x: out.stand[0], y: out.stand[1] }, OUT_AT_MS, true);
    giltUntil = 0;
    puzzle(into);
  };
  /** 무리는 내가 들어간 그림 쪽으로 몇 걸음 다가가 두리번거린다 */
  const puzzle = (into: Frame) => {
    const [mobs, spot] = [desk.mobs(), desk.spot()];
    if (!mobs || !spot || !spots.foe) return;
    const [fx0, fy0] = spots.foe.at;
    const r = spots.foe.r ?? 2;
    let to: Tile = { x: fx0, y: fy0 };
    let least = Infinity;
    for (let y = fy0 - r; y <= fy0 + r; y++)
      for (let x = fx0 - r; x <= fx0 + r; x++) {
        const far = Math.hypot(x - into.stand[0], y - into.stand[1]);
        if (Math.hypot(x - fx0, y - fy0) > r + 0.3 || !world.isWalkable(x, y) || far >= least) continue;
        least = far;
        to = { x, y };
      }
    mobs.lure(spot, to, { x: into.middle.x, y: into.middle.y }, GILT_MS);
  };
  const land = () => {
    const w = walk!;
    w.landed = true;
    const [dx, dy] = w.out.side ? [1, 0] : [0, 1];
    host.self().face(dx, dy);
    for (const mate of host.mates()) mate.beside();
    // 나오는 그림의 문턱에 금빛이 잠깐 어린다.
    const { x, y } = w.out.middle;
    const shine = layer.put(glowArt(scene, false), () => ({ x, y }), (image) => {
      const at = layer.ground(x, y);
      image.setPosition(Math.round(at.x), Math.round(at.y) - 26);
    }).setBlendMode('ADD').setScale(0.75, 0.95).setAlpha(0);
    scene.tweens.chain({ targets: shine, tweens: [{ alpha: 0.34, duration: 160 }, { alpha: 0, duration: 900, ease: 'Sine.easeIn' }], onComplete: () => layer.drop(shine) });
  };
  const free = () => {
    const w = walk!;
    w.freed = true;
    host.self().setHidden(false);
    // 아직 나오지 않은 이들은 나올 때까지 비워 둔다.
    for (const one of w.crew) show(one, one.done ? 1 : 0);
    giltUntil = now + GILT_MS;
    desk.hold(false);
  };
  const paceOf = (one: Walker, t: number) => {
    const w = walk!;
    const { art } = one;
    const past = t - one.at;
    const going = past < OUT_AT_MS;
    const frame = going ? w.into : w.out;
    const [sill, deep] = inside(frame);
    const edge = going ? one.from : one.to();
    // 0 바깥, 1 문턱, 2 안쪽
    const k = going ? 2 * clamp(past / ENTER_MS) : 2 * (1 - clamp((past - OUT_AT_MS) / OUT_MS));
    const [a, b, u] = k < 1 ? [{ ...edge, k: 1 }, sill, k] : [sill, deep, k - 1];
    const { back, right } = heading(frame, going ? 1 : -1);
    art.setVisible(k < 2 && (going || past >= OUT_AT_MS));
    if (!art.visible) return;
    move(art, mix(a.x, b.x, u), mix(a.y, b.y, u));
    art.setScale(mix(a.k, b.k, u));
    fade(art, k > 1.55 ? (2 - k) / 0.45 : 1);
    if (one.step) {
      const name = one.step(back, Math.floor(past / 95));
      if (art.frame.name !== name) art.setFrame(name, false, false);
    }
    if (art.flipX !== right) art.setFlipX(right);
    // 액자 앞이면 그림 위에, 뒤에서 보면 액자에 가린다.
    keepDepth(art, depthOf(frame.stand[0], frame.stand[1]) + (k > 0.6 ? 3 : 1));
  };
  const step = () => {
    const w = walk!;
    const t = now - w.began;
    if (!w.landed && t >= OUT_AT_MS && !host.body().gliding) land();
    for (const one of w.crew) {
      if (one.done) continue;
      if (t - one.at >= OUT_AT_MS && !w.landed) continue;
      if (t - one.at >= OUT_AT_MS + OUT_MS) {
        one.done = true;
        layer.drop(one.art);
        if (w.freed) show(one, 1);
        else if (one === w.crew[0]) free();
        continue;
      }
      paceOf(one, t);
    }
    if (w.crew.every(({ done }) => done)) walk = null;
  };

  // 몸에 남은 금빛 가루: 하나씩 떨어져 나가 세 번째 초에 다 사라진다.
  const glow = layer.put(glowArt(scene, false), () => host.at(), () => undefined).setBlendMode('ADD').setVisible(false);
  const motes = Array.from({ length: GILT_N }, (_, i) => ({ image: layer.put(moteArt(scene), () => host.at(), () => undefined).setVisible(false), turn: i * 2.4, up: 5 + ((i * 7) % 34), end: (i + 1.5) / (GILT_N + 0.5) }));
  let gilded = false;
  const gild = () => {
    const left = giltUntil - now;
    const on = left > 0;
    if (!on && !gilded) return;
    if (on !== gilded) {
      gilded = on;
      glow.setVisible(on);
      for (const { image } of motes) image.setVisible(on);
      if (!on) return;
    }
    const body = host.figure();
    const k = left / GILT_MS;
    move(glow, body.x, body.y - 18);
    keepDepth(glow, body.depth - 0.05);
    fade(glow, 0.2 + 0.45 * k);
    glow.setScale(0.62 + 0.1 * k);
    const spin = calm() ? 0 : now / 620;
    for (const { image, turn, up, end } of motes) {
      // 제 차례가 되면 바닥으로 흘러내리며 꺼진다.
      const gone = clamp((1 - k - (1 - end)) / 0.12);
      const a = turn + spin;
      image.setVisible(gone < 1);
      if (gone >= 1) continue;
      move(image, body.x + Math.cos(a) * (12 + (up % 5)), body.y - up * (1 - gone) + Math.sin(a) * 4);
      fade(image, (0.7 + 0.3 * Math.sin(now / 130 + turn * 3)) * (1 - gone));
      keepDepth(image, body.depth + (Math.sin(a) > 0 ? 0.6 : -0.04));
    }
  };

  frames.forEach((frame, i) => desk.use(`run-portrait-${i}`, '들어가기 · 그림', frame.cells, frame.stand, () => !walk, () => enter(frame)));
  return {
    update: (at) => {
      now = at;
      if (walk) step();
      gild();
    },
    meet: () => {
      if (now >= giltUntil || desk.name !== 'portrait') return null;
      const [mobs, spot] = [desk.mobs(), desk.spot()];
      sound.play('trip_wake');
      if (mobs && spot) mobs.flinch(spot);
      return 'portrait';
    },
    destroy: () => {
      if (walk) {
        host.self().setHidden(false);
        for (const one of walk.crew) show(one, 1);
      }
      layer.destroy();
    },
  };
}

// ── 태엽 악기가 부른 왈츠 ──
/** run_waltz의 때(ms): 감는 때, 곡이 시작되는 때, 강적이 비틀거리는 때, 한 번 더 디디는 때, 조작이 돌아오는 때 */
const WIND_MS = [50, 800] as const;
const DANCE_AT_MS = 1000;
const REEL_AT_MS = 3600;
const REEL_MORE_MS = 3950;
const WALTZ_MS = 4300;
/** 쌍이 도는 고리: 쌍의 수, 반지름(맵의 ring에 곱하는 값), 한 바퀴의 때(ms) */
const RINGS = [
  { n: 5, r: 0.9, ms: 8600 },
  { n: 3, r: 0.56, ms: 7200 },
] as const;
/** 한 쌍이 제자리에서 한 바퀴를 도는 여섯 장과 한 장의 때(ms) */
const PAIR_ART: SpriteName = 'land/kc-waltz';
const PAIR = { w: 44, h: 52, n: 6 };
const TWIRL_MS = 290;
/** 옷 주름의 밝은 줄이 돌 때마다 번쩍이지 않게 곱하는 색 */
const PAIR_TINT = 0xe2d2b4;
/** 강적이 휩쓸려 도는 반지름(칸), 바퀴 수, 몸을 돌리는 사이(ms) */
const SWEEP_R = 1.8;
const SWEEP_N = 2;
const SWEEP_FLIP_MS = 520;
/** 화면이 홀 가운데로 가는 때와 돌아오는 때(ms). 빨리 가면 흑백 바닥이 스치며 번쩍인다 */
const WATCH_MS = 2100;
const WATCH_BACK_MS = 1900;

function waltzOn(desk: TrickDesk, waltz: Spots<'waltz'>): Trick {
  const { host, fx, spots } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const look = peek(desk);
  const box = { x: waltz.box[0] + 1, y: waltz.box[1] + 0.5 };
  const [lamp] = hillMap(host.map() as HillMapId).outland?.still?.hall?.lamps ?? [];
  const middle = lamp ? { x: lamp[1], y: lamp[2] } : { x: waltz.hit[0] + 0.5, y: waltz.hit[1] + 0.5 };
  void ensureSprites([PAIR_ART]).then(() => {
    if (layer.dead) return;
    const sheet = scene.textures.get(host.texture(PAIR_ART));
    if (!sheet.has('0')) for (let f = 0; f < PAIR.n; f++) sheet.add(`${f}`, 0, f * PAIR.w, 0, PAIR.w, PAIR.h);
  });
  let used = false;
  let struck = false;
  let watching = false;
  let turned = 0;
  let now = 0;
  let dance: { began: number; pairs: { ring: (typeof RINGS)[number]; lag: number; n: number; body: Image; glass: Image; pool: Image }[]; motes: { image: Image; x: number; y: number; late: number }[]; home: Tile; spun: boolean } | null = null;

  // 샹들리에의 촛불빛과 바닥에 고이는 빛: 감은 뒤로 켜져 있다.
  const lit = { k: 0 };
  const halo = layer.put(glowArt(scene, false), () => middle, (image) => {
    const at = layer.ground(middle.x, middle.y);
    image.setPosition(Math.round(at.x), Math.round(at.y) - (lamp?.[3] ?? 130) - 42);
  }).setBlendMode('ADD').setDepth(DEPTH_LAMP).setScale(1.5, 1.05).setAlpha(0).setVisible(false);
  const pool = layer.put(glowArt(scene, true), () => middle, (image) => {
    const at = layer.ground(middle.x, middle.y);
    image.setPosition(Math.round(at.x), Math.round(at.y));
  }).setBlendMode('ADD').setDepth(DEPTH_FLOOR - 0.1).setScale(3.3).setAlpha(0).setVisible(false);
  // 춤추는 동안 바닥의 흰 칸을 누른다: 쌍이 돋보이고, 흑백이 스치며 번쩍이지 않는다.
  const dusk = layer.put(glowArt(scene, true), () => middle, (image) => {
    const at = layer.ground(middle.x, middle.y);
    image.setPosition(Math.round(at.x), Math.round(at.y));
  }).setTint(0x1c140e).setDepth(DEPTH_FLOOR - 0.12).setScale(5.2).setAlpha(0).setVisible(false);
  const light = (to: number, ms: number) => {
    if (to < 1) void layer.tween({ targets: dusk, alpha: to, duration: ms });
    halo.setVisible(true);
    pool.setVisible(true);
    void layer.tween({ targets: lit, k: to, duration: ms, ease: 'Sine.easeInOut', onUpdate: () => halo.active && (halo.setAlpha(lit.k * 0.62), pool.setAlpha(lit.k * 0.1)) });
  };

  const begin = (home: Tile) => {
    const key = host.texture(PAIR_ART);
    const plain = () => undefined;
    const pairs = RINGS.flatMap((ring, r) =>
      Array.from({ length: ring.n }, (_, i) => ({
        ring,
        lag: i / ring.n + r * 0.13,
        n: i * 2 + r,
        pool: layer.put(glowArt(scene, true), () => middle, plain).setBlendMode('ADD').setDepth(DEPTH_FLOOR - 0.05).setScale(0.55).setAlpha(0),
        glass: layer.put(key, () => middle, plain).setOrigin(0.5, 1).setScale(1, -0.7).setDepth(DEPTH_MIRROR).setAlpha(0),
        body: layer.put(key, () => middle, plain).setOrigin(0.5, 1).setTint(PAIR_TINT).setAlpha(0),
      })),
    );
    const motes = calm() ? [] : Array.from({ length: 20 }, (_, i) => {
      const a = i * 2.4;
      const r = 0.8 + ((i * 13) % 20) / 4.4;
      return { image: layer.put(moteArt(scene), () => middle, plain).setAlpha(0), x: middle.x + Math.cos(a) * r, y: middle.y + Math.sin(a) * r, late: ((i * 7) % 20) / 20 };
    });
    dance = { began: now - DANCE_AT_MS, pairs, motes, home, spun: false };
  };
  const turnPairs = () => {
    const d = dance!;
    const t = now - d.began;
    const shown = smooth(clamp((t - DANCE_AT_MS) / 520)) * (1 - smooth(clamp((t - REEL_AT_MS + 120) / 620)));
    const slow = calm() ? 0.45 : 1;
    // 처음에는 가운데에서 피어나 고리로 벌어진다.
    const wide = 0.7 + 0.3 * smooth(clamp((t - DANCE_AT_MS) / 900));
    for (const { ring, lag, n, body, glass, pool: under } of d.pairs) {
      const a = (lag + ((t - DANCE_AT_MS) * slow) / ring.ms) * Math.PI * 2;
      const r = waltz.ring * ring.r * wide;
      const [x, y] = [middle.x + Math.cos(a) * r, middle.y + Math.sin(a) * r];
      const at = layer.ground(x, y);
      const beat = ((t * slow) / TWIRL_MS + n) % (PAIR.n * 2);
      const name = `${Math.floor(beat) % PAIR.n}`;
      const lift = calm() ? 0 : Math.round(Math.abs(Math.sin((beat * Math.PI) / 3)) * 2);
      if (body.frame.name !== name) {
        body.setFrame(name, false, false);
        glass.setFrame(name, false, false);
      }
      move(body, at.x, at.y + 4 - lift);
      move(glass, at.x, at.y + 3 + lift);
      move(under, at.x, at.y);
      fade(body, shown * 0.94);
      fade(glass, shown * 0.18);
      fade(under, shown * 0.3);
      keepDepth(body, Math.round(depthOf(x - 0.5, y - 0.5) / 2.5) * 2.5 + 0.9);
    }
    for (const { image, x, y, late } of d.motes) {
      const k = (((t - DANCE_AT_MS) / 2400 + late) % 1 + 1) % 1;
      const at = layer.ground(x, y);
      move(image, at.x + Math.sin(k * 9 + late * 20) * 5, at.y - 120 * (1 - k));
      fade(image, shown * Math.min(1, k * 6, (1 - k) * 5));
      keepDepth(image, DEPTH_LAMP);
    }
    // 강적은 그 한가운데에서 함께 돈다.
    const [mobs, spot] = [desk.mobs(), desk.spot()];
    if (mobs && spot && !d.spun) {
      const u = clamp((t - DANCE_AT_MS - 250) / (REEL_AT_MS - DANCE_AT_MS - 250));
      const from = { x: d.home.x + 0.5 - middle.x, y: d.home.y + 0.5 - middle.y };
      const r = mix(Math.hypot(from.x, from.y), SWEEP_R, Math.sin(u * Math.PI));
      const a = Math.atan2(from.y, from.x) + SWEEP_N * Math.PI * 2 * smooth(u);
      if (u < 1) mobs.carry(spot, middle.x + Math.cos(a) * r - 0.5, middle.y + Math.sin(a) * r - 0.5, u > 0 ? Math.floor(t / SWEEP_FLIP_MS) % 2 === 0 : null);
      else {
        d.spun = true;
        mobs.carry(spot, d.home.x, d.home.y, null);
      }
    }
    if (t < REEL_AT_MS + 560) return;
    for (const one of d.pairs) for (const image of [one.body, one.glass, one.pool]) layer.drop(image);
    for (const { image } of d.motes) layer.drop(image);
    dance = null;
  };

  const wind = async () => {
    const [mobs, foe] = [desk.mobs(), desk.spot()];
    if (used || !mobs || !foe) return;
    used = true;
    desk.hold(true);
    host.halt();
    const me = host.tile();
    host.face(Math.sign(Math.round(box.x - me.x - 0.5)), Math.sign(Math.round(box.y - me.y - 0.5)));
    const t0 = performance.now();
    const until = (ms: number) => nap(Math.max(0, ms - (performance.now() - t0)));
    watching = true;
    void layer.tween({ targets: dusk.setVisible(true), alpha: 1, duration: 450 });
    sound.play('run_waltz');
    await until(WIND_MS[0]);
    const prop = host.prop(...waltz.box);
    if (prop) void fx.shake(prop, 1, WIND_MS[1], 1);
    await until(WIND_MS[1]);
    if (!desk.alive()) return;
    fx.light(box.x - 0.5, box.y - 0.5);
    light(1, 700);
    await until(DANCE_AT_MS);
    if (!desk.alive()) return;
    mobs.hold(foe, true);
    // 내가 뒤에 있어 비쳐 보이던 강적도 춤추는 동안에는 또렷하다.
    const figure = mobs.imageOf(foe);
    const was = figure?.alpha ?? 1;
    figure?.setAlpha(1);
    begin({ x: waltz.hit[0], y: waltz.hit[1] });
    await until(REEL_AT_MS);
    if (!desk.alive()) return;
    struck = true;
    mobs.stagger(foe);
    fx.dust(waltz.hit[0] + 0.5, waltz.hit[1] + 0.5, 4, 1.2);
    const body = mobs.bodyOf(foe);
    if (body) fx.hurt({ x: body.x, y: body.top - 34 }, 1, 0.9);
    light(0.5, 1200);
    await until(REEL_MORE_MS);
    if (!desk.alive()) return;
    mobs.stagger(foe);
    fx.dust(waltz.hit[0] + 0.5, waltz.hit[1] + 0.5, 3, 0.9);
    if (!calm()) host.shake(110, 0.002);
    await until(WALTZ_MS);
    if (!desk.alive()) return;
    figure?.setAlpha(was);
    mobs.hold(foe, false);
    watching = false;
    desk.hold(false);
  };
  if (desk.name === 'waltz') desk.use('run-waltz', '감기 · 태엽 악기', [waltz.box, [waltz.box[0] + 1, waltz.box[1]]], waltz.stand, () => !used && !!desk.mobs()?.list.length, () => void wind());
  return {
    update: (at, passed) => {
      now = at;
      look?.update();
      const goal = watching ? 1 : 0;
      if (turned !== goal) turned = goal ? Math.min(1, turned + passed / WATCH_MS) : Math.max(0, turned - passed / WATCH_BACK_MS);
      if (dance) turnPairs();
    },
    meet: () => (struck ? 'waltz' : null),
    // 감기 전에는 악기와 강적을, 춤추는 동안에는 홀의 한가운데를 담는다.
    focus: () => {
      if (look && look.gaze() > 0.4) return above(box.x, box.y, CHEST_UP);
      const foe = { x: spots.foe!.at[0] + 0.5, y: spots.foe!.at[1] + 0.5 };
      return watching || turned ? above(middle.x, middle.y, 24) : used || desk.name !== 'waltz' ? foe : { x: (box.x + foe.x) / 2, y: (box.y + foe.y) / 2 };
    },
    gaze: () => Math.max(look?.gaze() ?? 0, smooth(turned)),
    destroy: () => layer.destroy(),
  };
}

// ── 미늘창을 내렸다 올리는 갑옷들 ──
/** 한 짝의 한 바퀴(ms): 끄덕임, 내리기(run_halberd의 때), 내린 채, 올리기(run_raise의 때), 남은 때는 올린 채 */
const NOD_MS = 600;
const DROP_MS = 300;
const DOWN_MS = 560;
const RAISE_MS = 420;
const ROUND_MS = 3300;
/** 다음 짝이 늦는 만큼: 사람이 두 칸을 걷는 때라 첫 짝을 지나면 나머지도 이어서 지난다 */
const LATE_MS = 250;
const FIRST_MS = 900;
/** 막는 동안: 내리기 시작한 뒤와 올리기 시작한 뒤 이만큼(ms) */
const SHUT_FROM_MS = 170;
const SHUT_TO_MS = 150;
/** 밀려나는 칸 수와 때(ms) */
const NUDGE_N = 3;
const NUDGE_MS = 420;
/** 소리가 들리는 거리(칸) */
const HEAR = 6.5;

/** 창 그림의 한 칸과 손의 자리, 장 수, 가장 내린 각(도) */
const POLE = { w: 152, h: 116, x: 76, y: 54, n: 10, low: 104 };
/** 쥔 손에서 날까지의 길이(칸): 세웠을 때와 내렸을 때(손에서 미끄러져 나온다). 자루 전체의 길이 */
const REACH = [1.2, 3.8] as const;
const SHAFT = 3.3;
/** 한 칸의 높이(px) */
const TALL = 20;

/** 미늘창이 누워 가는 열 장. up이면 화면 왼쪽 위로, 아니면 왼쪽 아래로 눕는다. 오른쪽은 뒤집어 쓴다 */
const poleArt = (scene: Scene, up: boolean) => {
  const key = paint(scene, `castle-pole-${up}`, POLE.w * POLE.n, POLE.h, (g) => {
    const image = g.createImageData(POLE.w * POLE.n, POLE.h);
    const put = (f: number, x: number, y: number, c: number) => image.data.set([c >> 16, (c >> 8) & 255, c & 255, 255], (f * POLE.w + x + y * POLE.w * POLE.n) * 4);
    for (let f = 0; f < POLE.n; f++) {
      const k = f / (POLE.n - 1);
      const a = (k * POLE.low * Math.PI) / 180;
      // 칸으로 잰 앞(ahead)과 위(rise)를 화면으로 옮긴다.
      const flat = (ahead: number, rise: number) => ({ x: -16 * ahead, y: (up ? -8 : 8) * ahead - TALL * rise });
      const one = flat(Math.sin(a), Math.cos(a));
      const unit = Math.hypot(one.x, one.y);
      const t = { x: one.x / unit, y: one.y / unit };
      /** 도끼날이 있는 쪽: 세웠을 때 앞, 눕혔을 때 아래 */
      const n = { x: t.y, y: -t.x };
      const tip = mix(REACH[0], REACH[1], k) * unit;
      const tail = Math.max(tip - SHAFT * unit, -mix(23, 40, k));
      const colorAt = (u: number, v: number) => {
        const s = tip - u;
        // 끝의 창날, 도끼날, 반대쪽 갈고리, 자루
        if (s > -9 && s <= 0 && Math.abs(v) <= 1.6 + s / 9) return v < 0 ? 0xf3ead0 : 0xb9ae92;
        if (s > 1 && s < 9 && v > 1) {
          const out = 7.4 - Math.abs(s - 5) * 0.12;
          const half = 1.6 + (v / 7) * 3.2;
          if (v <= out && Math.abs(s - 5) <= half) return v > out - 1.3 ? 0xfff6dc : v > out - 2.6 ? 0xcfc4a4 : 0x8d8570;
        }
        if (s > 3 && s < 7 && v < -1 && v > -5 + Math.abs(s - 5)) return 0xa89f86;
        if (u < tip && u > tail && Math.abs(v) <= 1.05) return s < 11 ? 0xb48d4a : v < 0 ? 0x7d5637 : 0x4b3023;
        return 0;
      };
      const cells = new Uint32Array(POLE.w * POLE.h);
      for (let y = 0; y < POLE.h; y++)
        for (let x = 0; x < POLE.w; x++) {
          const [dx, dy] = [x + 0.5 - POLE.x, y + 0.5 - POLE.y];
          cells[x + y * POLE.w] = colorAt(dx * t.x + dy * t.y, dx * n.x + dy * n.y);
        }
      for (let y = 0; y < POLE.h; y++)
        for (let x = 0; x < POLE.w; x++) {
          const c = cells[x + y * POLE.w];
          if (c) put(f, x, y, c);
          else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => x + i >= 0 && x + i < POLE.w && y + j >= 0 && y + j < POLE.h && cells[x + i + (y + j) * POLE.w])) put(f, x, y, 0x17130f);
        }
    }
    g.putImageData(image, 0, 0);
  });
  const sheet = scene.textures.get(key);
  if (!sheet.has('0')) for (let f = 0; f < POLE.n; f++) sheet.add(`${f}`, 0, f * POLE.w, 0, POLE.w, POLE.h);
  return key;
};
/** 창을 따로 든 갑옷: 맵의 갑옷 그림(20 × 62)에서 머리 위의 창을 지우고, 투구를 숙인 세 장 */
const HELM = { top: 9, end: 20 };
const suitArt = (scene: Scene, name: string, source: string) => {
  const back = /armor(-x)?-back$|armor2(-x)?$/.test(name);
  const flip = /armor-x$|armor2-x-back$|armor-x-back$|armor2-x$/.test(name);
  const key = paint(scene, `castle-suit-${name}`, 60, 62, (g) => {
    const art = scene.textures.get(source).getSourceImage() as HTMLImageElement;
    const c = document.createElement('canvas');
    c.width = 20;
    c.height = 62;
    const k = c.getContext('2d')!;
    k.drawImage(art, 0, 0);
    // 왼쪽을 보는 그림에서 창이 있는 자리
    const wipe = (x: number, y: number, w: number, h: number) => k.clearRect(flip ? 20 - x - w : x, y, w, h);
    if (back) wipe(9, 0, 11, 13);
    else {
      wipe(0, 0, 20, 9);
      wipe(0, 9, 10, 5);
    }
    for (let nod = 0; nod < 3; nod++) {
      const x = nod * 20;
      g.drawImage(c, 0, HELM.end, 20, 62 - HELM.end, x, HELM.end, 20, 62 - HELM.end);
      g.drawImage(c, 0, HELM.top, 20, HELM.end - HELM.top, x + (nod > 1 ? (flip ? 1 : -1) * (back ? -1 : 1) : 0), HELM.top + nod, 20, HELM.end - HELM.top);
    }
  });
  const sheet = scene.textures.get(key);
  if (!sheet.has('0')) for (let nod = 0; nod < 3; nod++) sheet.add(`${nod}`, 0, nod * 20, 0, 20, 62);
  return { key, back, flip };
};

function halberdsOn(desk: TrickDesk, { pairs }: Spots<'halberds'>): Trick {
  const { host, fx, spots } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const world = host.world();
  const look = desk.opened ? null : peek(desk);
  const [cx, cy] = spots.chests![0].at;
  const [ex, ey] = spots.enter.at;
  /** 들어서는 쪽 */
  const out = Math.sign(ex - pairs[0].lane[0][0]);
  const { buildings } = world.map;
  const suits = pairs.flatMap(({ a, b, lane }, i) =>
    [a, b].map((cell, side) => {
      const [x, y] = cell;
      const sprite = buildings.find((one) => one.x === x && one.y === y)!.sprite as SpriteName;
      host.prop(x, y)?.art(null);
      // 갑옷 뒤의 빈 틈으로는 돌아가지 못한다.
      world.block(x, y + (side ? 1 : -1));
      const at = { x: x + 0.5, y: y + 0.5 };
      const one = { i, side, x, y, at, sprite, nod: 0, turn: 0, name: '', body: null as unknown as Image, pole: null as unknown as Image };
      const plain = () => undefined;
      one.body = layer.put('jump-shadow', () => at, plain).setOrigin(0.5, 1);
      one.pole = layer.put(poleArt(scene, false), () => at, plain).setOrigin(POLE.x / POLE.w, POLE.y / POLE.h);
      return { ...one, lane };
    }),
  );
  type Suit = (typeof suits)[number];
  const lay = (one: Suit) => {
    const { name } = propArt(one.sprite, 1, 1);
    const suit = suitArt(scene, name.replace(/^.*kc-/, ''), host.texture(name));
    const foot = layer.ground(one.at.x, one.at.y);
    one.body.setTexture(suit.key, `${one.nod}`).setPosition(Math.round(foot.x), Math.round(foot.y) + 8).setDepth(depthOf(one.x, one.y) + 1);
    // 길 쪽이 화면에서 어디인지
    const [a, b] = [gridToWorld(0, 0), gridToWorld(0, one.side ? -1 : 1)];
    const hand = (suit.back ? 1.5 : -2) * (suit.flip ? -1 : 1);
    one.pole
      .setTexture(poleArt(scene, b.y < a.y), `${one.turn}`)
      .setFlipX(b.x > a.x)
      .setPosition(Math.round(foot.x + hand), Math.round(foot.y) - 27);
    const [lx, ly] = one.lane[one.side ? one.lane.length - 1 : 0];
    one.pole.setDepth(one.turn ? Math.max(depthOf(lx, ly) + 0.5, depthOf(one.x, one.y) + 1.1) : depthOf(one.x, one.y) + (suit.back ? 0.9 : 1.1));
  };
  for (const one of suits) lay(one);
  host.onTurn(() => !layer.dead && suits.forEach(lay));

  const parked = new WeakSet<object>();
  /** 동료와 펫은 들머리에서 기다린다 */
  const seats = [[1, -1], [1, 1], [2, 0], [2, -1], [2, 1]].map(([a, b]) => ({ x: ex + a * out, y: ey + b })).filter(({ x, y }) => world.isWalkable(x, y));
  if (!desk.opened) host.petWait({ x: ex + out, y: ey });
  const wait = () => {
    host.mates().forEach((mate, i) => {
      if (parked.has(mate) || !seats[i]) return;
      parked.add(mate);
      mate.park(seats[i], (avatar) => avatar.face(-out, 0));
    });
  };

  let first = 0;
  let pushed = false;
  /** 짝마다 지금 도는 것의 때와, 이번에 낸 소리 */
  const state = pairs.map(() => ({ past: 0, fell: false, rose: false }));
  const shut = (i: number) => state[i].past >= NOD_MS + SHUT_FROM_MS && state[i].past < NOD_MS + DROP_MS + DOWN_MS + SHUT_TO_MS;
  const nudge = async (i: number) => {
    pushed = true;
    desk.hold(true);
    host.halt();
    sound.play('run_nudge');
    const me = host.tile();
    fx.dust(me.x + 0.5, me.y + 0.5, 3, 0.7);
    // 짝과 짝 사이의 칸으로 밀려난다.
    const to = { x: pairs[i].lane[0][0] + out * NUDGE_N, y: me.y };
    host.self().hitBack(...unit(out));
    host.glide(world.isWalkable(to.x, to.y) ? to : { x: ex, y: ey }, NUDGE_MS, true);
    await nap(NUDGE_MS + 40);
    if (!desk.alive()) return;
    host.face(-out, 0);
    pushed = false;
    desk.hold(false);
  };
  const unit = (dx: number): [number, number] => {
    const [a, b] = [gridToWorld(0, 0), gridToWorld(dx, 0)];
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    return [(b.x - a.x) / long, (b.y - a.y) / long];
  };
  const place = (one: Suit, nod: number, turn: number) => {
    if (one.nod !== nod) {
      one.nod = nod;
      one.body.setFrame(`${nod}`, false, false);
    }
    if (one.turn === turn) return;
    const edge = !one.turn !== !turn;
    one.turn = turn;
    if (edge) lay(one);
    else one.pole.setFrame(`${turn}`, false, false);
  };

  return {
    update: (now) => {
      look?.update();
      if (desk.opened) return;
      wait();
      if (!first) first = now + FIRST_MS;
      const me = host.tile();
      state.forEach((one, i) => {
        const t = now - first - i * LATE_MS;
        const past = t < 0 ? 1e9 : t % ROUND_MS;
        if (past < one.past) one.fell = one.rose = false;
        one.past = past;
        const near = host.free() && Math.abs(pairs[i].lane[0][0] - me.x) <= HEAR;
        const at = { x: pairs[i].lane[0][0], y: pairs[i].lane[0][1] };
        if (!one.fell && past >= NOD_MS && past < NOD_MS + DROP_MS) {
          one.fell = true;
          if (near) sound.play('run_halberd', { at });
        }
        const up = past - NOD_MS - DROP_MS - DOWN_MS;
        if (!one.rose && up >= 0 && up < RAISE_MS) {
          one.rose = true;
          if (near) sound.play('run_raise', { at });
        }
        const down = clamp((past - NOD_MS) / DROP_MS) ** 2 * (1 - smooth(clamp(up / RAISE_MS)));
        const nod = up >= RAISE_MS || past > 1e8 ? 0 : past < 110 ? 1 : 2;
        for (const suit of suits) if (suit.i === i) place(suit, nod, Math.round(down * (POLE.n - 1)));
        if (!pushed && !desk.held() && me.x === pairs[i].lane[0][0] && me.y > pairs[i].a[1] && me.y < pairs[i].b[1] && shut(i)) void nudge(i);
      });
    },
    lucky: () => true,
    focus: () => (look && look.gaze() > 0 ? above(cx + 0.5, cy + 0.5, CHEST_UP) : null),
    ...(look && { gaze: look.gaze }),
    destroy: () => {
      host.petWait(null);
      layer.destroy();
    },
  };
}

// ── 바닥에 비치는 상자 하나 ──
/** 사람의 비침: 비치는 길이(px)와 발밑의 진하기 */
const GLASS_H = 26;
const GLASS_K = 0.4;
/** 상자의 비침: 가장 진한 데 */
const CHEST_K = 0.85;
/** 그림에서 앞 귀퉁이 위로 남기는 줄 */
const GLASS_TOP = 12;

/** 상자 그림이 발밑에서 거꾸로 옅어지는 것. 두 면의 아랫단을 따라 접는다 */
const chestGlass = (scene: Scene, art: string, flip: boolean) => {
  const key = `castle-glass-${art}-${flip}`;
  const source = scene.textures.get(art).getSourceImage() as HTMLImageElement;
  const { width: w, height: h } = source;
  return paint(scene, key, w, h + GLASS_TOP, (g) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const k = c.getContext('2d', { willReadFrequently: true })!;
    if (flip) k.setTransform(-1, 0, 0, 1, w, 0);
    k.drawImage(source, 0, 0);
    const from = k.getImageData(0, 0, w, h).data;
    const to = g.createImageData(w, h + GLASS_TOP);
    const reach = h * 0.92;
    for (let x = 0; x < w; x++) {
      const edge = -Math.abs(x + 0.5 - w / 2) / 2;
      let start = -1;
      for (let y = h - 1; y >= 0; y--) {
        const at = (x + y * w) * 4;
        if (from[at + 3] < 128) continue;
        const z = edge + h - y;
        if (start < 0) start = z;
        const deep = z - start;
        const Y = Math.round(edge - start + deep) + 1 + GLASS_TOP;
        if (deep > reach || Y < 0 || Y >= h + GLASS_TOP) continue;
        to.data.set([from[at], from[at + 1], from[at + 2], Math.round(255 * CHEST_K * (1 - deep / reach) ** 0.7)], (x + Y * w) * 4);
      }
    }
    g.putImageData(to, 0, 0);
  });
};

function polishOn(desk: TrickDesk, chests: Spots<'chests'>): Trick {
  const { host, opened } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const look = opened ? null : peek(desk);
  const xs = chests.map(({ at }) => at[0]);
  const ys = chests.map(({ at }) => at[1]);
  const center = { x: (Math.min(...xs) + Math.max(...xs) + 1) / 2, y: (Math.min(...ys) + Math.max(...ys) + 1) / 2 };
  const real = opened ? -1 : Math.floor(Math.random() * chests.length);
  const world = host.world();
  const { size } = world.map;
  const cells = builtCells(hillMap(host.map() as HillMapId), size);
  /** 그 화면 자리의 바닥이 비치는지 */
  const shiny = (x: number, y: number) => {
    const { gx, gy } = worldToGrid(x, y);
    const [i, j] = [Math.floor(gx), Math.floor(gy)];
    return !world.isVoid(i, j) && glossOf(cells?.[i + j * size] ?? 0) > 0.5;
  };

  // 상자의 비침: 상자의 그림이 바뀌면(돌리거나 열리면) 그 그림의 것으로 바꾼다.
  const spot = real >= 0 ? { x: chests[real].at[0] + 0.5, y: chests[real].at[1] + 0.5 } : null;
  let shown = '';
  const glass = spot && layer.put('jump-shadow', () => spot, () => void (shown = '')).setOrigin(0.5, 0).setDepth(DEPTH_MIRROR).setVisible(false);
  const reflect = () => {
    const [strip] = (glass && host.prop(...chests[real].at)?.images()) || [];
    if (!glass || !spot || !strip) return;
    const now = `${strip.texture.key} ${strip.flipX}`;
    if (now === shown) return;
    shown = now;
    const at = layer.ground(spot.x, spot.y);
    glass.setTexture(chestGlass(scene, strip.texture.key, strip.flipX)).setOrigin(0.5, 0).setScale(CHEST_BIG).setPosition(Math.round(at.x), Math.round(at.y) + (8 - GLASS_TOP) * CHEST_BIG).setVisible(true);
  };

  // 사람과 펫의 비침
  const pool = new Map<Image, Image>();
  const mirror = (body: Image, ground: Pt) => {
    let image = pool.get(body);
    if (!image) {
      image = scene.add.image(0, 0, body.texture.key, body.frame.name).setDepth(DEPTH_MIRROR + 0.01);
      layer.keep(image);
      pool.set(body, image);
    }
    let long = 0;
    if (body.visible) while (long < GLASS_H && shiny(ground.x, ground.y + long + 1)) long += 6.5;
    if (image.visible !== long > 0) image.setVisible(long > 0);
    if (!long) return;
    if (image.texture.key !== body.texture.key || image.frame.name !== body.frame.name) image.setTexture(body.texture.key, body.frame.name);
    const { width: w, height: h } = body.frame;
    const top = Math.max(0, Math.round(h * body.originY - long));
    image.setOrigin(body.originX, body.originY).setFlipX(body.flipX).setScale(1, -1).setCrop(0, top, w, h - top);
    const far = GLASS_K * (1 - long / GLASS_H);
    image.setAlpha(far, far, GLASS_K, GLASS_K);
    move(image, body.x, ground.y * 2 - body.y + 1);
  };
  return {
    update: () => {
      look?.update();
      reflect();
      const me = host.self();
      for (const one of [me, ...host.mates().map(({ avatar }) => avatar)]) mirror(one.sprite as Image, one.anchor);
      if (me.pet) mirror(me.pet.turnParts()[0], me.pet.anchor);
      const crew = 2 + host.mates().length;
      // 떠난 사람의 비침은 치운다.
      if (pool.size > crew) for (const [body, image] of pool) if (!body.active) (pool.delete(body), layer.drop(image));
    },
    lucky: (i) => i === real,
    focus: () => center,
    ...(look && { gaze: look.gaze }),
    destroy: () => layer.destroy(),
  };
}

/** 옛 성의 기믹 */
export const CASTLE_TRICKS: LandTricks = {
  make(desk) {
    const { kind, spots } = desk;
    if (kind === 'fight' && spots.portrait) return portraitOn(desk, spots.portrait);
    if (kind === 'elite' && spots.waltz && spots.foe) return waltzOn(desk, spots.waltz);
    if (kind === 'boss' && spots.foe) return lordOn(desk, LORD_UP);
    if (kind === 'chest' && spots.halberds && spots.chests) return halberdsOn(desk, spots.halberds);
    if (kind === 'chest' && spots.polish && spots.chests) return polishOn(desk, spots.chests);
    return null;
  },
};
